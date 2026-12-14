import { useEffect, useMemo, useState } from 'react';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Stack } from '@astryxdesign/core/Stack';
import {
  Check, ClipboardList, Lightbulb, MessagesSquare, Play, RotateCcw, Sparkles,
  Target, Trophy,
} from 'lucide-react';
import { courseFor, modeLabel } from './course.mjs';
import { traceBinarySearch } from './legacy-course.mjs';
import { LearningPath, Metric, TopicCards } from './Overview.jsx';
import { ModelPicker, StudyAnswer } from './Knowledge.jsx';
import { SourcePicker } from './Materials.jsx';
import Playground from './Playground.jsx';
import { AgentRail } from './Workflow.jsx';
import { Action, Chip, IconTile, PageIntro, Panel, panelHeading, Sources } from './ui.jsx';

const values = [3, 7, 11, 18, 24, 32, 41, 56, 72];

export function Visualizer({ initialTarget = 32 }) {
  const [target, setTarget] = useState(initialTarget);
  const [index, setIndex] = useState(0);
  const history = useMemo(() => traceBinarySearch(values, target), [target]);
  const { lo, hi, mid, value, comparison } = history[index];
  const finished = mid === null || comparison === 0;
  let stepText;
  if (mid === null) stepText = `lo (${lo}) > hi (${hi}). The interval is empty. Return −1.`;
  else if (comparison === 0) stepText = `Found ${target} at index ${mid}.`;
  else if (comparison > 0) stepText = `${target} > ${value}. Discard index ${mid} and everything to its left.`;
  else stepText = `${target} < ${value}. Discard index ${mid} and everything to its right.`;

  return (
    <Panel className="visualizer">
      <Stack direction="horizontal" align="center" justify="between" className="visualizer-heading">
        {panelHeading('h2', 'Trace binary search', 'Step through the comparisons in a sorted array.')}
        <label className="target-select">
          <span>Target</span>
          <select aria-label="Target" value={target} onChange={event => { setTarget(Number(event.target.value)); setIndex(0); }}>
            <option value={32}>32 · Present</option>
            <option value={36}>36 · Missing</option>
            <option value={3}>3 · First element</option>
            <option value={72}>72 · Last element</option>
          </select>
        </label>
      </Stack>
      <Stack className="trace-box">
        <Stack direction="horizontal" justify="between" align="center" className="range-label">
          <span>lo = {lo} &nbsp; hi = {hi}</span>
          <span>{mid === null ? 'Empty range' : `mid = ${mid}`}</span>
        </Stack>
        <ol className="array" aria-label="Sorted array">
          {values.map((number, i) => {
            const role = i === mid ? (finished ? 'match' : 'mid') : i < lo || i > hi ? 'discarded' : 'kept';
            return (
              <li key={number} className={`cell cell--${role}`} aria-label={`Index ${i}, value ${number}, ${role}`}>
                <span>{i}</span><strong>{number}</strong>
              </li>
            );
          })}
        </ol>
      </Stack>
      <p className="trace-caption" aria-live="polite">{stepText}</p>
      <Stack direction="horizontal" className="viz-controls" wrap="wrap">
        <Action onClick={() => setIndex(index - 1)} isDisabled={index === 0}>Previous step</Action>
        <Action appearance="primary" onClick={() => setIndex(index + 1)} isDisabled={index === history.length - 1}>Next step</Action>
        <Action appearance="ghost" icon={RotateCcw} onClick={() => setIndex(0)} isDisabled={index === 0}>Reset</Action>
      </Stack>
    </Panel>
  );
}

function Options({ question, choice, onChoice, disabled }) {
  return (
    <fieldset disabled={disabled}>
      <legend>{question.prompt}</legend>
      <Stack className="answer-list">
        {question.options.map((option, index) => (
          <label key={option} className={`answer ${choice === index ? 'answer--selected' : ''}`}>
            <input type="radio" name={question.id} value={index} checked={choice === index} onChange={() => onChoice(index)} />
            <span className="answer-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
            <span>{option}</span>
          </label>
        ))}
      </Stack>
    </fieldset>
  );
}

