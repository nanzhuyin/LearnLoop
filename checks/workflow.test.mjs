import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseFor, TOPICS } from '../src/course.mjs';
import { verifiedGuide } from '../src/course-guides.mjs';
import { courseLesson } from '../src/course-lessons.mjs';
import { corpusInfo, retrieveCourse, retrieveLesson } from '../src/retrieval.mjs';
import { apiConnection, createModelConnectionStore } from '../src/model-connection.mjs';
import { applyAction, buildWorkflow, newRecord, previewCase } from '../src/workflow.mjs';
import { applyStudyAction, buildLearningLoop, meetsThreshold, newLearningRecord, previewLearningLoop, quizFor } from '../src/learning-loop.mjs';
import { knowledgeBySkill, quizAtTraceEvent, reviewedQuestions } from '../src/question-review.mjs';

const graph = buildWorkflow();

test('every CDS703 learning skill has bilingual notes and an exact excerpt on each assigned slide', async t => {
  if (!await corpusInfo()) return t.skip('The private course index is supplied with the local package.');
  for (const topic of TOPICS) {
    for (const skill of topic.priority) {
      const guide = courseLesson(topic.id, skill);
      const passages = await retrieveLesson(guide, null);
      assert.equal(guide.example.length, 2);
      assert.equal(passages.length, guide.pages.length);
      for (const [index, reference] of guide.pages.entries()) {
        const passage = passages[index];
        assert.equal(reference.explanation.length, 2);
        assert.equal(passage.id, reference.id);
        assert.equal(passage.lecture, reference.lecture);
        assert.equal(passage.page, reference.page);
        assert.ok(passage.text.startsWith(reference.from));
        assert.ok(passage.text.endsWith(reference.to ?? reference.from));
      }
    }
  }
});

test('Tutor sends the assigned slide text and validates its quoted evidence', async t => {
  if (!await corpusInfo()) return t.skip('The private course index is supplied with the local package.');
  const { generateStudyAnswer } = await import('../src/model.mjs');
  const guide = courseLesson('grounding', 'retrieve');
  const assigned = await retrieveLesson(guide, null);
  const audit = { retrieval: {}, requests: [] };
  const connection = apiConnection({ base: 'https://provider.example/v1', model: 'lesson-model', key: 'test-credential' });
  const quote = 'Ottawa is the capital of Canada';
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url.href, 'https://provider.example/v1/chat/completions');
    const { messages } = JSON.parse(init.body);
    assert.match(messages[0].content, /LearnLoop Tutor agent/);
    for (const passage of assigned) assert.ok(messages[1].content.includes(`[${passage.id}]`) && messages[1].content.includes(passage.text));
    return Response.json({ choices: [{ message: { content: JSON.stringify({
      status: 'supported', answer: 'Rank the Ottawa passage first.',
      reasons: ['The question asks for the capital of Canada.', 'The Ottawa passage states the answer directly.'],
      evidence: [{ id: assigned[1].id, quote }], nextStep: 'Rerank another set of search results.',
    }) } }] });
  });
  const answer = await generateStudyAnswer({ prompt: 'Teach relevant retrieval using the slide example.', lesson: { guide },
    provider: 'api', connection, shareReference: true, audit });
  assert.deepEqual(audit.requests[0].passageIds, assigned.map(item => item.id));
  assert.equal(answer.status, 'supported');
  assert.deepEqual(answer.sources, [assigned[1].id]);
  assert.equal(answer.citations[0].quote, quote);
});

test('wrong-question reviews use the answer snapshot of each trace event and have bilingual teaching notes', async () => {
  for (const topic of TOPICS) {
    const result = await previewLearningLoop(topic.id, 'guided');
    const diagnosed = result.trace.findIndex(event => event.name === 'Diagnose');
    const assessed = result.trace.flatMap((event, index) => event.name === 'Assess' ? [index] : []);
    const reviewGrades = [diagnosed, ...assessed].map(index => quizAtTraceEvent(result, index));
    assert.deepEqual(reviewGrades.map(grade => grade.total - grade.score), [6, 5, 2]);
    assert.equal(quizAtTraceEvent(result, result.trace.findIndex(event => event.name === 'Plan')), null);
    for (const grade of reviewGrades) {
      const answered = reviewedQuestions(grade);
      assert.equal(answered.length, grade.total);
      for (const { item, question, number } of answered.filter(entry => !entry.item.correct)) {
        assert.equal(question.id, grade.questions[number - 1].id);
        assert.notEqual(item.selected, question.answer);
        assert.equal(question.explanation.length, 2);
        assert.equal(knowledgeBySkill[question.skill].concept.length, 2);
        assert.equal(knowledgeBySkill[question.skill].extension.length, 2);
      }
    }
  }
});

