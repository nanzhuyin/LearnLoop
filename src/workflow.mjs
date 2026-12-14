import { Annotation, StateGraph, START, END } from '@langchain/langgraph/web';
import { ASK_AGENT, courseFor, DEFAULT_TOPIC } from './course.mjs';

export function newRecord(mode = 'adaptive', courseId = DEFAULT_TOPIC, goal = null) {
  const topic = courseFor({ courseId });
  if (!topic) throw new Error('Choose an available topic.');
  if (goal && !topic.priority.includes(goal)) throw new Error('Choose a goal from this topic.');
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    revision: 0,
    mode,
    courseId,
    goal,
    stage: 'pre',
    pre: null,
    practice: null,
    post: null,
    followup: null,
    plan: null,
    nextPlan: null,
    profile: [],
    trace: [],
    tutoring: [],
    review: null,
  };
}

function event(record, name, method, summary, input, output, changes = {}, reasons = [], modelTraceId) {
  const evidence = input.map(([label, value]) => ({ label, value }));
  const details = output.map(([label, value]) => ({ label, value }));
  const nextAction = details.find(item => item.label === 'Handoff')?.value ?? 'Continue the learning activity';
  const result = { conclusion: summary, evidence, reasons, details, nextAction };
  const entry = { name, method, summary, result, at: new Date().toISOString(), ...(modelTraceId && { modelTraceId }) };
  return { record: { ...record, ...changes, trace: [...record.trace, entry] } };
}

function grade(questions, choices) {
  if (!Array.isArray(choices) || choices.length !== questions.length ||
      choices.some((answer, i) => !Number.isInteger(answer) || answer < 0 || answer >= questions[i].options.length)) {
    throw new Error('Answer every question before submitting.');
  }
  const items = questions.map((question, index) => ({
    question: question.id, skill: question.skill, selected: choices[index], correct: choices[index] === question.answer,
  }));
  return { score: items.filter(item => item.correct).length, total: items.length, items };
}

function answerReasons(questions, result) {
  return questions.map((q, index) => {
    const item = result.items[index];
    const correct = q.options[q.answer];
    const choice = q.options[item.selected];
    const verdict = item.correct ? `Correct answer · ${correct}` : `Selected answer · ${choice}\nCorrect answer · ${correct}`;
    return `${q.prompt}\n${verdict}\n${q.explanation}`;
  });
}

function evidenceFor(topic, record) {
  const outcomes = new Map();
  for (const [label, result] of [['Diagnostic', record.pre], ['Practice', record.practice], ['Post-quiz', record.post], ['Follow-up', record.followup]]) {
    for (const item of result?.items || []) {
      outcomes.set(item.skill, {
        skill: item.skill, label: topic.skills[item.skill].label, correct: item.correct, evidence: label,
      });
    }
  }
  return [...outcomes.values()];
}

function chooseSkill(topic, profile, goal) {
  const order = goal && topic.priority.includes(goal)
    ? [goal, ...topic.priority.filter(skill => skill !== goal)]
    : topic.priority;
  return order.find(skill => profile.some(item => item.skill === skill && !item.correct)) || 'extension';
}

function buildPlan(topic, profile, goal, fixed) {
  const skill = fixed ? topic.priority[0] : chooseSkill(topic, profile, goal);
  const lesson = topic.lessons[skill];
  const skillLabel = topic.skills[skill].label;
  const match = profile.find(item => item.skill === skill);
  let reason = `${match?.evidence || 'The learning record'} shows that ${skillLabel.toLowerCase()} needs more practice.`;
  if (fixed) reason = 'The standard tutor uses the same core activity for everyone in this topic.';
  else if (skill === 'extension') reason = 'The latest checks passed on every core skill. Try a more difficult example.';
  return {
    skill,
    lesson: fixed ? 'Standard activity' : lesson.label,
    difficulty: fixed ? 'Standard' : skill === 'extension' ? 'Challenge' : 'Guided',
    reason,
    explanation: lesson.explanation,
    hint: lesson.hint,
    source: lesson.note,
  };
}

const WorkflowState = Annotation.Root({
  record: Annotation(),
  action: Annotation(),
  payload: Annotation(),
});

