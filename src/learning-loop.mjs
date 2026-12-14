import { Annotation, END, START, StateGraph } from '@langchain/langgraph/web';
import { ASK_AGENT, courseFor } from './course.mjs';
import { courseLesson } from './course-lessons.mjs';
import { courseTitles, skillName, studyQuiz } from './study-bank.mjs';
import { newRecord } from './workflow.mjs';

export const PASS_PERCENT = 60;

export function newLearningRecord(mode, courseId, goal = null) {
  return { ...newRecord(mode, courseId, goal), learningLoop: 1, rounds: [], draft: null, lessons: {} };
}

export function quizFor(record) {
  if (record.stage === 'pre') return studyQuiz(record.courseId, 0);
  const round = record.rounds.length + 1;
  const previousQuestions = [record.pre, ...record.rounds.map(attempt => attempt.grade)].flatMap(grade => grade.questions);
  return studyQuiz(record.courseId, round, round === 1 ? null : record.plan.focus, previousQuestions);
}

export function gradeStudyQuiz(questions, answers) {
  if (!Array.isArray(answers) || answers.length !== questions.length ||
    answers.some(answer => !Number.isInteger(answer) || answer < 0 || answer >= 4)) {
    throw new Error('Answer every question before submitting.');
  }
  const skills = {};
  const items = questions.map((question, index) => {
    const selected = answers[index];
    const correct = selected === question.answer;
    skills[question.skill] ??= { score: 0, total: 0 };
    skills[question.skill].score += Number(correct);
    skills[question.skill].total++;
    return { question: question.id, skill: question.skill, selected, correct };
  });
  return { score: items.filter(item => item.correct).length, total: questions.length, items, skills, questions };
}

export function meetsThreshold(grade) {
  return grade.score * 100 >= grade.total * PASS_PERCENT;
}

function addEvent(record, name, method, conclusion, evidence, reasons, details, nextAction, changes, modelTraceId) {
  function view(languageIndex) {
    const value = text => Array.isArray(text) ? text[languageIndex] : text;
    const fields = rows => rows.map(([label, text]) => ({ label: value(label), value: value(text) }));
    return { method: value(method), summary: value(conclusion), result: {
      conclusion: value(conclusion), evidence: fields(evidence), reasons: reasons.map(value),
      details: fields(details), nextAction: value(nextAction),
    } };
  }
  const entry = { name, ...view(0), zh: view(1), at: new Date().toISOString(), ...(modelTraceId && { modelTraceId }) };
  return { record: { ...record, ...changes, trace: [...record.trace, entry] } };
}

function focusNames(topic, focus) {
  return ['en', 'zh'].map(language => focus.map(key => skillName(topic, key, language)).join(language === 'zh' ? '、' : ', '));
}

function missedSkills(grade, goal) {
  return Object.entries(grade.skills)
    .filter(([, score]) => score.score < score.total)
    .sort(([keyA, a], [keyB, b]) => a.score / a.total - b.score / b.total || Number(keyB === goal) - Number(keyA === goal))
    .map(([key]) => key);
}

function snapshot(topic, grade, earlier = []) {
  const skills = new Map(earlier.map(item => [item.skill, item]));
  for (const [key, score] of Object.entries(grade.skills)) {
    skills.set(key, { skill: key, label: skillName(topic, key, 'en'), ...score, correct: meetsThreshold(score) });
  }
  return [...skills.values()];
}

function skillScores(topic, grade) {
  return Object.entries(grade.skills).map(([key, score]) => [
    focusNames(topic, [key]), `${score.score}/${score.total}`,
  ]);
}

const State = Annotation.Root({ record: Annotation(), action: Annotation(), payload: Annotation() });

const route = {
  pre: 'diagnose', savePlan: 'confirm', teach: 'tutor', coach: 'ask',
  beginAssessment: 'ready', post: 'assess', retry: 'plan',
};
const levels = { Guided: ['Guided', '引导练习'], Standard: ['Standard', '常规讲解'], Challenge: ['Challenge', '进阶挑战'], Review: ['Review', '错题复习'] };

