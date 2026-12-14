import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { useLanguage } from './i18n.jsx';
import { knowledgeBySkill, reviewedQuestions } from './question-review.mjs';
import { localized, skillName } from './study-bank.mjs';
import { Chip, Sources, panelHeading } from './ui.jsx';

export default function QuestionReview({ grade, topic, title, allowAll = false }) {
  const { t, language } = useLanguage();
  const [showAll, setShowAll] = useState(false);
  const questions = reviewedQuestions(grade);
  if (!questions.length) return null;
  const mistakes = questions.filter(({ item }) => !item.correct);
  const shown = showAll ? questions : mistakes;

  return <Stack as="section" className="question-review" gap={3}>
    <Stack direction="horizontal" align="center" justify="between" gap={2} wrap="wrap">
      {panelHeading('h2', title ?? t('Review mistakes', '错题逐题讲解'))}
      <Chip variant={mistakes.length ? 'orange' : 'green'}>{t(`${mistakes.length} incorrect`, `${mistakes.length} 道错题`)}</Chip>
    </Stack>
    {allowAll && <label className="reference-toggle"><input type="checkbox" checked={showAll} onChange={event => setShowAll(event.target.checked)} />
      {t('Show all questions', '查看全部题目')}</label>}
    {shown.length ? <ol className="question-review-list">
      {shown.map(({ question, item, number }, position) => {
        const knowledge = knowledgeBySkill[question.skill];
        return <li key={question.id}>
          <details className="question-review-item" open={position === 0 || undefined}>
            <summary>
              <strong>{t(`Question ${number}`, `第 ${number} 题`)} · {localized(question.prompt, language)}</strong>
              <small>{skillName(topic, question.skill, language)}</small>
            </summary>
            <Stack className="question-review-content" gap={3}>
              <dl className="question-review-choices">
                <Stack as="div"><dt>{t('Your answer', '你的答案')}</dt><dd>{localized(question.options[item.selected], language)}</dd></Stack>
                <Stack as="div"><dt>{t('Correct answer', '正确答案')}</dt><dd>{localized(question.options[question.answer], language)}</dd></Stack>
              </dl>
              <Stack gap={1}><h3>{t('How to solve this question', '本题解法')}</h3><p>{localized(question.explanation, language)}</p></Stack>
              {knowledge && <>
                <Stack gap={1}><h3>{t('Concept explanation', '知识点讲解')}</h3><p>{localized(knowledge.concept, language)}</p></Stack>
                <Stack gap={1}><h3>{t('Further application', '知识点拓展')}</h3><p>{localized(knowledge.extension, language)}</p></Stack>
              </>}
              {question.note && <Sources ids={[question.note]} />}
            </Stack>
          </details>
        </li>;
      })}
    </ol> : <p>{t('All answers in this round were correct.', '这轮题目全部答对。')}</p>}
  </Stack>;
}