test('a configured model is scoped to its browser profile and survives opening the database again', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'learnloop-model-test-'));
  const database = join(dir, 'study.sqlite');
  const connection = apiConnection({ base: 'https://provider.example/v1/chat/completions', model: 'my-model', key: 'test-credential' });
  let db = new DatabaseSync(database);
  try {
    createModelConnectionStore(db, database).save('owner-a', connection);
    db.close();
    assert.equal(readFileSync(database).includes('test-credential'), false);
    db = new DatabaseSync(database);
    const store = createModelConnectionStore(db, database);
    assert.deepEqual(store.details('owner-a'), {
      base: 'https://provider.example/v1', host: 'provider.example', model: 'my-model', hasKey: true, source: 'settings',
    });
    assert.equal(store.credentials('owner-a').key, 'test-credential');
    assert.equal(store.credentials('owner-b'), null);
    store.remove('owner-a');
    assert.equal(store.details('owner-a'), null);
  } finally {
    if (db.isOpen) db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the selected API is used for model-knowledge answers without uploading course passages', async t => {
  const { generateStudyAnswer, testModelApi } = await import('../src/model.mjs');
  const connection = apiConnection({ base: 'https://provider.example/v1', model: 'selected-model', key: 'test-credential' });
  const outbound = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.pathname === '/api/tags') return Response.json({ models: [] });
    assert.equal(url.href, 'https://provider.example/v1/chat/completions');
    assert.equal(init.headers.Authorization, 'Bearer test-credential');
    const body = JSON.parse(init.body);
    outbound.push(body);
    assert.equal(body.model, 'selected-model');
    return Response.json({ choices: [{ message: { content: JSON.stringify({
      status: 'general', answer: 'The hypotenuse is 25.', reasons: ['Use the Pythagorean theorem.', '49 plus 576 equals 625.'],
      evidence: [], nextStep: 'Check by squaring 25.',
    }) } }] });
  });
  await testModelApi(connection);
  const answer = await generateStudyAnswer({ prompt: 'zzzzzzabcdefghijklmnop', provider: 'api', connection,
    uploaded: { title: 'private course', passages: [{ id: 'k1', text: 'Course material kept local.', page: 1, materialId: 'f1' }] } });
  assert.equal(outbound.length, 2);
  assert.ok(outbound.every(body => !body.messages.some(message => message.content.includes('Course material kept local.'))));
  assert.equal(answer.engine, 'api');
  assert.equal(answer.model, 'selected-model');
  assert.equal(answer.status, 'general');
});

