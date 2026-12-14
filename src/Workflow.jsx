import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { ArrowDownRight, ChevronRight, Download, GitBranch, MessagesSquare, Play, RotateCcw, ScanLine } from 'lucide-react';
import { ASK_AGENT, BUILT_IN_COURSE, courseFor, TOPICS, WORKFLOW } from './course.mjs';
import { previewLearningLoop } from './learning-loop.mjs';
import { courseTitle, courseTitles, localized } from './study-bank.mjs';
import { Feedback } from './LearningSession.jsx';
import { Action, AGENT_COLORS, AGENT_ICONS, Chip, IconTile, PageIntro, Panel, panelHeading } from './ui.jsx';
import { errorMessage, useLanguage } from './i18n.jsx';
import { rulesFor } from './agent-rules.mjs';
import { ModelAuditHistory } from './ModelAudit.jsx';
import QuestionReview from './QuestionReview.jsx';
import { quizAtTraceEvent } from './question-review.mjs';

const agentNames = { Diagnose: '诊断', Plan: '计划', Tutor: '讲解', Assess: '测评', Reflect: '反馈', 'Q&A': '问答' };
const exchanges = [
  ['Skill gaps', '输出技能缺口'], ['Reviewed study plan', '交接已确认的计划'], ['Lessons and examples', '交接讲解与示例'],
  ['Scores and errors', '输出分数和错题'], ['Progress and next step', '更新能力与下一步'],
];
const agentDetails = {
  Diagnose: '依据 12 道诊断题的评分规则，记录学习者在哪些技能上有困难。',
  Plan: '将错题对应的技能编入学习计划，由学习者修改目标、选择课件并确认。',
  Tutor: '结合确认的计划和学习资料讲解，提供原文依据、解释和实例。',
  Assess: '用不同的题目检查掌握情况，并将分数和错题交给反馈智能体。',
  Reflect: '对比初始能力和每轮测评结果，低于 60% 时将错题技能交回计划智能体。',
  'Q&A': '先检索选定资料，能从原文核对时引用课件。资料覆盖不足时用模型知识回答。',
};
const currentAgent = { pre: 'Diagnose', plan: 'Plan', lesson: 'Tutor', practice: 'Tutor', post: 'Assess', feedback: 'Reflect' };
const runningAgent = { pre: 'Diagnose', savePlan: 'Plan', teach: 'Tutor', coach: 'Q&A', practice: 'Assess', post: 'Assess', retry: 'Plan', followup: 'Assess' };

function agentStatus(agent, record, busy) {
  if (runningAgent[busy] === agent) return 'running';
  if (currentAgent[record?.stage ?? 'pre'] === agent) return 'current';
  return record?.trace.some(event => event.name === agent) ? 'done' : 'waiting';
}

function statusLabel(status, t) {
  const labels = { running: ['Running', '运行中'], current: ['Current', '当前步骤'], done: ['Recorded', '已记录'], waiting: ['Waiting', '待开始'] };
  return t(...labels[status]);
}

function displayEntry(entry, language) {
  return entry && language === 'zh' && entry.zh ? { ...entry, ...entry.zh } : entry;
}

function downloadTrace(record) {
  const data = { topic: courseFor(record).title, session: record.id, events: record.trace };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'learnloop-agent-trace.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 600);
}

function DefinitionList({ data }) {
  return <dl className="trace-definitions">{data.map(({ label, value }) => (
    <Stack as="div" key={label}><dt>{label}</dt><dd>{value || '—'}</dd></Stack>
  ))}</dl>;
}

