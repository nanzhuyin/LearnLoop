import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { BookOpen, ClipboardCheck, Clock3, Download, FlaskConical } from 'lucide-react';
import { TOPICS, courseFor } from './course.mjs';
import { useLanguage } from './i18n.jsx';
import { courseTitles, localized, skillName } from './study-bank.mjs';
import { Action, IconTile, PageIntro, Panel, panelHeading } from './ui.jsx';

function dateLabel(time, language) {
  return new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(time));
}

function resultLabel(result) {
  return result ? `${result.score}/${result.total}` : '—';
}

const modeLabel = (mode, t) => mode === 'baseline' ? t('Fixed-route baseline', '固定路线对照') : t('Adaptive tutor', '自适应导师');
const lastResult = record => record.rounds?.at(-1)?.grade ?? record.post;
const formatGain = record => record.post && record.pre ? 100 * (record.post.score / record.post.total - record.pre.score / record.pre.total) : null;

export function Progress({ records, select }) {
  const { t, language } = useLanguage();
  const completed = records.filter(record => record.stage === 'complete');
  const recent = records[0];
  return <>
    <PageIntro title={t('My progress', '学习进度')} description={t('Review your scores or resume a learning session.', '查看各轮得分，或继续已有的学习会话。')}>
      <Action href="#workflow" icon={FlaskConical}>{t('Return to the workflow', '返回学习流程')}</Action>
    </PageIntro>
    {recent ? <section className="progress-layout">
      <Panel className="progress-card">
        {panelHeading('h2', t('Most recent scores', '最近得分'), t(`${completed.length} completed sessions`, `已完成 ${completed.length} 次学习`))}
        <Stack className="score-bars" gap={2}>
          {[[recent.pre, t('Diagnostic', '诊断')], [lastResult(recent), t('Latest test', '最近测评')]].map(([result, label]) =>
            <Stack className="score-bar" key={label} direction="horizontal" align="center">
              <span>{label}</span><meter min={0} max={result?.total ?? 12} value={result?.score ?? 0} aria-label={label} /><strong>{resultLabel(result)}</strong>
            </Stack>)}
        </Stack>
      </Panel>
      <Panel>
        {panelHeading('h2', t('Session history', '学习记录'))}
        <ul className="history-list">{records.map(record => <li key={record.id}>
          <Stack><strong>{localized(courseTitles[courseFor(record).id], language)}</strong><span>{modeLabel(record.mode, t)} · {dateLabel(record.createdAt, language)}
            {' · '}{record.stage === 'complete' ? t('Completed', '已完成') : t('In progress', '进行中')}</span></Stack>
          <span className="score-transition">{resultLabel(record.pre)} {t('to', '至')} {resultLabel(lastResult(record))}</span>
          <Action size="sm" onClick={() => select(record.id)}>{record.stage === 'complete' ? t('Review', '回看') : t('Resume', '继续')}</Action>
        </li>)}</ul>
      </Panel>
    </section> : <Panel className="empty"><IconTile icon={Clock3} color="blue" />
      {panelHeading('h2', t('No learning sessions yet', '暂无学习记录'))}
      <Action appearance="primary" href="#topics">{t('Choose a topic', '选择主题')}</Action>
    </Panel>}
  </>;
}

function usage(record) {
  const turns = record.tutoring.filter(turn => turn.model);
  const tokens = field => turns.length && turns.every(turn => Number.isInteger(turn[field]))
    ? turns.reduce((total, turn) => total + turn[field], 0) : null;
  return {
    models: [...new Set(turns.map(turn => turn.model))],
    latency: turns.length ? turns.reduce((total, turn) => total + turn.latencyMs, 0) : null,
    input: tokens('inputTokens'), output: tokens('outputTokens'), turns: turns.length,
  };
}