function Quiz({ questions, isPost, record, act, busy }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const question = questions[index];
  const final = index + 1 === questions.length;
  const title = isPost ? 'Post-quiz' : 'Diagnostic quiz';

  async function submit(event) {
    event.preventDefault();
    if (answers[index] === undefined) return;
    if (!final) setIndex(index + 1);
    else await act(record, isPost ? 'post' : 'pre', { answers });
  }

  return (
    <section className="split-grid lab-grid">
      <Panel className="quiz-panel">
        <form onSubmit={submit}>
          <Stack direction="horizontal" justify="between" align="center" className="quiz-count">
            <span>{title}</span><strong>Question {index + 1} of {questions.length}</strong>
          </Stack>
          <ProgressBar label="Quiz progress" isLabelHidden value={index + 1} max={questions.length} />
          <Options
            question={question}
            choice={answers[index]}
            onChoice={choice => setAnswers(previous => Object.assign([...previous], { [index]: choice }))}
            disabled={!!busy}
          />
          <Stack direction="horizontal" justify="between" align="center" className="quiz-controls">
            <Action isDisabled={index === 0 || !!busy} onClick={() => setIndex(index - 1)}>Previous</Action>
            <Action appearance="primary" type="submit" isDisabled={answers[index] === undefined || !!busy} isLoading={busy === (isPost ? 'post' : 'pre')}>
              {final ? isPost ? 'See my results' : 'Submit diagnostic' : 'Next question'}
            </Action>
          </Stack>
        </form>
      </Panel>
      <Stack className="lab-rail" gap={4}>
        <Panel>
          {panelHeading('h2', 'Learning path')}
          <LearningPath record={record} />
        </Panel>
        {isPost && <PracticeResult record={record} />}
        <AgentRail record={record} busy={busy} />
      </Stack>
    </section>
  );
}

function PracticeResult({ record }) {
  const question = courseFor(record).practice[record.plan.skill];
  const correct = !!record.practice.score;
  return (
    <Panel className="practice-result">
      <Chip variant={correct ? 'green' : 'orange'}>{correct ? 'Practice correct' : 'Practice feedback'}</Chip>
      <p><strong>Correct answer</strong> · {question.options[question.answer]}</p>
      <p>{question.explanation}</p>
      <Sources ids={[question.note]} />
    </Panel>
  );
}

