import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { BookOpen, CheckCircle2, ScanSearch, SlidersHorizontal } from 'lucide-react';
import { Action, Chip, IconTile, Panel, panelHeading } from './ui.jsx';

const promptParts = [
  { id: 'goal', label: 'Task and audience', text: 'Write a short workshop reminder for first-year students.' },
  { id: 'context', label: 'Source notice', text: 'The AI workshop starts at 10 a.m. in Room 204. Seats are limited and advance registration is required.' },
  { id: 'format', label: 'Output requirements', text: 'Use three bullets headed Time, Place, and Action. Use “Not specified” for any missing field.' },
];

function PromptStudio({ skill }) {
  const [checked, setChecked] = useState(skill === 'extension' ? ['goal', 'context', 'format'] : ['goal']);
  const [missing, setMissing] = useState(skill === 'extension');
  const selected = promptParts.filter(part => checked.includes(part.id));
  const context = missing ? 'The AI workshop takes place in Room 204. Seats are limited and advance registration is required.' : promptParts[1].text;
  return (
    <>
      <fieldset className="control-set">
        <legend>Assemble the prompt</legend>
        {promptParts.map(part => <label key={part.id}><input type="checkbox" checked={checked.includes(part.id)} onChange={() => setChecked(values => values.includes(part.id) ? values.filter(id => id !== part.id) : [...values, part.id])} />{part.label}</label>)}
        <label><input type="checkbox" checked={missing} onChange={event => setMissing(event.target.checked)} />Use a notice with no start time</label>
      </fieldset>
      <Stack className="experiment-box" gap={2}>
        <h3>Assembled prompt</h3>
        {selected.length ? <pre>{selected.map(part => `${part.label}\n${part.id === 'context' ? context : part.text}`).join('\n\n')}</pre> : <p>Select parts to build the prompt.</p>}
        <h3>What the task can support</h3>
        <p aria-live="polite">{!checked.includes('context') ? 'Time, place, and registration need a source notice.' : missing ? 'The notice supports the room and registration rule. The start time is unspecified.' : 'The notice supports 10 a.m., Room 204, and advance registration.'}</p>
      </Stack>
    </>
  );
}

const docs = [
  { id: 'policy', title: 'Campus equipment policy · current', text: 'Return cameras to the media desk by 5 p.m. on the day listed in your loan receipt.', terms: ['return', 'camera', 'equipment', 'media', 'deadline'] },
  { id: 'archive', title: 'Campus equipment policy · archived', text: 'The previous procedure accepted camera returns at the main library.', terms: ['return', 'camera', 'equipment', 'library'] },
  { id: 'room', title: 'Study room booking guide', text: 'Reserve a room online before visiting the study area.', terms: ['room', 'study', 'reserve'] },
];
const queries = {
  present: { question: 'Where and when can I return a camera?', expected: 'policy', answer: 'Return the camera to the media desk by 5 p.m. on the date in your loan receipt.' },
  gap: { question: 'How much is the lost-camera fee?', expected: null, answer: 'These passages do not establish the fee. A lost-equipment policy is needed.' },
  conflict: { question: 'Which location accepts camera returns under the current policy?', expected: 'policy', answer: 'The current policy directs learners to the media desk. The main-library instruction is archived.' },
};

