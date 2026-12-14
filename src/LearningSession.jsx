import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { BookOpen, ClipboardCheck, MessagesSquare, Target } from 'lucide-react';
import { courseFor } from './course.mjs';
import { PASS_PERCENT, quizFor } from './learning-loop.mjs';
import { courseTitles, localized, skillLesson, skillName } from './study-bank.mjs';
import { Action, Chip, IconTile, Panel, panelHeading } from './ui.jsx';
import { ModelPicker, StudyAnswer } from './Knowledge.jsx';
import { SourcePicker } from './Materials.jsx';
import { useLanguage } from './i18n.jsx';
import QuestionReview from './QuestionReview.jsx';
import CourseLessonMaterial from './CourseLessonMaterial.jsx';

const levelNames = { Guided: ['Guided study', '引导学习'], Standard: ['Standard study', '常规学习'],
  Challenge: ['Challenge', '进阶挑战'], Review: ['Targeted review', '错题复习'] };

function headingForRound(index, t) {
  return index === 0 ? t('Starting point', '初始能力') : t(`After round ${index}`, `第 ${index} 次学习后`);
}

function percent(score) {
  return `${(100 * score.score / score.total).toFixed(1).replace(/\.0$/, '')}%`;
}

function StudyQuiz({ record, act, busy }) {
  const { t, language } = useLanguage();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const questions = quizFor(record);
  const question = questions[index];
  const diagnostic = record.stage === 'pre';
  const final = index === questions.length - 1;
  function submit(event) {
    event.preventDefault();
    if (answers[index] === undefined) return;
    if (!final) setIndex(index + 1);
    else act(record, diagnostic ? 'pre' : 'post', { answers: questions.map((_, number) => answers[number]) });
  }
  return <Panel className="study-quiz">
    <Stack direction="horizontal" align="start" justify="between" gap={3}>
      {panelHeading('h2', diagnostic ? t('Diagnostic quiz', '诊断测验') : t('Assessment', '新题测评'),
        diagnostic ? t('Answer 12 questions to establish your starting skill profile.', '回答 12 道题，建立初始能力画像。') :
          t('Apply what you learned to a new set of 12 questions.', '用 12 道新题检验本轮学习效果。'))}
      <Chip variant="purple">{index + 1} / {questions.length}</Chip>
    </Stack>
    <ProgressBar label={t('Quiz progress', '答题进度')} isLabelHidden value={index + 1} max={questions.length} />
    <form onSubmit={submit} className="study-quiz-form">
      <fieldset className="quiz-options">
        <legend>{localized(question.prompt, language)}</legend>
        {question.options.map((option, number) => <label key={number} className="quiz-option">
          <input type="radio" name={question.id} checked={answers[index] === number} disabled={!!busy}
            onChange={() => setAnswers(current => ({ ...current, [index]: number }))} />
          {localized(option, language)}
        </label>)}
      </fieldset>
      <Stack direction="horizontal" align="center" justify="between" gap={2}>
        <Action isDisabled={index === 0 || !!busy} onClick={() => setIndex(index - 1)}>{t('Previous', '上一题')}</Action>
        <Action appearance="primary" type="submit" isDisabled={answers[index] === undefined || !!busy} isLoading={!!busy}>
          {final ? diagnostic ? t('Create my plan', '生成学习计划') : t('See feedback', '查看反馈') : t('Next question', '下一题')}
        </Action>
      </Stack>
    </form>
  </Panel>;
}