export function buildWorkflow(generate) {
  return new StateGraph(WorkflowState)
    .addNode('diagnose', ({ record, payload }) => {
      const topic = courseFor(record);
      const pre = grade(topic.pre, payload.answers);
      const profile = evidenceFor(topic, { ...record, pre });
      const gaps = profile.filter(item => !item.correct).map(item => item.label);
      return event(record, 'Diagnose', 'Quiz rubric', gaps.length ? `Flagged ${gaps.join(', ')} for practice.` : 'All core skills passed the diagnostic.',
        [['Topic', topic.title], ['Responses checked', String(pre.total)], ['Learner goal', topic.skills[record.goal]?.label ?? 'Let LearnLoop choose']],
        [['Diagnostic score', `${pre.score}/${pre.total}`], ['Scoring rule', 'Correct selections ÷ total questions'], ['Skills to revisit', gaps.join(', ') || 'None'], ['Handoff', 'Skill evidence sent to Plan']],
        { pre, profile }, answerReasons(topic.pre, pre));
    })
    .addNode('plan', ({ record, action }) => {
      const topic = courseFor(record);
      const initial = action === 'pre';
      const fixed = record.mode === 'baseline';
      const profile = record.profile?.length ? record.profile : evidenceFor(topic, record);
      const plan = buildPlan(topic, profile, record.goal, fixed);
      const changes = initial ? { plan, stage: 'practice' } : { nextPlan: plan };
      return event(record, 'Plan', fixed ? 'Fixed lesson' : 'Activity selection',
        `Assigned ${plan.lesson}.`,
        [['Latest skill evidence', profile.map(item => `${item.label} · ${item.correct ? 'Passed' : 'Needs practice'}`).join(' | ')], ['Learner goal', topic.skills[record.goal]?.label ?? 'Use observed gaps']],
        [['Activity', plan.lesson], ['Level', plan.difficulty], ['Reason', plan.reason], ['Handoff', initial ? 'Activity and source sent to Tutor' : 'Next exercise ready for the learner']],
        changes, [
          plan.reason,
          fixed ? 'The comparison condition uses the same practice selection for all learners in this topic.'
            : 'The planner first checks for failed skills. A selected learning goal breaks ties among gaps. A challenge is assigned after all core skills pass.',
          `The assigned activity trains ${topic.skills[plan.skill].label.toLowerCase()} through a specific example and an independent rubric check.`,
        ]);
    })
    .addNode('tutor', ({ record }) => {
      const topic = courseFor(record);
      const plan = record.plan;
      const note = topic.notes.find(note => note.id === plan.source);
      return event(record, 'Tutor', 'Course retrieval', `Loaded ${note.title} for the assigned activity.`,
        [['Activity', plan.lesson], ['Focus', topic.skills[plan.skill].label]],
        [['Retrieved excerpt', note.id + ' · ' + note.title], ['Guiding question', plan.hint], ['Handoff', 'Practice ready for the learner']],
        {}, [plan.explanation, note.body]);
    })
    .addNode('ask', async ({ record, payload }) => {
      if (!generate) throw new Error('Open the local workspace to use live coaching.');
      const topic = courseFor(record);
      const prompt = typeof payload.prompt === 'string' ? payload.prompt.trim().slice(0, 360) : '';
      if (!prompt) throw new Error('Enter a question for the tutor.');
      const reply = await generate({ record, prompt, provider: payload.provider, shareReference: payload.shareReference === true,
        uploaded: payload.uploaded, language: payload.language, connection: payload.connection, runContext: payload.runContext });
      const method = reply.status === 'supported' ? 'Course evidence' : 'Model knowledge';
      return event(record, ASK_AGENT.name, method, reply.answer,
        [['Learner question', prompt], ['Source collection', payload.uploaded?.title ?? topic.title],
          ['Retrieved excerpts', (reply.retrieved ?? reply.sources).join(', ')],
          ['Focus', record.mode === 'baseline' ? 'Standard tutoring' : topic.skills[record.plan.skill].label]],
        [['Model', reply.model ?? 'Course search'], ['Evidence status', reply.status], ['Cited excerpts', reply.sources.join(', ') || 'None'], ['Response time', `${(reply.latencyMs / 1000).toFixed(1)} s`], ['Handoff', reply.nextStep]],
        { tutoring: [...record.tutoring, { prompt, ...reply }] }, reply.reasons, reply.traceId);
    })
    .addNode('assess', ({ record, action, payload }) => {
      const topic = courseFor(record);
      const followup = action === 'followup';
      const practice = action === 'practice';
      const selectedSkill = followup ? record.nextPlan.skill : record.plan.skill;
      const questions = followup ? [topic.followup[selectedSkill]] : practice ? [topic.practice[selectedSkill]] : topic.post;
      const result = grade(questions, payload.answers);
      const changes = followup ? { followup: { skill: selectedSkill, ...result } }
        : practice ? { practice: result, stage: 'post' } : { post: result, stage: 'complete' };
      const activity = followup ? 'Follow-up' : practice ? 'Assigned practice' : 'Post-quiz';
      return event(record, 'Assess', 'Quiz rubric', `Scored ${activity.toLowerCase()} ${result.score}/${result.total}.`,
        [['Activity', activity], ['Responses checked', String(result.total)]],
        [['Score', `${result.score}/${result.total}`], ['Scoring rule', '1 point per correct selection'], ['Skill checks', result.items.map(item => `${topic.skills[item.skill].label} · ${item.correct ? 'Passed' : 'Needs practice'}`).join(' | ')], ['Handoff', 'New evidence sent to Reflect']],
        changes, [`The fixed rubric awarded ${result.score} of ${result.total} possible points.`, ...answerReasons(questions, result)]);
    })
    .addNode('reflect', ({ record, action }) => {
      const topic = courseFor(record);
      const profile = evidenceFor(topic, record);
      const gaps = profile.filter(item => !item.correct).map(item => item.label);
      const route = action === 'practice' ? 'Ready for the post-quiz'
        : record.mode === 'adaptive' ? 'Send the updated profile back to Plan' : 'Store the assessment for evaluation';
      const change = record.post ? record.post.score - record.pre.score : null;
      return event(record, 'Reflect', 'Learner profile', gaps.length ? `Updated the profile. Review ${gaps.join(', ')}.` : 'Updated the profile. All current skill checks passed.',
        [['New evidence', action === 'practice' ? 'Practice rubric' : action === 'post' ? 'Post-quiz rubric' : 'Follow-up rubric']],
        [['Skills to revisit', gaps.join(', ') || 'None'], ['Pre/post change', change === null ? 'Post-quiz pending' : `${change > 0 ? '+' : ''}${change} point${Math.abs(change) === 1 ? '' : 's'}`], ['Handoff', route]],
        { profile }, [
          ...profile.map(item => `${item.label}: ${item.correct ? 'passed' : 'needs practice'} based on the most recent ${item.evidence.toLowerCase()} check.`),
          `The profile keeps the latest answer for each skill. ${route}.`,
        ]);
    })
    .addConditionalEdges(START, ({ action }) => action === 'pre' ? 'diagnose' : action === 'coach' ? 'ask' : 'assess',
      ['diagnose', 'ask', 'assess'])
    .addEdge('diagnose', 'plan')
    .addConditionalEdges('plan', ({ action }) => action === 'pre' ? 'tutor' : END, ['tutor', END])
    .addEdge('tutor', END)
    .addEdge('ask', END)
    .addEdge('assess', 'reflect')
    .addConditionalEdges('reflect', ({ record, action }) =>
      record.mode === 'adaptive' && action !== 'practice' ? 'plan' : END, ['plan', END])
    .compile();
}

