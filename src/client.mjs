const storageKey = 'learnloop-workspace-v1';
let browserGraph;
let browserLearningLoop;

async function request(path, value, signal) {
  const options = value === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
  return readResponse(await fetch(path, { ...options, signal, cache: 'no-store' }));
}

async function readResponse(response) {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('LearnLoop could not reach the local app.');
  }
  const body = await response.json();
  if (!response.ok) {
    const error = new Error(body.error || 'LearnLoop could not complete the request.');
    if (body.traceId) error.traceId = body.traceId;
    throw error;
  }
  return body;
}

function browserRecords() {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return [];
  const rows = JSON.parse(saved);
  if (!Array.isArray(rows)) throw new Error('The saved learning records could not be read.');
  return rows;
}

function saveBrowserRecords(rows) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(rows));
  } catch {
    throw new Error('Your browser could not save the session. Check its storage settings and try again.');
  }
}

export async function readConfig() {
  if (!['127.0.0.1', 'localhost'].includes(window.location.hostname)) {
    return { runtime: 'browser', model: null };
  }
  const response = await fetch('/api/config', { cache: 'no-store' });
  if (response.ok && response.headers.get('content-type')?.includes('application/json')) return response.json();
  return { runtime: 'browser', model: null };
}

export async function getRecords(runtime) {
  return runtime === 'local' ? (await request('/api/sessions')).records : browserRecords();
}

export async function searchCourse(prompt, lecture, source) {
  return (await request('/api/course/search', { prompt, lecture, source })).matches;
}

export async function readLessonMaterial(selection, signal) {
  return (await request('/api/course/lesson', selection, signal)).matches;
}

export async function askCourse(requestBody) {
  return (await request('/api/course/ask', requestBody)).answer;
}

export async function getModelAudit(id) {
  return (await request(`/api/model-audits/${encodeURIComponent(id)}`)).run;
}

export async function getRecentModelAudits(agent) {
  return (await request(`/api/model-audits?agent=${encodeURIComponent(agent)}`)).runs;
}

export async function updateModelConnection(value) {
  return (await request('/api/model-connection', value)).api;
}

export async function getMaterials() {
  return (await request('/api/materials')).materials;
}

export async function saveMaterial(file, units, signal) {
  const body = new FormData();
  body.set('file', file);
  body.set('units', JSON.stringify(units));
  const response = await fetch('/api/materials', { method: 'POST', body, signal });
  return readResponse(response);
}

export async function startRecord(runtime, mode, courseId, goal) {
  if (runtime === 'local') return (await request('/api/sessions', { mode, courseId, goal })).record;
  const record = courseId === 'binary' ? (await import('./workflow.mjs')).newRecord(mode, courseId, goal)
    : (await import('./learning-loop.mjs')).newLearningRecord(mode, courseId, goal);
  saveBrowserRecords([record, ...browserRecords()]);
  return record;
}

export async function sendAction(runtime, record, action, payload) {
  if (runtime === 'local') {
    return (await request(`/api/sessions/${record.id}`, { action, payload, revision: record.revision })).record;
  }
  let next;
  if (record.learningLoop && action !== 'review') {
    const { applyStudyAction, buildLearningLoop } = await import('./learning-loop.mjs');
    browserLearningLoop ??= buildLearningLoop();
    next = await applyStudyAction(browserLearningLoop, record, action, payload);
  } else {
    const { applyAction, buildWorkflow } = await import('./workflow.mjs');
    browserGraph ??= buildWorkflow();
    next = await applyAction(browserGraph, record, action, payload);
  }
  const rows = browserRecords();
  if (rows.find(row => row.id === record.id)?.revision !== record.revision) {
    throw new Error('This session changed in another tab. Refresh and try again.');
  }
  saveBrowserRecords(rows.map(row => row.id === next.id ? next : row));
  return next;
}