function PlanEditor({ record, act, busy, files }) {
  const { t, language } = useLanguage();
  const topic = courseFor(record);
  const [focus, setFocus] = useState(record.draft.focus);
  const [notes, setNotes] = useState(record.draft.notes);
  const [source, setSource] = useState(record.draft.source);
  const report = record.rounds.at(-1)?.grade ?? record.pre;
  const fixedFocus = record.rounds.length > 0 || record.mode === 'baseline';
  return <section className="plan-review-layout">
    <Panel className="plan-editor">
      <Stack direction="horizontal" align="start" gap={3}>
        <IconTile icon={Target} />
        {panelHeading('h2', t('Review your learning plan', '审阅并编辑学习计划'), record.rounds.length
          ? t('The last assessment fell below 60%. Review the missed skills and edit the goal or sources.', '上轮测评低于 60%。本轮复习错题技能，你仍可编辑目标和课件。')
          : t('The plan starts from your diagnostic results. Choose skills, add a goal, and pick course files.', '计划依据诊断结果生成。你可以选择技能、添加目标并指定课件。'))}
        <Chip variant="purple">{localized(levelNames[record.draft.difficulty], language)}</Chip>
      </Stack>
      <form className="query-form" onSubmit={event => { event.preventDefault(); act(record, 'savePlan', { focus, notes, source }); }}>
        <fieldset className="plan-focus">
          <legend>{t('Skills to cover', '本轮学习技能')}</legend>
          {topic.priority.map(key => {
            const grade = report.skills[key];
            return <label className="plan-skill" key={key}>
              <input type="checkbox" checked={focus.includes(key)} disabled={!!busy || fixedFocus}
                onChange={event => setFocus(event.target.checked ? [...focus, key] : focus.filter(skill => skill !== key))} />
              <Stack><strong>{skillName(topic, key, language)}</strong><span>{skillLesson(topic, key, language)}</span></Stack>
              <small>{grade ? `${grade.score}/${grade.total}` : '—'}</small>
            </label>;
          })}
        </fieldset>
        <label htmlFor="plan-notes">{t('Your goal or changes', '学习目标或计划修改')}</label>
        <textarea id="plan-notes" rows={3} maxLength={500} value={notes} onChange={event => setNotes(event.target.value)}
          placeholder={t('For example, use the slides to work through one case and explain each step.', '例如，结合课件讲解一道案例，并解释每一步的理由。')} />
        <SourcePicker items={files} value={source} onChange={setSource} builtIn disabled={!!busy} />
        <Action appearance="primary" icon={BookOpen} type="submit" isDisabled={!focus.length || !!busy} isLoading={busy === 'savePlan'}>
          {t('Confirm plan and study', '确认计划并开始学习')}
        </Action>
      </form>
    </Panel>
    <Panel>
      <QuestionReview grade={report} topic={topic} title={record.rounds.length
        ? t('Previous assessment mistakes', '上轮测评错题') : t('Diagnostic mistakes', '诊断错题')} />
    </Panel>
  </section>;
}

function SessionQA({ record, config, act, busy }) {
  const { t, language } = useLanguage();
  const [question, setQuestion] = useState('');
  const [provider, setProvider] = useState(null);
  const [reference, setReference] = useState(false);
  const chosen = provider ?? (config?.model ? 'local' : 'api');
  const modelReady = chosen === 'local' ? !!config?.model : !!config?.api;
  const answer = record.tutoring.findLast(turn => turn.kind === 'question');
  return <Panel className="session-qa">
    <Stack direction="horizontal" align="center" gap={3}><IconTile icon={MessagesSquare} color="mint" />
      {panelHeading('h2', t('Q&A agent', '问答智能体'), t('Ask about this lesson. The agent checks your selected sources first.', '提问当前章节。智能体优先检索计划中的课件。'))}
    </Stack>
    {modelReady ? <form className="query-form" onSubmit={async event => {
      event.preventDefault();
      if (await act(record, 'coach', { prompt: question.trim(), provider: chosen, shareReference: reference, source: record.plan.source, language })) setQuestion('');
    }}>
      <ModelPicker config={config} provider={chosen} onChange={setProvider} reference={reference} onReference={setReference} id="session-qa-model" />
      <label htmlFor="session-qa-question">{t('Your question', '你的问题')}</label>
      <textarea id="session-qa-question" rows={3} maxLength={550} value={question} onChange={event => setQuestion(event.target.value)} />
      <Action appearance="primary" type="submit" isDisabled={question.trim().length < 2 || !!busy} isLoading={busy === 'coach'}>{t('Ask', '发送问题')}</Action>
    </form> : <Action href="#ask">{t('Open Q&A workspace', '打开问答工作区')}</Action>}
    {answer && <Stack className="generated"><strong>{answer.prompt}</strong><StudyAnswer value={answer} /></Stack>}
  </Panel>;
}