function RetrievalLab({ skill }) {
  const [scenario, setScenario] = useState(skill === 'abstain' ? 'gap' : skill === 'extension' ? 'conflict' : 'present');
  const [selected, setSelected] = useState([]);
  const [checked, setChecked] = useState(false);
  const task = queries[scenario];
  const matches = docs.map(doc => ({ ...doc, score: doc.terms.filter(term => task.question.toLowerCase().includes(term)).length }))
    .sort((a, b) => b.score - a.score);
  const supported = task.expected !== null && selected.includes(task.expected);
  return (
    <>
      <label className="control-label">Question to answer
        <select aria-label="Question to answer" value={scenario} onChange={event => { setScenario(event.target.value); setSelected([]); setChecked(false); }}>
          {Object.entries(queries).map(([id, item]) => <option key={id} value={id}>{item.question}</option>)}
        </select>
      </label>
      <fieldset className="control-set source-picker">
        <legend>Select source passages</legend>
        {matches.map(doc => (
          <label key={doc.id}>
            <input type="checkbox" checked={selected.includes(doc.id)} onChange={() => {
              setSelected(rows => rows.includes(doc.id) ? rows.filter(id => id !== doc.id) : [...rows, doc.id]);
              setChecked(false);
            }} />
            <Stack><strong>{doc.title}</strong><span>{doc.text}</span></Stack>
            <span className="match-count">{doc.score} term matches</span>
          </label>
        ))}
      </fieldset>
      <Action appearance="primary" icon={ScanSearch} isDisabled={!selected.length} onClick={() => setChecked(true)}>Check evidence</Action>
      {checked && <Stack className="experiment-box" aria-live="polite" gap={2}>
        <Chip variant={supported ? 'green' : 'orange'}>{supported ? 'Supported answer' : 'Evidence gap'}</Chip>
        <p>{supported || !task.expected ? task.answer : 'Select the current policy passage to verify the requested detail.'}</p>
      </Stack>}
    </>
  );
}

const sampleResponses = [
  { id: 'a', content: '{"answer":"Return to the media desk.","source":"Policy excerpt"}', correct: true, complete: false },
  { id: 'b', content: '{"answer":"Return to the media desk by 5 p.m.","source":"Policy excerpt"}', correct: true, complete: true },
];
const rubric = [
  { id: 'format', label: 'Required format', test: entry => {
    try { const parsed = JSON.parse(entry.content); return !!parsed.answer && !!parsed.source; } catch { return false; }
  } },
  { id: 'ground', label: 'Factual support', test: entry => entry.correct },
  { id: 'complete', label: 'Complete answer', test: entry => entry.complete },
];

function RubricLab({ skill }) {
  const [criteria, setCriteria] = useState(skill === 'extension' ? ['format', 'ground', 'complete'] : ['format']);
  const used = rubric.filter(item => criteria.includes(item.id));
  return (
    <>
      <p className="case-source"><strong>Case.</strong> The equipment policy gives a 5 p.m. return deadline at the media desk. The user asks where and when to return an item.</p>
      <fieldset className="control-set">
        <legend>Choose rubric criteria</legend>
        {rubric.map(item => <label key={item.id}><input type="checkbox" checked={criteria.includes(item.id)} onChange={() => setCriteria(values => values.includes(item.id) ? values.filter(id => id !== item.id) : [...values, item.id])} />{item.label}</label>)}
      </fieldset>
      <Stack className="sample-answers" gap={2}>
        {sampleResponses.map(entry => {
          const failed = used.filter(item => !item.test(entry));
          return <Stack className="experiment-box" key={entry.id} gap={2}>
            <Stack direction="horizontal" align="center" justify="between">
              <strong>Response {entry.id.toUpperCase()}</strong>
              <Chip variant={!used.length ? 'neutral' : failed.length ? 'orange' : 'green'}>{used.length ? `${used.length - failed.length}/${used.length} passed` : 'No criteria selected'}</Chip>
            </Stack>
            <pre>{entry.content}</pre>
            {failed.length > 0 && <p>Needs review · {failed.map(item => item.label).join(', ')}</p>}
          </Stack>;
        })}
      </Stack>
    </>
  );
}

const exercises = { prompting: PromptStudio, grounding: RetrievalLab, evaluation: RubricLab };
const related = { prompting: 'CDS703 · Lecture 6, slides 10–13 and 25', grounding: 'CDS703 · Lectures 7–8, retrieval and source evidence', evaluation: 'CDS703 · Lecture 9, slide 69' };

export default function Playground({ topic, plan }) {
  const Exercise = exercises[topic.id];
  return (
    <Panel className="playground">
      <Stack direction="horizontal" align="center" gap={3}>
        <IconTile icon={SlidersHorizontal} color={topic.color} />
        {panelHeading('h2', topic.lab, plan.lesson)}
      </Stack>
      <Exercise skill={plan.skill} />
      <Stack direction="horizontal" align="center" className="lab-source"><BookOpen size="0.95rem" aria-hidden="true" /><span>{related[topic.id]}</span></Stack>
    </Panel>
  );
}
