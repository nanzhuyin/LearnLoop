import { createReadStream } from 'node:fs';
import { access, mkdir, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, dirname, basename, sep } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { applyAction, buildWorkflow, newRecord } from './workflow.mjs';
import { applyStudyAction, buildLearningLoop, newLearningRecord } from './learning-loop.mjs';
import { ASK_AGENT, courseFor } from './course.mjs';
import { courseLesson } from './course-lessons.mjs';
import { defaultModelApi, modelConfig, generateStudyAnswer, testModelApi } from './model.mjs';
import { apiConnection, apiConnectionDetails, apiEndpoint, createModelConnectionStore } from './model-connection.mjs';
import { lectureFile, retrieveCourse, retrieveLesson, retrieveMaterials } from './retrieval.mjs';
import { MATERIAL_TYPES } from './material-spec.mjs';
import { createMaterialStore } from './material-store.mjs';
import { createModelAuditStore } from './model-audits.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(project, 'dist');
const importerAssets = resolve(project, 'runtime', 'import');
const databaseFile = process.env.LEARNLOOP_DB || resolve(project, 'data', 'learnloop.sqlite');
const port = Number(process.env.LEARNLOOP_PORT || 7030);
const profileCookie = 'learnloop_profile';
const pdfDirectory = process.env.LEARNLOOP_PDF_DIR || resolve(homedir(), 'Desktop', 'DAIS term1', 'CDS703');
const slidePreview = id => resolve(project, 'private', 'lesson-pages', `${id}.webp`);

async function originalLecturePath(number) {
  const lecture = await lectureFile(number);
  return lecture ? resolve(pdfDirectory, basename(lecture.file)) : null;
}

await access(resolve(dist, 'index.html')).catch(() => {
  throw new Error('The app build is missing. Run npm run build first.');
});
if (databaseFile !== ':memory:') await mkdir(dirname(databaseFile), { recursive: true });
const db = new DatabaseSync(databaseFile);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, created_at TEXT NOT NULL,
    revision INTEGER NOT NULL, body TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_owner ON sessions (owner, created_at DESC);