function Lesson({ record, config, act, busy, files }) {
  const { t, language } = useLanguage();
  const topic = courseFor(record);
  const [selected, select] = useState(record.plan.focus[0]);
  const [provider, setProvider] = useState(null);
  const [reference, setReference] = useState(false);
  const chosen = provider ?? (config?.model ? 'local' : 'api');
  const modelReady = chosen === 'local' ? !!config?.model : !!config?.api;
  const section = record.lessons[selected];
  const complete = record.plan.focus.every(key => record.lessons[key]);
  const builtIn = record.plan.source === 'cds703';
  const source = builtIn ? 'CDS703' : record.plan.source === 'uploads' ? t('All my uploads', '我的全部上传资料')
    : files.find(file => file.id === record.plan.source)?.name ?? t('Selected course file', '所选课件');
  return <section className="study-lesson-layout">
    <Panel className="study-lesson">
      {panelHeading('h2', t('Study the plan', '按计划学习'), t(`Source: ${source}`, `资料来源为 ${source}。`))}
      {record.plan.notes && <p>{record.plan.notes}</p>}
      <Stack direction="horizontal" wrap="wrap" gap={2} className="lesson-skills" role="group" aria-label={t('Lesson sections', '讲解章节')}>
        {record.plan.focus.map(key => <Action key={key} appearance={key === selected ? 'primary' : 'secondary'} aria-pressed={key === selected}
          onClick={() => select(key)}>{skillName(topic, key, language)}{record.lessons[key] ? ' ✓' : ''}</Action>)}
      </Stack>
      <h3>{skillName(topic, selected, language)}</h3>
      <p>{skillLesson(topic, selected, language)}</p>
      <CourseLessonMaterial key={`${topic.id}/${selected}/${record.plan.source}`} topic={topic.id} skill={selected}
        source={record.plan.source} notes={record.plan.notes} local={config?.runtime === 'local'} />
      {builtIn && record.plan.difficulty === 'Challenge' && <Stack className="decision-result"><h3>{t('Boundary-case challenge', '边界情况挑战')}</h3>
        <p>{t('Change one condition in the example, such as the intended audience or the completeness of the evidence. Predict what should change in the result and justify it using the rule above.',
          '修改示例中的一项条件，例如受众或证据完整性。预测结果应如何改变，再用上面的规则解释。')}</p></Stack>}
      {section?.reply && <StudyAnswer value={section.reply} />}
      {!section && <Stack gap={3}>
        {modelReady && <ModelPicker config={config} provider={chosen} onChange={setProvider} reference={reference} onReference={setReference} id="lesson-model" />}
        <Stack direction="horizontal" gap={2} wrap="wrap">
          {modelReady && <Action appearance="primary" isDisabled={!!busy} isLoading={busy === 'teach'} onClick={() => act(record, 'teach',
            { skill: selected, provider: chosen, shareReference: reference, language })}>{t('Explain using my plan and sources', '根据计划和课件生成讲解')}</Action>}
          {builtIn && <Action appearance={modelReady ? 'secondary' : 'primary'} isDisabled={!!busy}
            onClick={() => act(record, 'teach', { skill: selected })}>{t('Mark reading complete', '标记本节课件已学')}</Action>}
        </Stack>
        {!builtIn && !modelReady && <p role="status">{t('Start a local model or configure a model API to teach from these files.', '请先启动本地模型或配置模型 API，再根据所选课件生成讲解。')}</p>}
      </Stack>}
      <Action appearance="primary" icon={ClipboardCheck} isDisabled={!complete || !!busy}
        onClick={() => act(record, 'beginAssessment', {})}>{t('Start assessment', '开始新题测评')}</Action>
    </Panel>
    <SessionQA record={record} config={config} act={act} busy={busy} />
  </section>;
}