test('the audit follows each real API payload through HTTP retry, quote validation, and fallback', async t => {
  const { generateStudyAnswer } = await import('../src/model.mjs');
  const connection = apiConnection({ base: 'https://provider.example/v1', model: 'selected-model', key: 'test-audit-key' });
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.pathname, '/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer test-audit-key');
    sent.push(JSON.parse(options.body));
    if (sent.length === 1) return new Response('', { status: 400 });
    const reply = sent.length === 2 ? {
      status: 'supported', answer: '99 seconds.', reasons: ['It is shown in the file.', 'Use the value at the checkpoint.'],
      evidence: [{ id: 'F1', quote: 'The Polaris calibration checkpoint requires a wait of 99 seconds.' }],
      nextStep: 'Find the sensor reading.',
    } : sent.length === 3 ? 'not valid JSON' : {
      status: 'general', answer: 'Use the documented settling interval for the sensor.',
      reasons: ['Calibration depends on stable readings.', 'A controlled wait makes tests comparable.'],
      evidence: [], nextStep: 'Look up the setting for the specific sensor.',
    };
    const content = typeof reply === 'string' ? reply : JSON.stringify(reply);
    return Response.json({ choices: [{ message: { content } }], usage: { prompt_tokens: 80, completion_tokens: 40 } });
  });
  const audit = { retrieval: {}, requests: [] };
  const uploaded = { title: 'Polaris.txt', passages: [{ id: 'clip-polaris', materialId: 'test-file', page: 1, unit: 'Section',
    title: 'Polaris.txt', text: 'The Polaris calibration checkpoint requires a wait of 73 seconds.' }] };
  const answer = await generateStudyAnswer({ prompt: 'How many seconds does the Polaris calibration checkpoint require?',
    provider: 'api', connection, uploaded, shareReference: true, audit });
  assert.equal(answer.status, 'general');
  assert.equal(audit.retrieval.outcome, 'not-supported');
  assert.deepEqual(audit.requests.map(call => call.body), sent);
  assert.deepEqual(audit.requests.map(call => call.validation.decision), ['api-format-retry', 'unsupported', 'invalid-json', 'accepted-knowledge']);
  assert.equal(audit.requests[1].validation.citations[0].result, 'quote-mismatch');
  assert.equal(audit.requests[3].inputTokens, 80);
  assert.deepEqual(audit.requests[3].passageIds, []);
  assert.equal(JSON.stringify(audit).includes('test-audit-key'), false);
});

test('local requests use bounded passages and exclude earlier learning history', async t => {
  const { generateStudyAnswer } = await import('../src/model.mjs');
  const audit = { retrieval: {}, requests: [] };
  const uploaded = { title: 'Polaris.txt', passages: Array.from({ length: 4 }, (_, index) => ({
    id: `clip-${index}`, materialId: 'test-file', page: index + 1, unit: 'Section',
    title: 'Polaris.txt', text: 'Polaris 校准检查点必须等待 73 秒，然后记录传感器读数。' + '校准数据。'.repeat(215),
  })) };
  const record = { ...newRecord('adaptive', 'grounding'), pre: { score: 2, total: 3 }, plan: { lesson: 'prior-plan-marker' },
    tutoring: [{ prompt: 'prior-conversation-marker' }] };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.pathname === '/api/tags') return Response.json({ models: [{ name: process.env.LEARNLOOP_MODEL || 'learnloop-qwen3:4b' }] });
    const body = JSON.parse(options.body);
    assert.ok(body.messages.every(message => !message.content.includes('prior-')));
    const reply = { status: 'supported', answer: '需要等待 73 秒。',
      reasons: ['资料列出等待时间。', '等待后记录传感器读数。'],
      evidence: [{ id: 'F1', quote: 'Polaris 校准检查点必须等待 73 秒，然后记录传感器读数。' }],
      nextStep: '等待结束后记录读数。' };
    return Response.json({ message: { content: JSON.stringify(reply) } });
  });
  const answer = await generateStudyAnswer({ prompt: 'Polaris 校准检查点需要等待多少秒？', language: 'zh', record, uploaded, audit });
  assert.equal(answer.status, 'supported');
  const [request] = audit.requests;
  assert.equal(request.engine, 'local');
  assert.equal(request.body.options.num_ctx, 4096);
  assert.ok(request.context.inputBytes <= request.context.limitBytes);
  assert.ok(request.context.adjustedPassages > 0);
  assert.ok(request.passageIds.length < uploaded.passages.length);
});