export function buildLearningLoop(generate) {
  return new StateGraph(State)
    .addNode('diagnose', ({ record, payload }) => {
      const topic = courseFor(record);
      const pre = gradeStudyQuiz(quizFor(record), payload.answers);
      const gaps = missedSkills(pre, record.goal);
      return addEvent(record, 'Diagnose', ['Diagnostic rubric', '诊断评分规则'],
        [`Scored ${pre.score}/${pre.total} and identified ${gaps.length} skill gaps.`, `得分 ${pre.score}/${pre.total}，识别出 ${gaps.length} 个待巩固技能。`],
        [[['Topic', '主题'], courseTitles[topic.id]]],
        [['One point per correct answer. Mistakes are grouped by skill.', '每题答对得 1 分，错题按技能归类。'],
          ['Skills with lower accuracy take priority for practice.', '正确率较低的技能优先安排练习。']],
        [[['Skill gaps', '待巩固技能'], focusNames(topic, gaps)], ...skillScores(topic, pre)],
        ['Pass the diagnostic scores and mistakes to Plan.', '将诊断得分和错题交给计划智能体。'],
        { pre, profile: snapshot(topic, pre) });
    })
    .addNode('plan', ({ record, action }) => {
      const topic = courseFor(record);
      const retry = action === 'retry';
      const grade = retry ? record.rounds.at(-1).grade : record.pre;
      const gaps = missedSkills(grade, record.goal);
      const focus = record.mode === 'baseline' && !retry ? topic.priority : gaps.length ? gaps : topic.priority;
      const difficulty = retry ? 'Review' : record.mode === 'baseline' ? 'Standard' : gaps.length ? 'Guided' : 'Challenge';
      const draft = { focus, difficulty, source: record.plan?.source ?? 'cds703', notes: record.plan?.notes ?? '' };
      return addEvent(record, 'Plan', ['Draft learning plan', '拟定学习计划'],
        [`Prepared a plan for ${focus.length} skills.`, `已拟定包含 ${focus.length} 个技能的学习计划。`],
        [[['Latest score', '最近得分'], `${grade.score}/${grade.total}`], ...skillScores(topic, grade)],
        retry
          ? [['The assessment fell below 60%.', '这轮测评低于 60%。'], ['The new plan prioritizes the skills with incorrect answers.', '新计划聚焦这轮答错的技能。']]
          : [['The diagnostic measures the starting point for each skill.', '诊断测量每项技能的初始水平。'],
            ['The lesson level is based on the diagnostic and the selected study mode.', '讲解难度根据诊断结果和学习模式确定。']],
        [[['Focus', '学习重点'], focusNames(topic, focus)], [['Level', '学习难度'], levels[difficulty]]],
        ['Learner reviews and edits the plan before Tutor begins.', '学习者审阅并编辑计划，确认后交给讲解智能体。'],
        { draft, stage: 'plan', lessons: {} });
    })
    .addNode('confirm', ({ record, payload }) => {
      const topic = courseFor(record);
      const focus = Array.isArray(payload.focus) ? [...new Set(payload.focus)] : [];
      if (!focus.length || focus.some(key => !topic.priority.includes(key))) throw new Error('Select at least one skill from this topic.');
      if ((record.rounds.length || record.mode === 'baseline') &&
        (focus.length !== record.draft.focus.length || record.draft.focus.some(key => !focus.includes(key)))) {
        throw new Error('Keep the assigned skills in this plan.');
      }
      const source = payload.source ?? record.draft.source;
      if (typeof source !== 'string' || !/^(cds703|uploads|[0-9a-f-]{36})$/i.test(source)) throw new Error('Select an available source.');
      const notes = typeof payload.notes === 'string' ? payload.notes.trim().slice(0, 500) : '';
      const plan = { ...record.draft, focus, source, notes, skill: focus[0],
        lesson: topic.lessons[focus[0]].label, confirmedAt: new Date().toISOString() };
      return addEvent(record, 'Plan', ['Learner approval', '学习者确认'],
        ['Saved the learner’s plan.', '已保存学习者确认的计划。'],
        [[['Selected focus', '所选重点'], focusNames(topic, focus)], [['Learner notes', '学习者备注'], notes]],
        [['The selected skills define the lesson sections.', '所选技能决定讲解章节。'], ['The selected collection controls retrieval.', '所选资料库决定检索范围。']],
        [], ['Send the confirmed plan and chosen sources to Tutor.', '将确认的计划和选定资料交给讲解智能体。'],
        { plan, stage: 'lesson' });
    })
    .addNode('tutor', async ({ record, payload }) => {
      const topic = courseFor(record);
      const { skill, uploaded, provider, language } = payload;
      if (!record.plan.focus.includes(skill) || record.lessons[skill]) throw new Error('Choose an unfinished lesson section.');
      if (record.plan.source !== 'cds703' && (!uploaded || !provider)) throw new Error('Load a model and select available uploaded material for this lesson.');
      const guide = courseLesson(topic.id, skill);
      let reply;
      if (generate && provider) {
        const intent = record.plan.difficulty === 'Challenge' ? 'Include a difficult boundary case.' : 'Show a guided worked example and a common mistake.';
        const prompt = `Teach ${skillName(topic, skill, 'en')} in ${topic.title}. Explain the method and verify it with an example. ${intent}${
          record.plan.notes ? ` Learner’s notes: ${record.plan.notes}` : ''
        }`.slice(0, 550);
        reply = await generate({ prompt, lecture: null, provider, uploaded, language,
          lesson: { guide, notes: record.plan.notes },
          shareReference: payload.shareReference === true, connection: payload.connection, runContext: payload.runContext });
      }
      let details;
      if (!reply) {
        const english = guide.pages.map(({ lecture, page }) => `Lecture ${lecture}, p. ${page}`).join(' · ');
        const chinese = guide.pages.map(({ lecture, page }) => `第 ${lecture} 讲第 ${page} 页`).join(' · ');
        details = [[['Assigned reading', '指定阅读'], [english, chinese]]];
      } else if (reply.status === 'general') {
        details = [[['Answer source', '答案来源'], ['Model knowledge', '模型知识']]];
      } else {
        details = [[['Evidence used', '引用资料'], reply.sources.join(', ')]];
      }
      const lesson = { skill, reply, reviewedAt: new Date().toISOString() };
      return addEvent(record, 'Tutor', ['Lesson explanation', '学习讲解'],
        [`Prepared ${skillName(topic, skill, 'en')}.`, `已完成「${skillName(topic, skill, 'zh')}」的讲解。`],
        [[['Plan focus', '计划重点'], focusNames(topic, [skill])], [['Source collection', '资料来源'], uploaded?.title ?? 'CDS703']],
        reply?.reasons ?? guide.pages.map(page => page.explanation), details,
        ['Continue to the next planned section or begin assessment.', '完成下一节讲解，或进入新题测评。'],
        { lessons: { ...record.lessons, [skill]: lesson }, tutoring: reply ? [...record.tutoring, { ...reply, kind: 'lesson' }] : record.tutoring }, reply?.traceId);
    })
    .addNode('ask', async ({ record, payload }) => {
      if (!generate) throw new Error('Open the local workspace to use the Q&A agent.');
      const prompt = typeof payload.prompt === 'string' ? payload.prompt.trim().slice(0, 550) : '';
      if (prompt.length < 2) throw new Error('Enter a question for the tutor.');
      const reply = await generate({ ...payload, prompt });
      return addEvent(record, ASK_AGENT.name, ['Course search and model answer', '课件检索与模型问答'], reply.answer,
        [[['Learner question', '学习者提问'], prompt], [['Retrieved passages', '检索片段'], String(reply.retrieved.length)]],
        reply.reasons, [[['Answer source', '答案来源'], reply.status === 'supported' ? ['Course evidence', '课件依据'] : ['Model knowledge', '模型知识']]],
        reply.nextStep, { tutoring: [...record.tutoring, { prompt, ...reply, kind: 'question' }] }, reply.traceId);
    })
    .addNode('ready', ({ record }) => {
      if (record.plan.focus.some(key => !record.lessons[key])) throw new Error('Review every section in the learning plan first.');
      return { record: { ...record, stage: 'post' } };
    })
    .addNode('assess', ({ record, payload }) => {
      const topic = courseFor(record);
      const grade = gradeStudyQuiz(quizFor(record), payload.answers);
      const score = `${grade.score}/${grade.total}`;
      return addEvent(record, 'Assess', ['Assessment rubric', '测评评分规则'],
        [`Scored a new set of questions: ${score}.`, `已批改一组新题，得分 ${score}。`],
        [[['Questions graded', '评分题数'], String(grade.total)]],
        [['One point is awarded for each correct answer.', '每道正确答案计 1 分。'],
          ['The skill breakdown tracks the areas that still need revision.', '按技能拆分得分，定位仍需复习的部分。']],
        [[['Score', '得分'], score], ...skillScores(topic, grade)], ['Pass correct and incorrect responses to Reflect.', '将作答结果交给反馈智能体。'],
        { assessment: grade });
    })
    .addNode('reflect', ({ record }) => {
      const topic = courseFor(record);
      const grade = record.assessment;
      const passed = meetsThreshold(grade);
      const gaps = missedSkills(grade, record.goal);
      const profile = snapshot(topic, grade, record.profile);
      const round = { grade, plan: record.plan, focus: record.plan.focus, lessons: record.lessons, passed };
      return addEvent(record, 'Reflect', ['Learner profile and threshold', '能力画像与通过阈值'],
        passed ? ['Reached the 60% threshold.', '达到 60% 的通过标准。'] : ['Below 60%. Review the missed skills.', '低于 60%，需要复习答错的技能。'],
        [[['Starting score', '起始得分'], `${record.pre.score}/${record.pre.total}`], [['Latest score', '最近得分'], `${grade.score}/${grade.total}`]],
        [['Each attempt records skill-level results so the learner can compare checkpoints.', '每次都保留按技能评分，便于比较学习阶段。'],
          ['A result below 60% returns the incorrect skills to the planner.', '得分低于 60% 时，将答错的技能交回计划智能体。']],
        [[['Errors to review', '复习重点'], focusNames(topic, gaps)]],
        passed ? ['Show the complete learning history.', '展示完整学习记录。'] : ['Return to Plan for targeted review and a new test.', '返回计划阶段，复习错题技能并进行新一轮测评。'],
        { profile, rounds: [...record.rounds, round], post: record.post ?? grade, assessment: null, stage: passed ? 'complete' : 'feedback' });
    })
    .addConditionalEdges(START, ({ action }) => route[action], Object.values(route))
    .addEdge('diagnose', 'plan')
    .addEdge('assess', 'reflect')
    .addEdge('plan', END).addEdge('confirm', END).addEdge('tutor', END).addEdge('ask', END).addEdge('ready', END).addEdge('reflect', END)
    .compile();
}

