import { MATERIAL_TYPES, materialExtension, MAX_MATERIAL_BYTES, MAX_MATERIAL_UNITS } from './material-spec.mjs';

const assets = '/api/import/assets/';
const slideNamespace = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const officeRelNamespace = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function letters(text) {
  return (text.match(/[\p{L}\p{N}]/gu) || []).length;
}

function check(signal) {
  if (signal?.aborted) throw new DOMException('Import cancelled.', 'AbortError');
}

function makeOcr(language, signal, onProgress) {
  let creating;
  let worker;
  let current;
  async function start() {
    const { createWorker } = await import('tesseract.js');
    const endpoint = path => new URL(assets + path, location.origin).href;
    worker = await createWorker(language, 1, {
      workerPath: endpoint('ocr/worker.min.js'),
      corePath: endpoint('ocr/core/'),
      langPath: endpoint('ocr/lang/'),
      workerBlobURL: false,
      cacheMethod: 'none',
      logger: result => {
        if (current && !signal?.aborted) onProgress({ phase: 'ocr', ...current, percent: result.progress });
      },
    });
    return worker;
  }
  return {
    async read(input, unit, total) {
      check(signal);
      current = { unit, total };
      creating ??= start();
      const tesseract = await creating;
      check(signal);
      const { data } = await tesseract.recognize(input);
      current = null;
      check(signal);
      return data.text.trim();
    },
    async close() {
      if (worker) await worker.terminate();
    },
  };
}

function fromTextItems(items) {
  let text = '';
  for (const item of items) if (typeof item.str === 'string') text += item.str + (item.hasEOL ? '\n' : ' ');
  return text.trim();
}

async function fromPdf(file, ocr, signal, onProgress) {
  const [pdfjs, { default: workerSrc }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  const data = new Uint8Array(await file.arrayBuffer());
  check(signal);
  const loading = pdfjs.getDocument({
    data,
    cMapUrl: assets + 'pdf/cmaps/',
    standardFontDataUrl: assets + 'pdf/standard_fonts/',
    wasmUrl: assets + 'pdf/wasm/',
    iccUrl: assets + 'pdf/iccs/',
    isEvalSupported: false,
    verbosity: 0,
  });
  try {
    const pdf = await loading.promise;
    const total = pdf.numPages;
    if (total > MAX_MATERIAL_UNITS) throw new Error('Split this PDF into files of up to 600 pages.');
    const result = [];
    for (let number = 1; number <= total; number++) {
      check(signal);
      const page = await pdf.getPage(number);
      onProgress({ phase: 'read', unit: number, total });
      const { items } = await page.getTextContent();
      let text = fromTextItems(items);
      let method = 'text';
      const length = letters(text);
      let useOcr = ocr && length < 44;
      if (ocr && length >= 44 && length < 150) {
        const operators = (await page.getOperatorList()).fnArray;
        useOcr = operators.some(op => [pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject].includes(op));
      }
      if (useOcr) {
        const basic = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(2.5, 1800 / Math.max(basic.width, basic.height)) });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        try {
          await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
          const recognized = await ocr.read(canvas, number, total);
          if (letters(recognized) > length + 8) {
            text = recognized;
            method = 'ocr';
          }
        } finally {
          canvas.width = canvas.height = 0;
        }
      }
      result.push({ number, text, method });
      page.cleanup();
    }
    return result;
  } catch (error) {
    if (error.name === 'PasswordException') throw new Error('Unlock the PDF before importing it.');
    throw error;
  } finally {
    await loading.destroy();
  }
}

function textSections(text) {
  const units = [];
  let carried = '';
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (carried && carried.length + line.length > 2350) {
      units.push(carried.trim());
      carried = '';
    }
    carried += line + '\n';
  }
  if (carried.trim()) units.push(carried.trim());
  return units.filter(Boolean).map((part, i) => ({ number: i + 1, text: part, method: 'text' }));
}

