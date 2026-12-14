import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import { Readable } from 'node:stream';
import { MATERIAL_TYPES, materialExtension, MAX_EXTRACTED_TEXT, MAX_MATERIAL_BYTES, MAX_MATERIAL_UNITS } from './material-spec.mjs';

export class MaterialError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const multipartLimit = MAX_MATERIAL_BYTES + MAX_EXTRACTED_TEXT * 2 + 1024 * 1024;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function normalizeText(text) {
  return text.normalize('NFKC').replace(/\0/g, '').replace(/[\t \u00a0]+/g, ' ').replace(/(?:\r?\n){3,}/g, '\n\n').trim();
}

function chunksFor(text) {
  const passages = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + 1040, text.length);
    if (end < text.length) {
      const tail = text.slice(start + 760, end);
      const boundary = Math.max(tail.lastIndexOf('\n'), tail.lastIndexOf(' '), tail.lastIndexOf('。'));
      if (boundary >= 0) end = start + 760 + boundary + 1;
    }
    passages.push(text.slice(start, end).trim());
    if (end === text.length) break;
    start = Math.max(end - 116, start + 1);
  }
  return passages;
}

function verifyBytes(extension, bytes) {
  if (extension === 'pdf' && !bytes.subarray(0, 1024).includes(Buffer.from('%PDF-'))) return false;
  if (['pptx', 'docx'].includes(extension) && bytes.subarray(0, 4).toString('hex') !== '504b0304') return false;
  if (['txt', 'md'].includes(extension) && bytes.subarray(0, 4096).includes(0)) return false;
  return bytes.length > 0;
}

async function uploadForm(req) {
  if (!req.headers['content-type']?.startsWith('multipart/form-data;')) throw new MaterialError(415, 'Select a supported course file.');
  if (Number(req.headers['content-length']) > multipartLimit) throw new MaterialError(413, 'Files can be up to 48 MB.');

  let size = 0;
  let exceeded = false;
  async function* limited() {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > multipartLimit) {
        exceeded = true;
        throw new MaterialError(413, 'Files can be up to 48 MB.');
      }
      yield chunk;
    }
  }
  try {
    return await new Request('http://localhost/materials', {
      method: 'POST',
      headers: { 'content-type': req.headers['content-type'] },
      body: Readable.toWeb(Readable.from(limited())),
      duplex: 'half',
    }).formData();
  } catch {
    if (exceeded) throw new MaterialError(413, 'Files can be up to 48 MB.');
    throw new MaterialError(400, 'LearnLoop could not read this upload. Select the file again.');
  }
}

function parseUnits(raw) {
  if (typeof raw !== 'string' || Buffer.byteLength(raw) > MAX_EXTRACTED_TEXT * 2) {
    throw new MaterialError(413, 'Import this material in smaller sections.');
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new MaterialError(400, 'The file index could not be read.');
  }
  if (!Array.isArray(data) || !data.length || data.length > MAX_MATERIAL_UNITS) {
    throw new MaterialError(422, 'Import up to 600 pages or slides per file.');
  }
  let textLength = 0;
  const units = data.map((part, i) => {
    if (!part || part.number !== i + 1 || typeof part.text !== 'string') throw new MaterialError(400, 'The page index is incomplete.');
    const text = normalizeText(part.text);
    textLength += text.length;
    return { number: i + 1, text, method: part.method === 'ocr' ? 'ocr' : 'text' };
  });
  if (textLength > MAX_EXTRACTED_TEXT) throw new MaterialError(413, 'Import this material in smaller sections.');
  if (!units.some(part => /[\p{L}\p{N}]{3}/u.test(part.text))) {
    throw new MaterialError(422, 'No readable text was found. Try OCR for scans or export the slides as a PDF with selectable text.');
  }
  return units;
}