test('the learning loop reviews a revised plan and retests only missed skills with new items', async () => {
  const calls = [];
  const loop = buildLearningLoop(async request => {
    calls.push(request);
    return { answer: 'Use passages that directly address the question.', reasons: ['Match the policy to the prompt.', 'Check the applicable audience.'],
      status: 'supported', retrieved: ['clip'], sources: ['clip'], citations: [], nextStep: 'Apply the rule.' };
  });
  let row = newLearningRecord('adaptive', 'grounding');
  const apply = async (action, payload) => { row = await applyStudyAction(loop, row, action, payload); };
  const answer = (questions, count) => questions.map(({ answer: correct }, index) => index < count ? (correct + 1) % 4 : correct);
  const pre = quizFor(row);
  assert.equal(pre.length, 12);
  await apply('pre', { answers: answer(pre, 2) });
  assert.equal(row.stage, 'plan');
  assert.equal(row.pre.score, 10);
  assert.deepEqual(row.draft.focus.sort(), ['ground', 'retrieve']);
  await apply('savePlan', { focus: ['retrieve'], source: 'uploads', notes: 'Use the current policy.' });
  assert.equal(row.stage, 'lesson');
  await assert.rejects(() => applyStudyAction(loop, row, 'beginAssessment', {}), /Review every section/);
  await apply('teach', { skill: 'retrieve', provider: 'local', language: 'zh', uploaded: { title: 'Policy.pdf' } });
  assert.match(calls[0].prompt, /current policy/);
  assert.equal(calls[0].uploaded.title, 'Policy.pdf');
  assert.equal(calls[0].language, 'zh');
  await apply('coach', { prompt: 'How do I choose the applicable passage?', language: 'en' });
  assert.equal(row.trace.at(-1).name, 'Q&A');
  await apply('beginAssessment', {});
  const first = quizFor(row);
  const missed = new Set(first.filter((_, index) => index < 5).map(q => q.skill));
  await apply('post', { answers: answer(first, 5) });
  assert.equal(row.stage, 'feedback');
  assert.equal(row.rounds[0].grade.score, 7);
  await apply('retry', {});
  assert.deepEqual(new Set(row.draft.focus), missed);
  await apply('savePlan', { ...row.draft, source: 'cds703' });
  for (const skill of row.plan.focus) await apply('teach', { skill });
  await apply('beginAssessment', {});
  const next = quizFor(row);
  assert.ok(next.every(q => missed.has(q.skill)));
  assert.equal(new Set([...pre, ...first, ...next].map(q => q.prompt[0])).size, 36);
  await apply('post', { answers: answer(next, 4) });
  assert.equal(row.stage, 'complete');
  assert.deepEqual(row.rounds.map(round => round.grade.score), [7, 8]);
  assert.equal(row.post.score, 7);
  assert.ok(row.trace.every(entry => entry.zh.result.nextAction));
  assert.equal(meetsThreshold({ score: 3, total: 5 }), true);
  assert.equal(meetsThreshold({ score: 7, total: 12 }), false);
});

test('example profiles demonstrate distinct routes and a targeted retest', async () => {
  const guided = await previewLearningLoop('prompting', 'guided');
  const challenge = await previewLearningLoop('prompting', 'challenge');
  assert.equal(challenge.rounds[0].plan.difficulty, 'Challenge');
  assert.equal(guided.rounds[0].plan.difficulty, 'Guided');
  assert.equal(guided.rounds[1].plan.difficulty, 'Review');
  assert.equal(guided.rounds[1].focus.length, 2);
  assert.equal(guided.rounds[1].grade.questions.some(question => question.skill === 'format'), false);
});

test('the Q&A agent falls back without citing retrieved passages that fail verification', async t => {
  const { generateStudyAnswer } = await import('../src/model.mjs');
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.pathname === '/api/tags') return Response.json({ models: [{ name: process.env.LEARNLOOP_MODEL || 'learnloop-qwen3:4b' }] });
    const request = JSON.parse(init.body);
    const canCite = request.format.properties.status.enum.length > 1;
    calls.push({ canCite, messages: request.messages });
    const response = canCite
      ? { status: 'insufficient', answer: 'The calibration duration is not given.', reasons: ['The passage names the checkpoint.', 'It omits the duration.'], nextStep: 'Check the procedure.', evidence: [] }
      : { status: 'general', answer: 'Use the settling interval in the procedure before taking a reading.', reasons: ['The interval keeps readings comparable.', 'It gives the sensor time to stabilize.'], nextStep: 'Record the waiting time.', evidence: [] };
    return Response.json({ message: { content: JSON.stringify(response) }, prompt_eval_count: 20, eval_count: 20 });
  });
  const uploaded = { title: 'Workshop', passages: [{ id: 'clip1', materialId: 'file1', page: 1, unit: 'Page', title: 'Workshop',
    text: 'Polaris calibration checkpoint: record the procedure and the sensor name before calibration.' }] };
  const reply = await generateStudyAnswer({ prompt: 'What duration applies to the Polaris calibration checkpoint?', language: 'en', uploaded });
  assert.deepEqual(calls.map(call => call.canCite), [true, false]);
  assert.equal(reply.status, 'general');
  assert.equal(reply.retrieval.outcome, 'not-supported');
  assert.deepEqual(reply.citations, []);
  assert.equal(calls[1].messages.some(message => message.content.includes('clip1')), false);
});