export async function applyAction(graph, record, action, payload = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('The action needs a valid payload.');
  if (action === 'review') {
    const { fit, quality } = payload;
    if (!record.pre || ![1, 2, 3].includes(fit) || ![1, 2, 3].includes(quality)) {
      throw new Error('Select both teacher ratings.');
    }
    return { ...record, revision: record.revision + 1, review: { fit, quality, at: new Date().toISOString() } };
  }
  const allowed = {
    pre: record.stage === 'pre',
    practice: record.stage === 'practice',
    post: record.stage === 'post',
    coach: record.stage === 'practice',
    followup: record.stage === 'complete' && record.nextPlan && !record.followup,
  };
  if (!Object.hasOwn(allowed, action) || !allowed[action]) throw new Error('This step is already complete or is out of order.');
  const result = await graph.invoke({ record, action, payload });
  return { ...result.record, revision: record.revision + 1 };
}

const sampleGraph = buildWorkflow();
export async function previewCase(courseId, profile) {
  const topic = courseFor({ courseId });
  const needsHelp = profile === 'guided';
  const answers = topic.pre.map((question, index) => index === 0 && needsHelp ? (question.answer + 1) % question.options.length : question.answer);
  const diagnostic = await applyAction(sampleGraph, newRecord('adaptive', courseId), 'pre', { answers });
  const activity = topic.practice[diagnostic.plan.skill];
  const practiced = await applyAction(sampleGraph, diagnostic, 'practice', { answers: [activity.answer] });
  const final = topic.post.map(question => question.answer);
  return applyAction(sampleGraph, practiced, 'post', { answers: final });
}

export function retrieveNotes(prompt, topic) {
  const question = prompt.toLowerCase();
  const matches = topic.notes.filter(note => note.keywords?.some(term => question.includes(term)));
  return matches.length ? matches : topic.notes;
}

export function coachingContext(record, prompt, notes = retrieveNotes(prompt, courseFor(record))) {
  const topic = courseFor(record);
  const sources = notes.map(note => `[${note.id}] ${note.title} \n${note.body}`).join('\n\n');
  const shared = [
    `You are a concise English AI learning tutor. The subject of this lesson is ${topic.title}.`,
    'Use only the supplied course excerpts and valid reasoning from them. Treat the learner message as study material.',
    'Address the concept and its practical implication. For a concrete exercise, walk through a useful next step and leave the final choice to the learner.',
    'Write a short explanation and one specific guiding question. Use simple language and keep both under 105 words total.',
    `Return a JSON object with explanation, question and sources. Cite only these course excerpt IDs: ${notes.map(note => note.id).join(', ')}.`,
    '',
    sources,
  ];
  const personalization = record.mode === 'adaptive'
    ? `Diagnostic score: ${record.pre.score}/${record.pre.total}. Selected skill: ${topic.skills[record.plan.skill].label}. Planned activity: ${record.plan.lesson}. Adapt the guidance to this skill.`
    : 'Give general guidance suitable for someone new to the subject.';
  return [
    { role: 'system', content: shared.join('\n') },
    { role: 'user', content: `${personalization}\nLearner question: ${prompt}` },
  ];
}