function Coach({ record, config, busy, act, files }) {
  const suggestion = record.plan.hint;
  const [prompt, setPrompt] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [provider, setProvider] = useState(null);
  const [reference, setReference] = useState(false);
  const [source, setSource] = useState('cds703');
  const latest = record.tutoring.at(-1);
  const lockedProvider = record.tutoring.find(turn => turn.model)?.provider;
  const chosen = lockedProvider ?? provider ?? (config?.model ? 'local' : 'api');
  const hasModel = chosen === 'api' ? !!config?.api : !!config?.model;
  const count = record.tutoring.length;

  async function submit(event) {
    event.preventDefault();
    if (!hasModel) return;
    if (await act(record, 'coach', { prompt: prompt.trim() || suggestion, provider: chosen, shareReference: reference, source })) setPrompt('');
  }

  return (
    <Panel className="coach">
      <Stack direction="horizontal" className="coach-heading" align="center">
        <IconTile icon={Sparkles} color="mint" />
        {panelHeading('h2', 'Tutor agent', record.plan.lesson)}
      </Stack>
      <p>{record.plan.reason}</p>
      <p>{record.plan.explanation}</p>
      <Sources ids={[record.plan.source]} />
      <Stack className="coach-hint">
        <Lightbulb size="1.05rem" aria-hidden="true" />
        <strong>{suggestion}</strong>
      </Stack>
      {latest && (
        <Stack className="generated"><p><strong>{latest.prompt}</strong></p><StudyAnswer value={latest} /></Stack>
      )}
      {count > 1 && (
        <Stack className="hint-history">
          <Action appearance="ghost" onClick={() => setShowHistory(!showHistory)} aria-expanded={showHistory}>{showHistory ? 'Hide earlier answers' : 'Show earlier answers'}</Action>
          {showHistory && <ol>{record.tutoring.slice(0, -1).map(turn => <li key={turn.at}><strong>{turn.prompt}</strong><StudyAnswer value={turn} /></li>)}</ol>}
        </Stack>
      )}
      {hasModel ? (
        <form onSubmit={submit} className="coach-form">
          {!lockedProvider && <ModelPicker config={config} provider={chosen} onChange={setProvider} reference={reference} onReference={setReference} id="coach-model" />}
          {files.length > 0 && <SourcePicker items={files} builtIn value={source} onChange={setSource} disabled={!!busy} />}
          <label htmlFor="coach-prompt">Ask about this concept</label>
          <textarea id="coach-prompt" maxLength={360} value={prompt} rows={2} placeholder={suggestion} onChange={event => setPrompt(event.target.value)} disabled={!!busy} />
          <Action appearance="primary" icon={Sparkles} type="submit" isDisabled={!!busy} isLoading={busy === 'coach'}>
            {prompt.trim() ? 'Ask tutor' : 'Generate coaching'}
          </Action>
        </form>
      ) : <p className="coach-mode-note">Live coaching uses the local workspace and its course index.</p>}
    </Panel>
  );
}

function Practice({ record, config, act, busy, files }) {
  const [choice, setChoice] = useState();
  const topic = courseFor(record);
  const q = topic.practice[record.plan.skill];
  return (
    <section className="split-grid lab-grid">
      <Stack className="lab-main" gap={4}>
        {topic.id === 'binary' ? <Visualizer initialTarget={record.plan.skill === 'extension' || record.plan.skill === 'bounds' ? 36 : 32} />
          : <Playground topic={topic} plan={record.plan} />}
        <Panel className="quiz-panel practice-quiz">
          <form onSubmit={event => { event.preventDefault(); if (choice !== undefined) act(record, 'practice', { answers: [choice] }); }}>
            <h2>Try it yourself</h2>
            <Options question={q} choice={choice} onChoice={setChoice} disabled={!!busy} />
            <Action appearance="primary" type="submit" isDisabled={choice === undefined || !!busy} isLoading={busy === 'practice'}>Check answer</Action>
          </form>
        </Panel>
      </Stack>
      <Stack className="lab-rail" gap={4}>
        <Coach record={record} config={config} act={act} busy={busy} files={files} />
        <AgentRail record={record} busy={busy} />
      </Stack>
    </section>
  );
}

function FollowUp({ record, act, busy }) {
  const [choice, setChoice] = useState();
  const question = courseFor(record).followup[record.followup?.skill || record.nextPlan.skill];
  return (
    <Panel className="quiz-panel follow-up">
      {panelHeading('h2', 'Follow-up practice', 'Try the activity selected from your post-quiz.')}
      {record.followup ? (
        <Stack className="follow-result" align="start" gap={2}>
          <Chip variant={record.followup.score ? 'green' : 'orange'}>{record.followup.score ? 'Follow-up correct' : 'Follow-up feedback'}</Chip>
          <p>{question.explanation}</p><Sources ids={[question.note]} />
          <p>{record.nextPlan.reason}</p>
        </Stack>
      ) : (
        <form onSubmit={event => { event.preventDefault(); if (choice !== undefined) act(record, 'followup', { answers: [choice] }); }}>
          <Options question={question} choice={choice} onChoice={setChoice} disabled={!!busy} />
          <Action appearance="primary" type="submit" isDisabled={choice === undefined || !!busy} isLoading={busy === 'followup'}>Check follow-up</Action>
        </form>
      )}
    </Panel>
  );
}