test('an uploaded quote is verified when the model appends the displayed source location to its ID', async t => {
  const { generateStudyAnswer } = await import('../src/model.mjs');
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.pathname === '/api/tags') return Response.json({ models: [{ name: process.env.LEARNLOOP_MODEL || 'learnloop-qwen3:4b' }] });
    const entry = JSON.parse(init.body);
    assert.equal(entry.format.properties.status.enum.includes('supported'), true);
    return Response.json({ message: { content: JSON.stringify({
      status: 'supported', answer: '73 秒。', nextStep: '等待结束后记录读数。',
      reasons: ['原文规定检查点的等待时间为 73 秒。', '等待后才记录传感器读数。'],
      evidence: [{ id: '[F1, Polaris.txt, Section 1]', quote: 'Polaris校准检查点必须等待73秒，然后记录传感器读数。' }],
    }) } });
  });
  const uploaded = { title: 'Polaris.txt', passages: [{ id: 'clip1', materialId: 'file1', page: 1, unit: 'Section', title: 'Polaris.txt',
    text: 'Polaris 校准检查点必须等待 73 秒，然后记录传感器读数。' }] };
  const reply = await generateStudyAnswer({ prompt: 'Polaris 校准检查点需要等待多少秒？', language: 'zh', uploaded });
  assert.equal(reply.status, 'supported');
  assert.equal(reply.citations[0].id, 'clip1');
  assert.match(reply.answer, /73/);
});

test('each CDS703 topic routes a weaker learner to guided practice and a stronger learner to a challenge', async () => {
  for (const topic of TOPICS) {
    const [guided, advanced] = await Promise.all([previewCase(topic.id, 'guided'), previewCase(topic.id, 'challenge')]);
    assert.equal(guided.pre.score, 2);
    assert.equal(guided.plan.difficulty, 'Guided');
    assert.equal(advanced.pre.score, 3);
    assert.equal(advanced.plan.difficulty, 'Challenge');
    assert.notEqual(guided.plan.lesson, advanced.plan.lesson);
    assert.equal(guided.post.score, 3);
    assert.deepEqual(guided.trace.map(event => event.name), ['Diagnose', 'Plan', 'Tutor', 'Assess', 'Reflect', 'Assess', 'Reflect', 'Plan']);
    for (const { result } of guided.trace) {
      assert.ok(result.conclusion && result.evidence.length && result.reasons.length >= 2 && result.nextAction);
    }
  }
});

test('correct answers and rationale are recorded by deterministic grading', async () => {
  const row = await applyAction(graph, newRecord('adaptive', 'grounding'), 'pre', { answers: [0, 2, 0] });
  assert.match(row.trace[0].result.reasons[0], /laptop lending policy/i);
  assert.match(row.trace[0].result.reasons[0], /directly addresses/i);
  await assert.rejects(() => applyAction(graph, row, 'post', { answers: [3, 0, 2] }), /out of order/);
  const practice = await applyAction(graph, row, 'practice', { answers: [2] });
  const post = await applyAction(graph, practice, 'post', { answers: [3, 0, 2] });
  const finish = await applyAction(graph, post, 'followup', { answers: [3] });
  assert.equal(finish.followup.score, 1);
  assert.equal(finish.post.score, 3);
  assert.equal(finish.pre.score, 2);
  await assert.rejects(() => applyAction(graph, finish, 'followup', { answers: [0] }), /out of order/);
});

test('the benchmark arm keeps the same activity regardless of diagnostic performance', async () => {
  const make = answers => applyAction(graph, newRecord('baseline', 'grounding'), 'pre', { answers });
  const [low, high] = await Promise.all([make([0, 1, 1]), make([1, 2, 0])]);
  assert.deepEqual(low.plan, high.plan);
  assert.equal(low.plan.difficulty, 'Standard');
});