function Feedback({ record, act, busy, sample = false }) {
  const { t, language } = useLanguage();
  const [selectedRound, setSelectedRound] = useState(null);
  const grades = [record.pre, ...record.rounds.map(round => round.grade)];
  const latest = record.rounds.at(-1);
  const topic = courseFor(record);
  const lastMissedRound = grades.findLastIndex(grade => grade.score < grade.total);
  const reviewRound = grades[selectedRound] ? selectedRound : lastMissedRound >= 0 ? lastMissedRound : grades.length - 1;
  return <Panel className="learning-feedback">
    <Stack direction="horizontal" align="start" justify="between" gap={3} wrap="wrap">
      {panelHeading('h2', t('Learning feedback', '学习反馈'), latest.passed
        ? t('You reached the pass threshold.', '你已达到通过标准。')
        : t('Review the skills behind your incorrect answers and try a new test.', '复习错题对应的技能，再做一轮新题。'))}
      <Chip variant={latest.passed ? 'green' : 'orange'}>{percent(latest.grade)} · {t(`${PASS_PERCENT}% to pass`, `通过线 ${PASS_PERCENT}%`)}</Chip>
    </Stack>
    <section className="skill-table-wrap" aria-label={t('Skill results by round', '各轮能力对比')}>
      <table className="skill-table">
        <thead><tr><th scope="col">{t('Ability', '能力维度')}</th>{grades.map((_, index) => <th key={index} scope="col">{headingForRound(index, t)}</th>)}</tr></thead>
        <tbody>
          <tr><th scope="row">{t('Overall score', '总分')}</th>{grades.map((grade, index) => <td key={index}>{grade.score}/{grade.total} · {percent(grade)}</td>)}</tr>
          {topic.priority.map(key => <tr key={key}><th scope="row">{skillName(topic, key, language)}</th>{grades.map((grade, index) =>
            <td key={index}>{grade.skills[key] ? `${grade.skills[key].score}/${grade.skills[key].total}` : '—'}</td>)}</tr>)}
        </tbody>
      </table>
    </section>
    {grades.length > 2 && <p className="muted">{t('Retests measure the skills selected for review. A dash marks a skill that was not retested.', '复测聚焦本轮复习的技能。破折号表示该轮未测这项技能。')}</p>}
    {!sample && !latest.passed && <Action appearance="primary" isDisabled={!!busy} isLoading={busy === 'retry'}
      onClick={() => act(record, 'retry', {})}>{t('Review missed skills', '复习错题技能')}</Action>}
    <Stack className="feedback-question-review" gap={3}>
      <label className="control-label">{t('Review round', '选择复盘轮次')}
        <select value={reviewRound} onChange={event => setSelectedRound(Number(event.target.value))}>
          {grades.map((_, index) => <option key={index} value={index}>{headingForRound(index, t)}</option>)}
        </select>
      </label>
      <QuestionReview key={reviewRound} grade={grades[reviewRound]} topic={topic} allowAll />
    </Stack>
  </Panel>;
}

export { Feedback };

export default function LearningSession(props) {
  const { record } = props;
  if (record.stage === 'pre' || record.stage === 'post') return <StudyQuiz key={`${record.stage}-${record.rounds.length}`} {...props} />;
  if (record.stage === 'plan') return <PlanEditor {...props} />;
  if (record.stage === 'lesson') return <Lesson {...props} />;
  return <Feedback {...props} />;
}