function parseXml(bytes, name) {
  const raw = bytes[name];
  if (!raw?.length) return null;
  const xml = new DOMParser().parseFromString(new TextDecoder().decode(raw), 'application/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new Error('This file has invalid Office document content.');
  return xml;
}

function collectParagraphs(xml, namespace) {
  if (!xml) return '';
  return Array.from(xml.getElementsByTagNameNS(namespace, 'p'), paragraph =>
    Array.from(paragraph.getElementsByTagNameNS(namespace, 't'), item => item.textContent).join('')
  ).filter(Boolean).join('\n');
}

function relativeTarget(part, target) {
  const path = target.startsWith('/') ? [] : part.split('/').slice(0, -1);
  for (const segment of target.split('/')) {
    if (segment === '..') path.pop();
    else if (segment && segment !== '.') path.push(segment);
  }
  return path.join('/');
}

function relationships(bytes, part) {
  const pieces = part.split('/');
  const name = pieces.pop();
  const doc = parseXml(bytes, [...pieces, '_rels', name + '.rels'].join('/'));
  return new Map(Array.from(doc?.getElementsByTagName('Relationship') ?? [])
    .filter(row => row.getAttribute('TargetMode') !== 'External' && row.getAttribute('Target'))
    .map(row => [row.getAttribute('Id'), relativeTarget(part, row.getAttribute('Target'))]));
}

function slideOrder(bytes) {
  const main = parseXml(bytes, 'ppt/presentation.xml');
  const rels = relationships(bytes, 'ppt/presentation.xml');
  const listed = Array.from(main?.getElementsByTagNameNS('*', 'sldId') ?? [])
    .map(entry => rels.get(entry.getAttributeNS(officeRelNamespace, 'id')))
    .filter(path => path && bytes[path]?.length);
  return listed.length ? listed : Object.keys(bytes).filter(path => /^ppt\/slides\/slide\d+\.xml$/.test(path))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

async function fromOffice(file, extension, ocr, signal, onProgress) {
  const { unzipSync } = await import('fflate');
  let unpacked = 0;
  const bytes = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: item => {
      const name = item.name;
      const used = extension === 'docx' ? name === 'word/document.xml' :
        /^ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|slides\/(?:_rels\/)?slide\d+\.xml(?:\.rels)?)$/.test(name) ||
        (ocr && /^ppt\/media\/[^/]+\.(png|jpe?g|webp)$/i.test(name));
      if (used) {
        unpacked += item.originalSize;
        if (item.originalSize > 50 * 1024 * 1024 || unpacked > 128 * 1024 * 1024) throw new Error('Split this Office file into smaller sections.');
      }
      return used;
    },
  });
  if (extension === 'docx') {
    return textSections(collectParagraphs(parseXml(bytes, 'word/document.xml'), wordNamespace));
  }
  const order = slideOrder(bytes);
  if (!order.length) throw new Error('This presentation has no readable slides.');
  if (order.length > MAX_MATERIAL_UNITS) throw new Error('Split this presentation into files of up to 600 slides.');
  const results = [];
  const imageCache = new Map();
  for (const [i, part] of order.entries()) {
    check(signal);
    const number = i + 1;
    onProgress({ phase: 'read', unit: number, total: order.length });
    const doc = parseXml(bytes, part);
    let text = collectParagraphs(doc, slideNamespace);
    let method = 'text';
    if (ocr && letters(text) < 150 && doc) {
      const rels = relationships(bytes, part);
      const pictures = [...new Set(Array.from(doc.getElementsByTagNameNS(slideNamespace, 'blip'),
        node => rels.get(node.getAttributeNS(officeRelNamespace, 'embed'))))];
      const candidates = pictures.filter(name => name && bytes[name]?.length > 1400)
        .sort((a, b) => bytes[b].length - bytes[a].length).slice(0, 4);
      for (const name of candidates) {
        if (!imageCache.has(name)) {
          const type = /\.jpe?g$/i.test(name) ? 'image/jpeg' : /\.webp$/i.test(name) ? 'image/webp' : 'image/png';
          imageCache.set(name, await ocr.read(new Blob([bytes[name]], { type }), number, order.length));
        }
        const recognized = imageCache.get(name);
        if (letters(recognized) > 12 && !text.includes(recognized)) {
          text = [text, recognized].filter(Boolean).join('\n');
          method = 'ocr';
        }
      }
    }
    results.push({ number, text, method });
  }
  return results;
}

export async function extractMaterial(file, { language = 'eng', scan = true, onProgress = () => {}, signal } = {}) {
  const extension = materialExtension(file.name);
  if (!extension) throw new Error('Use PDF, PPTX, DOCX, TXT or Markdown.');
  if (!file.size) throw new Error('This file is empty.');
  if (file.size > MAX_MATERIAL_BYTES) throw new Error('Files can be up to 48 MB.');
  const ocr = scan && ['pdf', 'pptx'].includes(extension) ? makeOcr(language, signal, onProgress) : null;
  try {
    const units = extension === 'pdf' ? await fromPdf(file, ocr, signal, onProgress)
      : ['pptx', 'docx'].includes(extension) ? await fromOffice(file, extension, ocr, signal, onProgress)
      : textSections(await file.text());
    if (units.length > MAX_MATERIAL_UNITS) throw new Error('Split this file into smaller parts.');
    if (!units.some(part => letters(part.text) >= 3)) throw new Error('No readable text was found. Enable OCR for scanned material.');
    return units;
  } finally {
    await ocr?.close();
  }
}
