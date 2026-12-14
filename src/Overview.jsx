import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Check, ClipboardList, Layers3, MessagesSquare, Play, Target, Trophy } from 'lucide-react';
import { TOPICS } from './course.mjs';
import { useLanguage } from './i18n.jsx';
import { courseTitles, localized, skillName } from './study-bank.mjs';
import { Action, Chip, IconTile, Panel, panelHeading } from './ui.jsx';

const path = [
  ['Diagnostic quiz', '诊断测验', ClipboardList],
  ['Assigned activity', '学习活动', Target],
  ['Post-quiz', '课后测评', Trophy],
];

export function LearningPath({ record }) {
  const { t } = useLanguage();
  const completed = record?.post ? 3 : record?.practice ? 2 : record?.pre ? 1 : 0;
  return <ol className="path-list">{path.map(([english, chinese, icon], index) => (
    <li key={english}><Stack className="path-row" direction="horizontal">
      <IconTile icon={index < completed ? Check : icon} color={index < completed ? 'mint' : 'purple'} />
      <strong>{t(english, chinese)}</strong>
      {index <= completed && <Chip variant={index < completed ? 'green' : 'purple'}>{index < completed ? t('Complete', '已完成') : t('Up next', '下一步')}</Chip>}
    </Stack></li>
  ))}</ol>;
}

const topicInfo = {
  prompting: { icon: MessagesSquare, lectures: ['Lectures 4–6, 8', '第 4–6、8 讲'], description: '用明确的任务、上下文和输出约束改进提示。' },
  grounding: { icon: Layers3, lectures: ['Lectures 7–8', '第 7–8 讲'], description: '检索相关片段、核对主张，并处理证据缺口。' },
  evaluation: { icon: ClipboardList, lectures: ['Lecture 9', '第 9 讲'], description: '选择有代表性的用例，制定评分规则并核对评审结果。' },
};

export function TopicCards({ records = [] }) {
  const { t, language } = useLanguage();
  return <section className="topic-grid" aria-label={t('AI learning topics', 'AI 学习主题')}>
    {TOPICS.map(topic => {
      const info = topicInfo[topic.id];
      const completed = records.some(record => record.courseId === topic.id && record.stage === 'complete');
      return <Panel key={topic.id} className="topic-card" as="article">
        <Stack direction="horizontal" align="center" justify="between" gap={2}>
          <IconTile icon={info.icon} color={topic.color} />
          {completed ? <Chip variant="green">{t('Completed', '已完成')}</Chip> : <small className="topic-lecture">{t(...info.lectures)}</small>}
        </Stack>
        <h3>{localized(courseTitles[topic.id], language)}</h3>
        <p>{t(topic.description, info.description)}</p>
        <Action href={`#topics/${topic.id}`}>{t('Open topic', '进入主题')}</Action>
      </Panel>;
    })}
  </section>;
}

export function Topics({ topic, records, ready, busy, start }) {
  const { t, language } = useLanguage();
  const [goal, setGoal] = useState('');
  if (!topic) return <Stack gap={3}>
    {panelHeading('h2', t('Choose a topic', '选择学习主题'), t('Each topic starts with a 12-question diagnostic.', '每个主题先做 12 道诊断题。'))}
    <TopicCards records={records} />
  </Stack>;
  return <Panel className="topic-setup">
    <Stack direction="horizontal" align="center" gap={3}><IconTile icon={topicInfo[topic.id].icon} color={topic.color} />
      {panelHeading('h2', localized(courseTitles[topic.id], language), t(topic.description, topicInfo[topic.id].description))}
    </Stack>
    <label className="setup-goal">{t('Learning goal', '学习目标')}
      <select value={goal} onChange={event => setGoal(event.target.value)}>
        <option value="">{t('Choose based on my answers', '根据我的诊断结果选择')}</option>
        {topic.priority.map(key => <option key={key} value={key}>{skillName(topic, key, language)}</option>)}
      </select>
    </label>
    <Stack direction="horizontal" gap={3} wrap="wrap">
      <Action appearance="primary" icon={Play} isDisabled={!ready || !!busy} onClick={() => start('adaptive', topic.id, goal || null)}>
        {t('Start 12-question diagnostic', '开始 12 题诊断')}
      </Action>
      <Action href="#topics">{t('All topics', '全部主题')}</Action>
    </Stack>
  </Panel>;
}

export function Metric({ color, icon, title, value }) {
  return <Panel className="metric" as="article">
    <IconTile color={color} icon={icon} />
    <Stack className="metric-text"><span>{title}</span><strong>{value}</strong></Stack>
  </Panel>;
}