function TraceInspector({ record, role, live }) {
  const { t, language } = useLanguage();
  const [index, setIndex] = useState(null);
  const entries = record?.trace ?? [];
  const selected = index ?? entries.findLastIndex(entry => !role || entry.name === role);
  const entry = displayEntry(entries[selected], language);
  const agent = [...WORKFLOW, ASK_AGENT].find(item => item.name === (entry?.name || role)) ?? WORKFLOW[0];
  const details = entry?.result;
  const matchingEntries = entries.map((value, i) => ({ value: displayEntry(value, language), i }))
    .filter(({ value }) => !role || value.name === role);
  const name = t(agent.name, agentNames[agent.name]);
  const modelAgent = agent.name === 'Tutor' || agent.name === ASK_AGENT.name;
  const grade = quizAtTraceEvent(record, selected);
  return <><section className="workflow-inspector" aria-label={t('Workflow run details', '智能体执行详情')}>
    <Panel className="event-panel">
      {panelHeading('h2', t('Execution trace', '执行轨迹'), t(`${matchingEntries.length} recorded events`, `已记录 ${matchingEntries.length} 个事件`))}
      {matchingEntries.length ? <ol className="event-list">
        {matchingEntries.map(({ value, i }) => <li key={i}>
          <button type="button" aria-pressed={selected === i} className={selected === i ? 'is-selected' : ''} onClick={() => setIndex(i)}>
            <Stack><strong>{t(value.name, agentNames[value.name] ?? value.name)}</strong><span>{value.method}</span></Stack>
          </button>
        </li>)}
      </ol> : <p className="muted">{t('Start a session or run an example to see actual outputs.', '开始学习或运行示例，即可查看实际输出。')}</p>}
    </Panel>
    <Panel className="event-detail" aria-live="polite">
      <Stack direction="horizontal" align="center" justify="between" gap={3}>
        {panelHeading('h2', entry ? t(`${name} output`, `${name}输出`) : t(`${name} agent`, `${name}智能体`), entry?.method)}
        <IconTile icon={ScanLine} color="mint" small />
      </Stack>
      <Stack className="event-rules" gap={2}>
        <h3>{t('Execution rules', '执行规则')}</h3>
        <ul className="reason-list">{rulesFor(agent.name, record && !record.learningLoop).map(rule => <li key={rule[0]}>{t(...rule)}</li>)}</ul>
      </Stack>
      {entry ? <>
        <Stack className="decision-result"><h3>{t('Conclusion', '结论')}</h3><p>{details?.conclusion ?? entry.summary}</p></Stack>
        {details && <>
          {!!details.evidence.length && <><h3>{t('Input and evidence', '输入和依据')}</h3><DefinitionList data={details.evidence} /></>}
          <h3>{modelAgent ? t('Concept explanation', '知识讲解') : t('Decision basis', '决策依据')}</h3>
          <ol className="reason-list">{details.reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ol>
          {!!details.details.filter(item => item.label !== 'Handoff').length && <>
            <h3>{t('Result', '结果')}</h3><DefinitionList data={details.details.filter(item => item.label !== 'Handoff')} />
          </>}
          <h3>{t('Handoff', '交接与下一步')}</h3><p>{details.nextAction}</p>
        </>}
      </> : <p>{t(agent.detail, agentDetails[agent.name])}</p>}
      {role === ASK_AGENT.name && <Action href="#ask">{t('Open Q&A agent', '打开问答智能体')}</Action>}
    </Panel>
  </section>
  {grade && <Panel className="trace-question-review"><QuestionReview key={selected} grade={grade} topic={courseFor(record)} allowAll /></Panel>}
  {live && modelAgent && <ModelAuditHistory key={`${agent.name}-${entry?.modelTraceId ?? 'recent'}-${record?.revision ?? 0}`}
    agent={agent.name} traceId={entry?.modelTraceId} />}
  </>;
}

export function AgentRail({ record, busy }) {
  const { t } = useLanguage();
  return <Panel className="agent-rail">
    {panelHeading('h2', t('Agent activity', '智能体活动'))}
    <ol className="agent-rail-list">{WORKFLOW.map((agent, index) => <li key={agent.name}>
      <IconTile icon={AGENT_ICONS[index]} color={AGENT_COLORS[index]} small />
      <strong>{t(agent.name, agentNames[agent.name])}</strong>
      <small>{statusLabel(agentStatus(agent.name, record, busy), t)}</small>
    </li>)}</ol>
  </Panel>;
}

export default function Workflow({ record, busy, topic, choosing, runtime, children }) {
  const { t, language } = useLanguage();
  const [sample, setSample] = useState(null);
  const [sampleTopic, setSampleTopic] = useState('grounding');
  const [profile, setProfile] = useState('guided');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [inspect, setInspect] = useState(false);
  const [role, setRole] = useState(null);
  const shown = sample ?? (choosing ? null : record);
  const latest = displayEntry(shown?.trace.at(-1), language);
  const activeTopic = topic ?? (shown && courseFor(shown));

  function inspectAgent(name) {
    setRole(name);
    setInspect(true);
  }

  async function run() {
    setRunning(true);
    setError(null);
    try {
      setSample(await previewLearningLoop(sampleTopic, profile));
      inspectAgent(null);
    } catch (failure) {
      setError(failure);
    } finally {
      setRunning(false);
    }
  }

  return <>
    <PageIntro title={t('Agent workflow', '智能体学习流程')} description={
      `${t('Current course', '当前课程')} · ${BUILT_IN_COURSE.code} · ${localized(courseTitle, language)}`
    }>
      <Action icon={Play} isDisabled={running || !!busy}
        isLoading={running} onClick={sample ? () => { setSample(null); setInspect(false); setRole(null); } : run}>
        {sample ? t('Back to my session', '返回我的学习') : t('Run example', '运行示例')}
      </Action>
    </PageIntro>
    <Panel className="workflow-panel">
      <Stack direction="horizontal" align="center" justify="between" gap={3} wrap="wrap">
        <Stack direction="horizontal" align="center" className="workflow-heading">
          <IconTile icon={GitBranch} />
          {panelHeading('h2', activeTopic ? localized(courseTitles[activeTopic.id], language) : t('Learning loop', '学习闭环'),
            t('Each agent uses the previous step’s output.', '每个智能体接续上一步的结果。'))}
        </Stack>
        {sample && <Chip variant="blue">{t('Example', '示例')}</Chip>}
      </Stack>
      <ol className="workflow-strip" aria-label={t('Agent handoffs', '智能体交接顺序')}>
        {WORKFLOW.map((item, index) => {
          const status = agentStatus(item.name, shown, sample || choosing ? null : busy);
          return <li key={item.name}>
            <button type="button" className={`workflow-node workflow-node--${status}`} aria-pressed={inspect && role === item.name} onClick={() => inspectAgent(item.name)}>
              <IconTile icon={AGENT_ICONS[index]} color={AGENT_COLORS[index]} />
              <strong>{t(item.name, agentNames[item.name])}</strong>
              <span>{localized(exchanges[index], language)}</span>
              <small>{statusLabel(status, t)}</small>
            </button>
            {index < WORKFLOW.length - 1 && <ChevronRight className="workflow-connector" size="1rem" aria-hidden="true" />}
          </li>;
        })}
      </ol>
      <Stack direction="horizontal" className="workflow-branches" align="center" justify="between" gap={2} wrap="wrap">
        <Stack as="span" direction="horizontal" align="center" gap={2} className="workflow-return">
          <RotateCcw size="1rem" aria-hidden="true" /> {t('Below 60% · Reflect sends missed skills back to Plan', '低于 60% 时，反馈将错题技能交回计划')}
        </Stack>
        <button type="button" className="qa-branch" aria-pressed={inspect && role === ASK_AGENT.name} onClick={() => inspectAgent(ASK_AGENT.name)}>
          <ArrowDownRight size="1rem" aria-hidden="true" />{t('Tutor · Q&A agent', '讲解环节 · 问答智能体')}
        </button>
      </Stack>
      <Stack direction="horizontal" align="center" justify="between" gap={3} wrap="wrap" className="workflow-handoff">
        <p>{latest?.result?.nextAction ?? t('Start with a diagnostic quiz to build your learning plan.', '先做诊断测验，建立学习计划。')}</p>
        <Action appearance="ghost" onClick={() => { setRole(null); setInspect(!inspect || !!role); }} aria-expanded={inspect && !role}>
          {inspect && !role ? t('Hide trace', '收起轨迹') : t('Inspect handoffs', '查看各步交接')}
        </Action>
      </Stack>
    </Panel>
    {error && <p role="alert">{errorMessage(error, t)}</p>}
    {inspect && <TraceInspector key={`${shown?.id ?? 'new'}-${role ?? 'all'}`} record={shown} role={role} live={!sample && runtime === 'local'} />}
    {sample ? <Stack gap={4} className="workflow-task">
      <Panel>
        <Stack direction="horizontal" className="sample-controls" align="end" gap={3} wrap="wrap">
          <label>{t('Example topic', '示例主题')}<select value={sampleTopic} onChange={event => setSampleTopic(event.target.value)}>
            {TOPICS.map(value => <option key={value.id} value={value.id}>{localized(courseTitles[value.id], language)}</option>)}
          </select></label>
          <label>{t('Starting profile', '初始能力')}<select value={profile} onChange={event => setProfile(event.target.value)}>
            <option value="guided">{t('Has skill gaps', '有技能缺口')}</option>
            <option value="challenge">{t('Ready for a challenge', '可接受挑战')}</option>
          </select></label>
          <Action icon={Play} isDisabled={running} isLoading={running} onClick={run}>{t('Run again', '重新运行')}</Action>
        </Stack>
      </Panel>
      <Feedback record={sample} sample />
    </Stack> : <Stack gap={4} className="workflow-task">{children}</Stack>}
    <Stack direction="horizontal" gap={3} wrap="wrap" className="workflow-secondary">
      {record && !sample && <Action appearance="ghost" href={choosing ? '#lab' : '#topics'}>{choosing ? t('Resume my session', '继续我的学习') : t('Choose another topic', '选择其他主题')}</Action>}
      <Action appearance="ghost" href="#progress">{t('My progress', '学习进度')}</Action>
      <Action appearance="ghost" href="#evaluation">{t('Evaluation', '项目评估')}</Action>
      <Action appearance="ghost" icon={Download} isDisabled={!shown?.trace.length} onClick={() => downloadTrace(shown)}>{t('Download trace', '下载轨迹')}</Action>
    </Stack>
  </>;
}