function ScoreReview({ record, busy, act }) {
  const gain = record.post.score - record.pre.score;
  const topic = courseFor(record);
  const focus = record.nextPlan ? topic.skills[record.nextPlan.skill] : null;
  return (
    <Stack gap={5}>
      <section className="metric-grid">
        <Metric color="purple" icon={ClipboardList} title="Diagnostic score" value={`${record.pre.score} / 3`} />
        <Metric color="mint" icon={Trophy} title="Post-quiz score" value={`${record.post.score} / 3`} />
        <Metric color="blue" icon={Target} title="Score change" value={`${gain > 0 ? '+' : ''}${gain} of 3 points`} />
      </section>
      <section className="split-grid lab-grid">
        <Panel>
          {panelHeading('h2', 'Review your post-quiz', 'See the rubric for each answer.')}
          <ol className="review-list">
            {record.post.items.map((item, index) => {
              const q = topic.post[index];
              return (
                <li key={item.question}>
                  <Stack align="start" gap={1.5}>
                    <Chip variant={item.correct ? 'green' : 'orange'}>{item.correct ? 'Correct' : 'Review'}</Chip>
                    <h3>{q.prompt}</h3>
                    <p>Your choice · {q.options[item.selected]}</p>
                    {!item.correct && <p>Rubric answer · {q.options[q.answer]}</p>}
                    <p>{q.explanation}</p>
                    <Sources ids={[q.note]} />
                  </Stack>
                </li>
              );
            })}
          </ol>
        </Panel>
        <Stack gap={4}>
          {focus && <Panel className="next-focus">
            <IconTile icon={Target} />
            {panelHeading('h2', focus.label, focus.note)}
            <p>{record.nextPlan.lesson}</p>
          </Panel>}
          <PracticeResult record={record} />
          <AgentRail record={record} busy={busy} />
        </Stack>
      </section>
      {record.nextPlan && <FollowUp record={record} act={act} busy={busy} />}
      <Stack direction="horizontal" gap={3} wrap="wrap">
        <Action appearance="primary" icon={Play} href={topic.id === 'binary' ? '#topics' : `#topics/${topic.id}`}>Start a new session</Action>
        <Action href="#progress">View my progress</Action>
      </Stack>
    </Stack>
  );
}

export default function Lab({ record, config, act, busy, records, files }) {
  const stage = record?.stage || 'intro';

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage]);

  if (!record) {
    return (
      <>
        <PageIntro title="Learning lab" description="Choose an AI topic to begin a session." />
        <TopicCards records={records} />
      </>
    );
  }

  const topic = courseFor(record);
  const stageCopy = {
    pre: ['Diagnostic', 'Answer three questions so Diagnose can find the right starting point.'],
    practice: ['Practice', 'Try the case selected by Plan and check your answer.'],
    post: ['Post-quiz', 'Answer three new questions that cover the same concepts.'],
    complete: ['Session complete', 'Review the answers, explanations, and your next recommended activity.'],
  };
  return (
    <>
      <PageIntro title={stage === 'complete' ? stageCopy[stage][0] : `${topic.title} · ${stageCopy[stage][0]}`} description={stageCopy[stage][1]}>
        <Stack as="span" direction="horizontal" className="course-tag"><MessagesSquare size="1rem" aria-hidden="true" /> {modeLabel(record.mode)}</Stack>
      </PageIntro>
      {stage === 'pre' && <Quiz key="pre" questions={topic.pre} record={record} act={act} busy={busy} />}
      {stage === 'practice' && <Practice record={record} config={config} act={act} busy={busy} files={files} />}
      {stage === 'post' && <Quiz key="post" questions={topic.post} isPost record={record} act={act} busy={busy} />}
      {stage === 'complete' && <ScoreReview record={record} busy={busy} act={act} />}
    </>
  );
}