export function createMaterialStore(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS materials (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, digest TEXT NOT NULL, name TEXT NOT NULL,
      extension TEXT NOT NULL, created_at TEXT NOT NULL, unit_count INTEGER NOT NULL,
      indexed_units INTEGER NOT NULL, ocr_units INTEGER NOT NULL, bytes INTEGER NOT NULL,
      passages TEXT NOT NULL, original BLOB NOT NULL,
      UNIQUE (owner, digest)
    );
    CREATE INDEX IF NOT EXISTS materials_owner ON materials (owner, created_at DESC);
  `);
  const columns = 'id, name, extension, created_at AS createdAt, unit_count AS unitCount, indexed_units AS indexedUnits, ocr_units AS ocrUnits, bytes';
  const list = db.prepare(`SELECT ${columns} FROM materials WHERE owner = ? ORDER BY created_at DESC, id DESC`);
  const byDigest = db.prepare(`SELECT ${columns} FROM materials WHERE owner = ? AND digest = ?`);
  const getFile = db.prepare('SELECT name, extension, original FROM materials WHERE owner = ? AND id = ?');
  const forOwner = db.prepare('SELECT id, name, extension, passages FROM materials WHERE owner = ? ORDER BY created_at DESC, id DESC');
  const forFile = db.prepare('SELECT id, name, extension, passages FROM materials WHERE owner = ? AND id = ?');
  const insert = db.prepare(`INSERT INTO materials
    (id, owner, digest, name, extension, created_at, unit_count, indexed_units, ocr_units, bytes, passages, original)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(owner, digest) DO NOTHING`);

  async function upload(owner, req) {
    const form = await uploadForm(req);
    const file = form.get('file');
    if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') throw new MaterialError(400, 'Select a course file to upload.');
    if (file.size > MAX_MATERIAL_BYTES) throw new MaterialError(413, 'Files can be up to 48 MB.');
    const extension = materialExtension(file.name);
    if (!extension) throw new MaterialError(415, 'Use PDF, PPTX, DOCX, TXT or Markdown.');
    const name = basename(file.name.replace(/\\/g, '/')).replace(/[\x00-\x1f\x7f]/g, '').slice(0, 200) || 'Course material.' + extension;
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!verifyBytes(extension, bytes)) throw new MaterialError(422, 'The file contents do not match its extension.');
    const digest = createHash('sha256').update(bytes).digest('hex');
    const saved = byDigest.get(owner, digest);
    if (saved) return { material: saved, existing: true };

    const units = parseUnits(form.get('units'));
    const id = crypto.randomUUID();
    const indexed = units.filter(part => /[\p{L}\p{N}]{3}/u.test(part.text));
    const passages = indexed.flatMap(part => chunksFor(part.text).map((text, index) => ({
      id: `U-${id}-${part.number}-${index + 1}`, page: part.number, method: part.method, text,
    })));
    const written = insert.run(id, owner, digest, name, extension, new Date().toISOString(), units.length,
      indexed.length, indexed.filter(part => part.method === 'ocr').length, bytes.length, JSON.stringify(passages), bytes);
    return { material: byDigest.get(owner, digest), existing: written.changes === 0 };
  }

  function collection(owner, source) {
    if (!source || source === 'cds703') return null;
    if (source !== 'uploads' && !uuid.test(source)) throw new MaterialError(400, 'Choose an indexed file or My uploads.');
    const selected = source === 'uploads' ? forOwner.all(owner) : [forFile.get(owner, source)].filter(Boolean);
    if (!selected.length) throw new MaterialError(404, 'Upload a file or choose a file from your own materials.');
    return {
      title: selected.length === 1 ? selected[0].name : 'My uploads',
      passages: selected.flatMap(row => JSON.parse(row.passages).map(part => ({
        ...part, title: row.name, materialId: row.id, unit: MATERIAL_TYPES[row.extension].unit,
      }))),
    };
  }

  return { list: owner => list.all(owner), upload, file: (owner, id) => getFile.get(owner, id), collection };
}