test('version-one records can still resume and score the original topic', async () => {
  const record = newRecord('adaptive', 'binary');
  delete record.courseId;
  delete record.profile;
  const old = await applyAction(graph, record, 'pre', { answers: [1, 2, 0] });
  assert.equal(courseFor(old).id, 'binary');
  assert.equal(old.pre.score, 3);
  assert.equal(old.plan.lesson, 'Edge-case challenge');
});

test('the course references distinguish evaluation path and cost', () => {
  const guide = verifiedGuide('How should an agent be evaluated, including success, path, cost, and safety?', 9, [9]);
  assert.equal(guide.citations[0].page, 69);
  assert.match(guide.reasons[1], /steps and selected tools/);
  assert.match(guide.reasons[2], /tokens, elapsed time, and calls/);
  assert.equal(verifiedGuide('How should an agent be evaluated?', 7, [7, 9]), null);
});

test('the local corpus has all nine lectures, stable page citations, and Chinese lookup', async t => {
  const corpus = await corpusInfo();
  if (!corpus) return t.skip('The private course index is supplied with the local package.');
  assert.deepEqual(corpus.lectures.map(item => item.number), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(corpus.pages, 544);
  assert.equal(corpus.indexedPages, 544);
  const queries = [
    'discriminative versus generative', 'probability distribution next word',
    'forget gate set to 1 input gate set to 0', 'queries keys values sequence',
    'diffusion versus autoregressive', 'supervised fine tuning instruction and response',
    '第7讲，RAG 的检索器是什么？', 'reranking after retrieval', 'agent success path cost safety',
  ];
  for (const [i, query] of queries.entries()) {
    const hits = await retrieveCourse(query, { lecture: i + 1 });
    assert.ok(hits.length, query);
    assert.ok(hits.every(hit => hit.lecture === i + 1 && hit.page > 0));
  }
  assert.deepEqual(await retrieveCourse('zzzzzzabcdefghijklmnop'), []);
  assert.deepEqual(await retrieveCourse('直角三角形两条直角边长 7 和 24，请给出斜边长度的公式。'), []);
});

test('uploaded materials keep duplicate uploads, passages, and original files scoped to the owning browser', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { Readable } = await import('node:stream');
  const { createMaterialStore } = await import('../src/material-store.mjs');
  const { retrieveMaterials } = await import('../src/retrieval.mjs');
  const db = new DatabaseSync(':memory:');
  try {
    const store = createMaterialStore(db);
    const part = [
      { number: 1, text: 'Polaris workshop. Set up the simulated calibration sensor.', method: 'text' },
      { number: 2, text: 'The Polaris calibration checkpoint takes 73 seconds. The sensor must settle before recording the stability value.', method: 'text' },
    ];
    function request(filename, text) {
      const form = new FormData();
      form.set('file', new Blob([text]), filename);
      form.set('units', JSON.stringify(part));
      const req = new Request('http://localhost/api/materials', { method: 'POST', body: form });
      const stream = Readable.fromWeb(req.body);
      stream.headers = Object.fromEntries(req.headers.entries());
      return stream;
    }
    const source = part.map(row => row.text).join('\n');
    const added = await store.upload('browser-one', request('Polaris.txt', source));
    assert.equal(added.existing, false);
    const same = await store.upload('browser-one', request('Renamed.txt', source));
    assert.equal(same.existing, true);
    assert.equal(same.material.id, added.material.id);
    assert.equal(store.list('browser-one').length, 1);
    assert.equal(store.list('browser-two').length, 0);
    assert.equal(store.file('browser-two', added.material.id), undefined);
    assert.throws(() => store.collection('browser-two', added.material.id), { status: 404 });
    const matches = retrieveMaterials('How many seconds for the Polaris calibration checkpoint?', store.collection('browser-one', added.material.id));
    assert.equal(matches[0].page, 2);
    assert.equal(matches[0].unit, 'Section');
    assert.equal(matches[0].materialId, added.material.id);
    assert.match(matches[0].text, /73 seconds/);
    await assert.rejects(() => store.upload('browser-one', request('Fake.pdf', source)), { status: 422 });
  } finally {
    db.close();
  }
});