`);
const queries = {
  list: db.prepare('SELECT body FROM sessions WHERE owner = ? ORDER BY created_at DESC, id DESC'),
  get: db.prepare('SELECT body FROM sessions WHERE owner = ? AND id = ?'),
  add: db.prepare('INSERT INTO sessions (id, owner, created_at, revision, body) VALUES (?, ?, ?, ?, ?)'),
  change: db.prepare('UPDATE sessions SET revision = ?, body = ? WHERE owner = ? AND id = ? AND revision = ?'),
};
const graph = buildWorkflow(generateWithAudit);
const learningLoop = buildLearningLoop(generateWithAudit);
const materials = createMaterialStore(db);
const connections = createModelConnectionStore(db, databaseFile);
const audits = createModelAuditStore(db);

async function generateWithAudit({ runContext, ...request }) {
  const { owner, agent, sessionId = null } = runContext;
  const run = {
    id: crypto.randomUUID(), agent, sessionId, at: new Date().toISOString(), prompt: request.prompt,
    provider: request.provider ?? 'local', shareReference: request.shareReference === true,
    retrieval: { collection: request.uploaded?.title ?? 'CDS703', lecture: request.lecture, candidates: [] }, requests: [],
  };
  let answer;
  try {
    answer = await generateStudyAnswer({ ...request, audit: run });
  } catch (error) {
    run.result = { status: 'error', message: error.message };
    audits.save(owner, run);
    throw new RequestError(422, error.message, run.id);
  }
  run.result = {
    status: answer.status, engine: answer.engine ?? answer.provider, model: answer.model,
    answer: answer.answer, reasons: answer.reasons, citations: answer.citations,
  };
  audits.save(owner, run);
  return { ...answer, traceId: run.id };
}

function modelDetails(profile) {
  return connections.details(profile) ?? apiConnectionDetails(defaultModelApi, 'environment');
}

function configuredApi(profile) {
  return connections.credentials(profile) ?? defaultModelApi;
}

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

class RequestError extends Error {
  constructor(status, message, traceId) {
    super(message);
    this.status = status;
    this.traceId = traceId;
  }
}

async function readBody(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) {
    throw new RequestError(415, 'Send a JSON request.');
  }
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 8192) throw new RequestError(413, 'This request is too large.');
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    // Invalid JSON and other body shapes share one response.
  }
  throw new RequestError(400, 'Send a JSON object.');
}

function getProfile(req, res) {
  const prior = req.headers.cookie?.match(/(?:^|;\s*)learnloop_profile=([0-9a-f-]{36})(?:;|$)/i)?.[1];
  if (prior) return prior;
  const current = crypto.randomUUID();
  res.setHeader('Set-Cookie', `${profileCookie}=${current}; Path=/; Max-Age=31536000; SameSite=Strict; HttpOnly`);
  return current;
}

async function handleApi(req, res, { pathname, searchParams }) {
  if (req.method === 'GET' && pathname === '/api/config') {
    json(res, 200, await modelConfig(modelDetails(getProfile(req, res))));
    return;
  }
  if (req.method === 'POST' && pathname === '/api/model-connection') {
    const profile = getProfile(req, res);
    const body = await readBody(req);
    if (body.action === 'remove') {
      connections.remove(profile);
    } else if (body.action === 'save') {
      try {
        const current = modelDetails(profile);
        const { base } = apiEndpoint(body.base);
        const entered = typeof body.key === 'string' ? body.key.trim() : '';
        const key = entered || (current?.hasKey && current.base === base ? configuredApi(profile).key : '');
        const connection = apiConnection({ base, model: body.model, key });
        await testModelApi(connection);
        connections.save(profile, connection);
      } catch (error) {
        throw new RequestError(422, error.message);
      }
    } else {
      throw new RequestError(400, 'Choose a model connection action.');
    }
    json(res, 200, { api: modelDetails(profile) });
    return;
  }
  if (req.method === 'GET' && pathname.startsWith('/api/import/assets/')) {
    const relative = decodeURIComponent(pathname.slice('/api/import/assets/'.length));
    const file = resolve(importerAssets, relative);
    if (!file.startsWith(importerAssets + sep)) throw new RequestError(404, 'Import asset unavailable.');
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) throw new RequestError(404, 'The local file-import assets are missing. Run npm run build.');
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
    });
    createReadStream(file).pipe(res);
    return;
  }
  const lecturePath = /^\/api\/course\/pdf\/([1-9])$/.exec(pathname);
  if (req.method === 'GET' && lecturePath) {
    const file = await originalLecturePath(Number(lecturePath[1]));
    if (!file) throw new RequestError(404, 'This lecture is unavailable.');
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) throw new RequestError(404, 'Set LEARNLOOP_PDF_DIR to the folder containing your original lecture PDFs.');
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Length': info.size,
      'Content-Disposition': `inline; filename="CDS703-Lecture-${lecturePath[1]}.pdf"`,
      'Cache-Control': 'no-store',
    });
    createReadStream(file).pipe(res);
    return;
  }
  const previewId = /^\/api\/course\/page\/(L0[1-9]-p[0-9]{3}-1)$/.exec(pathname)?.[1];
  if (req.method === 'GET' && previewId) {
    const file = slidePreview(previewId);
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) throw new RequestError(404, 'This lecture page is unavailable.');
    res.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': info.size, 'Cache-Control': 'private, max-age=3600' });
    createReadStream(file).pipe(res);
    return;
  }
  const profile = getProfile(req, res);

  if (req.method === 'POST' && pathname === '/api/course/lesson') {
    const { topic, skill, source, notes } = await readBody(req);
    const guide = typeof topic === 'string' && typeof skill === 'string' ? courseLesson(topic, skill) : null;
    if (!guide || typeof source !== 'string' || !source) throw new RequestError(400, 'Select a lesson skill and its source.');
    const uploaded = materials.collection(profile, source);
    const passages = await retrieveLesson(guide, uploaded, typeof notes === 'string' ? notes.slice(0, 500) : '');
    const matches = uploaded ? passages : await Promise.all(passages.map(async passage => {
      const [preview, original] = await Promise.all([
        stat(slidePreview(passage.id)).catch(() => null),
        originalLecturePath(passage.lecture).then(file => file && stat(file)).catch(() => null),
      ]);
      return { ...passage, preview: !!preview?.isFile(), original: !!original?.isFile() };
    }));
    json(res, 200, { matches });
    return;
  }
  if (req.method === 'GET' && pathname === '/api/model-audits') {
    const agent = searchParams.get('agent');
    if (agent !== 'Tutor' && agent !== ASK_AGENT.name) throw new RequestError(400, 'Choose a model agent.');
    json(res, 200, { runs: audits.recent(profile, agent) });
    return;
  }
  const auditId = /^\/api\/model-audits\/([0-9a-f-]{36})$/i.exec(pathname)?.[1];
  if (req.method === 'GET' && auditId) {
    const run = audits.find(profile, auditId);
    if (!run) throw new RequestError(404, 'This model trace is unavailable in your workspace.');
    json(res, 200, { run });
    return;
  }

  if (pathname === '/api/materials' && req.method === 'GET') {
    json(res, 200, { materials: materials.list(profile) });
    return;
  }
  if (pathname === '/api/materials' && req.method === 'POST') {
    const result = await materials.upload(profile, req);
    json(res, result.existing ? 200 : 201, result);
    return;
  }
  const materialFile = /^\/api\/materials\/([0-9a-f-]{36})\/file$/i.exec(pathname);
  if (req.method === 'GET' && materialFile) {
    const row = materials.file(profile, materialFile[1]);
    if (!row) throw new RequestError(404, 'This file is unavailable in your local workspace.');
    const name = encodeURIComponent(row.name).replace(/['()]/g, char => '%' + char.charCodeAt(0).toString(16));
    const disposition = row.extension === 'pdf' ? 'inline' : 'attachment';
    res.writeHead(200, {
      'Content-Type': MATERIAL_TYPES[row.extension].mime,
      'Content-Length': row.original.byteLength,
      'Content-Disposition': `${disposition}; filename*=UTF-8''${name}`,
      'Cache-Control': 'no-store',
    });
    res.end(row.original);
    return;
  }
  if (req.method === 'POST' && ['/api/course/search', '/api/course/ask'].includes(pathname)) {
    const body = await readBody(req);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const lecture = body.lecture ?? null;
    if (prompt.length < 2 || prompt.length > 550) throw new RequestError(400, 'Enter a question or keyword query up to 550 characters.');
    if (lecture !== null && (!Number.isInteger(lecture) || lecture < 1 || lecture > 9)) {
      throw new RequestError(400, 'Select a lecture from 1 to 9.');
    }
    const uploaded = materials.collection(profile, body.source);
    if (pathname.endsWith('/search')) {
      const matches = uploaded ? retrieveMaterials(prompt, uploaded, { limit: 6 }) : await retrieveCourse(prompt, { lecture, limit: 6 });
      json(res, 200, { matches });
    } else {
      try {
        const answer = await generateWithAudit({ prompt, lecture, uploaded, provider: body.provider,
          shareReference: body.shareReference === true, language: body.language,
          runContext: { owner: profile, agent: ASK_AGENT.name },
          connection: body.provider === 'api' ? configuredApi(profile) : undefined });
        json(res, 200, { answer });
      } catch (error) {
        throw new RequestError(422, error.message, error.traceId);
      }
    }
    return;
  }
  if (pathname === '/api/sessions' && req.method === 'GET') {
    json(res, 200, { records: queries.list.all(profile).map(row => JSON.parse(row.body)) });
    return;
  }
  if (pathname === '/api/sessions' && req.method === 'POST') {
    const { mode, courseId = 'binary', goal = null } = await readBody(req);
    if (!['adaptive', 'baseline'].includes(mode)) throw new RequestError(400, 'Choose a tutor mode.');
    const topic = courseFor({ courseId });
    if (!topic || (goal && !topic.priority.includes(goal))) throw new RequestError(400, 'Choose a valid topic and learning goal.');
    const record = courseId === 'binary' ? newRecord(mode, courseId, goal) : newLearningRecord(mode, courseId, goal);
    queries.add.run(record.id, profile, record.createdAt, record.revision, JSON.stringify(record));
    json(res, 201, { record });
    return;
  }

  const id = /^\/api\/sessions\/([0-9a-f-]{36})$/i.exec(pathname)?.[1];
  if (id && req.method === 'POST') {
    const { action, payload, revision } = await readBody(req);
    const row = queries.get.get(profile, id);
    if (!row) throw new RequestError(404, 'This learning session could not be found.');
    const record = JSON.parse(row.body);
    if (record.revision !== revision) throw new RequestError(409, 'This session changed in another tab. Refresh and try again.');
    let next;
    try {
      let validatedPayload = payload;
      if (action === 'coach' || (record.learningLoop && action === 'teach')) {
        const source = action === 'teach' ? record.plan?.source : payload?.source;
        validatedPayload = { ...payload, uploaded: materials.collection(profile, source),
          runContext: { owner: profile, sessionId: record.id, agent: action === 'teach' ? 'Tutor' : ASK_AGENT.name },
          shareReference: payload?.shareReference === true, connection: payload?.provider === 'api' ? configuredApi(profile) : undefined };
      }
      if (record.learningLoop && action === 'savePlan') materials.collection(profile, payload?.source);
      next = record.learningLoop && action !== 'review'
        ? await applyStudyAction(learningLoop, record, action, validatedPayload)
        : await applyAction(graph, record, action, validatedPayload);
    } catch (error) {
      throw new RequestError(error.status ?? 422, error.message, error.traceId);
    }
    const changed = queries.change.run(next.revision, JSON.stringify(next), profile, id, revision);
    if (!changed.changes) throw new RequestError(409, 'This session changed in another tab. Refresh and try again.');
    json(res, 200, { record: next });
    return;
  }
  json(res, 404, { error: 'Page unavailable.' });
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

const server = createServer(async (req, res) => {
  try {
    const host = req.headers.host;
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(host)) {
      throw new RequestError(403, 'Open the local LearnLoop URL.');
    }
    if (req.method === 'POST' && req.headers.origin && req.headers.origin !== `http://${host}`) {
      throw new RequestError(403, 'The request must come from LearnLoop.');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const url = new URL(req.url, `http://${host}`);
    const { pathname } = url;
    if (pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) throw new RequestError(405, 'Method unavailable.');
    const file = resolve(dist, pathname === '/' ? './index.html' : `.${decodeURIComponent(pathname)}`);
    if (!file.startsWith(dist + sep)) throw new RequestError(404, 'File unavailable.');
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) throw new RequestError(404, 'File unavailable.');
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).pipe(res);
  } catch (error) {
    if (!res.headersSent) json(res, error.status || 500, {
      error: error.status ? error.message : 'LearnLoop could not complete the request.', traceId: error.traceId,
    });
    else res.destroy();
    if (!error.status) console.error(error);
  }
});

server.listen(port, '127.0.0.1', () => console.log(`LearnLoop is ready at http://127.0.0.1:${port}`));