export async function applyStudyAction(graph, record, action, payload) {
  const stages = { pre: 'pre', savePlan: 'plan', teach: 'lesson', coach: 'lesson', beginAssessment: 'lesson', post: 'post', retry: 'feedback' };
  if (!Object.hasOwn(stages, action) || stages[action] !== record.stage) throw new Error('This step is already complete or is out of order.');
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('The action needs a valid payload.');
  const result = await graph.invoke({ record, action, payload });
  return { ...result.record, revision: record.revision + 1 };
}

export async function previewLearningLoop(courseId, profile) {
  const graph = buildLearningLoop();
  let record = newLearningRecord('adaptive', courseId);
  function makeAnswers(misses, retainSkill) {
    return quizFor(record).map(({ answer, skill }) => {
      if (misses > 0 && skill !== retainSkill) {
        misses--;
        return (answer + 1) % 4;
      }
      return answer;
    });
  }
  const apply = async (action, payload) => { record = await applyStudyAction(graph, record, action, payload); };
  const strongest = courseFor(record).priority.at(-1);
  await apply('pre', { answers: makeAnswers(profile === 'challenge' ? 0 : 6, strongest) });
  async function test(misses) {
    await apply('savePlan', record.draft);
    for (const skill of record.plan.focus) await apply('teach', { skill });
    await apply('beginAssessment', {});
    await apply('post', { answers: makeAnswers(misses, strongest) });
  }
  await test(profile === 'challenge' ? 0 : 5);
  if (record.stage === 'feedback') {
    await apply('retry', {});
    await test(2);
  }
  return record;
}