function exportCsv(records) {
  const headers = ['session_id','topic','condition','started_at','stage','pre_score','pre_total','first_post_score','first_post_total','first_gain_pp',
    'latest_score','latest_total','retake_count','source','models','model_turns','model_latency_ms','input_tokens','output_tokens','teacher_fit','feedback_quality'];
  const rows = records.map(record => {
    const ai = usage(record);
    const latest = lastResult(record);
    const initialPlan = record.rounds?.[0]?.plan ?? record.plan;
    return [
      record.id, courseFor(record).title, record.mode, record.createdAt, record.stage, record.pre?.score, record.pre?.total, record.post?.score, record.post?.total,
      formatGain(record)?.toFixed(2), latest?.score, latest?.total, Math.max(0, (record.rounds?.length ?? 1) - 1), initialPlan?.source,
      ai.models.join(' / '), ai.turns, ai.latency, ai.input, ai.output, record.review?.fit, record.review?.quality,
    ];
  });
  const cell = raw => {
    const value = String(raw ?? '');
    const safe = /^[=+@-]/.test(value) && typeof raw === 'string' && Number.isNaN(Number(value)) ? "'" + value : value;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  const csv = '\ufeff' + [headers, ...rows].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'learnloop-evaluation.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function TeacherReview({ record, act, busy }) {
  const { t, language } = useLanguage();
  const [fit, setFit] = useState(record.review?.fit || '');
  const [quality, setQuality] = useState(record.review?.quality || '');
  const ai = usage(record);
  const topic = courseFor(record);
  const plan = record.plan ?? record.draft;
  const focus = plan?.focus ?? (plan?.skill ? [plan.skill] : []);
  return <Stack gap={4} className="teacher-review">
    <dl className="review-data">
      <dt>{t('Diagnostic', '诊断')}</dt><dd>{resultLabel(record.pre)}</dd>
      <dt>{t('Focus', '学习重点')}</dt><dd>{focus.map(skill => skillName(topic, skill, language)).join(' · ') || '—'}</dd>
      <dt>{t('Models', '使用模型')}</dt><dd>{ai.models.join(' · ') || t('Course notes', '课程讲义')}</dd>
      <dt>{t('Model use', '模型开销')}</dt><dd>{t(`${ai.turns} calls`, `${ai.turns} 次调用`)} · {((ai.latency ?? 0) / 1000).toFixed(1)} {t('s', '秒')} ·
        {' '}{ai.input ?? '—'} / {ai.output ?? '—'} {t('input/output tokens', '输入/输出词元')}</dd>
    </dl>
    <details>
      <summary>{t('Inspect diagnostic evidence and coaching', '查看诊断依据与讲解')}</summary>
      <ol className="inspect-list">{record.pre.items.map((item, index) => {
        const question = record.pre.questions?.[index];
        const option = question ? localized(question.options[item.selected], language) : topic.pre[index]?.options[item.selected];
        return <li key={item.question}><strong>{skillName(topic, item.skill, language)}</strong> · {item.correct ? t('Correct', '正确') : t('Needs review', '需要巩固')}<p>{option}</p></li>;
      })}</ol>
      {record.tutoring.map((turn, index) => <blockquote key={index}><strong>{turn.prompt ?? t('Lesson explanation', '章节讲解')}</strong>
        <p>{turn.answer ?? turn.explanation}</p><p>{turn.nextStep ?? turn.question}</p><small>{turn.sources?.join(', ')}</small></blockquote>)}
    </details>
    <form className="rubric-form" onSubmit={event => { event.preventDefault(); if (fit && quality) act(record, 'review', { fit: Number(fit), quality: Number(quality) }); }}>
      <label>{t('Activity fit', '活动匹配度')}
        <select value={fit} onChange={event => setFit(event.target.value)}>
          <option value="">{t('Choose a rating', '选择评分')}</option><option value={1}>{t('1 · Unrelated to the gap', '1 · 未覆盖技能缺口')}</option>
          <option value={2}>{t('2 · Partly addresses the gap', '2 · 部分覆盖缺口')}</option><option value={3}>{t('3 · Directly addresses the gap', '3 · 直接针对缺口')}</option>
        </select>
      </label>
      <label>{t('Feedback quality', '反馈质量')}
        <select value={quality} onChange={event => setQuality(event.target.value)}>
          <option value="">{t('Choose a rating', '选择评分')}</option><option value={1}>{t('1 · Incorrect or unclear', '1 · 有误或含糊')}</option>
          <option value={2}>{t('2 · Mostly clear', '2 · 基本清楚')}</option><option value={3}>{t('3 · Accurate and actionable', '3 · 准确且可操作')}</option>
        </select>
      </label>
      <Stack direction="horizontal" align="center" gap={3} wrap="wrap">
        <Action appearance="primary" type="submit" isDisabled={!fit || !quality || !!busy}>{t('Save review', '保存教师评分')}</Action>
        {record.review && <span role="status" className="muted">{t('Saved', '已保存')} · {record.review.fit}/3 · {record.review.quality}/3</span>}
      </Stack>
    </form>
  </Stack>;
}

export function Evaluation({ records, busy, act, start, ready }) {
  const { t, language } = useLanguage();
  const [selectedId, setSelectedId] = useState('');
  const [topicId, setTopicId] = useState('grounding');
  const [modelChoice, setModelChoice] = useState('');
  const assessed = records.filter(record => record.pre);
  const selected = assessed.find(record => record.id === selectedId) ?? assessed[0];
  const completed = records.filter(record => record.learningLoop && record.courseId === topicId && record.post && usage(record).models.length === 1
    && (record.rounds[0]?.plan ?? record.plan)?.source === 'cds703');
  const models = [...new Set(completed.map(record => usage(record).models[0]))];
  const model = models.includes(modelChoice) ? modelChoice : models[0];
  const matched = model ? completed.filter(record => usage(record).models[0] === model) : [];
  return <>
    <PageIntro title={t('Project evaluation', '项目评估')} description={t('Compare first-round learning gain with the same topic, course source, and model.', '固定主题、课件和模型，比较首轮学习增益。')}>
      <Action appearance="primary" icon={Download} isDisabled={!records.length} onClick={() => exportCsv(records)}>{t('Export CSV', '导出 CSV')}</Action>
    </PageIntro>
    <Stack direction="horizontal" gap={3} wrap="wrap">
      <Action href="#workflow">{t('Return to the workflow', '返回学习流程')}</Action>
      <label className="evaluation-topic">{t('Comparison topic', '比较主题')}
        <select value={topicId} onChange={event => setTopicId(event.target.value)}>
          {TOPICS.map(topic => <option key={topic.id} value={topic.id}>{localized(courseTitles[topic.id], language)}</option>)}
        </select>
      </label>
      {!!models.length && <label className="evaluation-topic">{t('Comparison model', '比较模型')}
        <select value={model} onChange={event => setModelChoice(event.target.value)}>{models.map(name => <option key={name}>{name}</option>)}</select>
      </label>}
    </Stack>
    <section className="comparison-grid" aria-label={t('Evaluation conditions', '评估条件')}>
      {['adaptive', 'baseline'].map((mode, index) => {
        const rows = matched.filter(record => record.mode === mode);
        const gain = rows.length ? (rows.reduce((total, record) => total + formatGain(record), 0) / rows.length).toFixed(1) : '—';
        return <Panel key={mode} className={`condition condition--${mode}`}>
          <IconTile icon={index ? BookOpen : FlaskConical} color={index ? 'blue' : 'purple'} />
          {panelHeading('h2', modeLabel(mode, t), index ? t('A fixed sequence covers all core skills.', '固定学习顺序覆盖全部核心技能。')
            : t('The diagnosis selects the skills for the next lesson.', '根据诊断结果确定下一课的学习重点。'))}
          <dl><dt>{t('Matched sessions', '符合比较条件的会话')}</dt><dd>{rows.length}</dd>
            <dt>{t('Mean first-round gain', '首轮平均增益')}</dt><dd>{rows.length ? t(`${gain} pp`, `${gain} 个百分点`) : gain}</dd></dl>
          <Action isDisabled={!ready || !!busy} onClick={() => start(mode, topicId)}>{index ? t('Start baseline', '启动对照会话') : t('Start adaptive', '启动自适应会话')}</Action>
        </Panel>;
      })}
    </section>
    <Panel className="teacher-panel">
      <Stack direction="horizontal" align="center" gap={3}><IconTile icon={ClipboardCheck} color="mint" />
        {panelHeading('h2', t('Teacher review', '教师复核'), t('Rate how well the plan matches the learner’s errors and how useful the feedback is.', '评估活动与错题技能的匹配程度，以及反馈是否准确、可操作。'))}
      </Stack>
      {selected ? <>
        <label className="review-select">{t('Learning session', '学习会话')}
          <select value={selected.id} onChange={event => setSelectedId(event.target.value)}>
            {assessed.map(record => <option key={record.id} value={record.id}>{localized(courseTitles[courseFor(record).id], language)} · {modeLabel(record.mode, t)} · {dateLabel(record.createdAt, language)}</option>)}
          </select>
        </label>
        <TeacherReview key={selected.id} record={selected} act={act} busy={busy} />
      </> : <p className="muted">{t('Diagnostic results will appear here after a learner submits them.', '学习者提交诊断后，可在这里查看依据。')}</p>}
    </Panel>
  </>;
}
