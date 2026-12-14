import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { BookOpen, Check, Search, Sparkles, UploadCloud } from 'lucide-react';
import { askCourse, searchCourse } from './client.mjs';
import { errorMessage, useLanguage } from './i18n.jsx';
import { lectureTitles, localized } from './study-bank.mjs';
import { Action, Chip, IconTile, PageIntro, Panel, panelHeading, Sources } from './ui.jsx';
import { openSource, sourceLocation, SourcePicker } from './Materials.jsx';
import { ModelAuditDisclosure } from './ModelAudit.jsx';

export function ModelPicker({ config, provider, onChange, reference, onReference, id = 'study-model' }) {
  const { t } = useLanguage();
  if (!config?.api) return <a className="text-link" href="#models">{t('Connect a model API', '接入模型 API')}</a>;
  return <Stack className="model-picker">
    <Stack direction="horizontal" align="center" justify="between" gap={2}>
      <label htmlFor={id}>{t('Model source', '模型来源')}</label>
      <a className="text-link" href="#models">{t('Manage connection', '管理连接')}</a>
    </Stack>
    <select id={id} value={provider} onChange={event => onChange(event.target.value)}>
      <option value="local" disabled={!config.model}>{t('Local Ollama', '本地 Ollama')} · {config.model || t('Unavailable', '未就绪')}</option>
      <option value="api">{t('Compatible API', '兼容 API')} · {config.api.model}</option>
    </select>
    {provider === 'api' && <label className="reference-toggle"><input type="checkbox" checked={reference} onChange={event => onReference(event.target.checked)} />
      {t('Allow this API to receive matching source excerpts', '允许向此 API 发送匹配的课件片段')}</label>}
  </Stack>;
}

export function StudyAnswer({ value }) {
  const { t, language } = useLanguage();
  if (!value) return null;
  const supported = value.status === 'supported' || (!value.status && value.sources?.length);
  const resultLabel = supported ? t('Course evidence', '课件依据') : value.status === 'general' ? t('Model knowledge', '模型知识')
    : t('Evidence insufficient', '原答复证据不足');
  return <Stack className="structured-answer" aria-live="polite" gap={3}>
    <Stack direction="horizontal" gap={2} wrap="wrap" align="center">
      <Chip variant={supported ? 'green' : value.status === 'general' ? 'blue' : 'orange'}>{resultLabel}</Chip>
      {value.model && <small className="muted">{value.model} · {(value.latencyMs / 1000).toFixed(1)} {t('s', '秒')}</small>}
    </Stack>
    <Stack className="decision-result"><h3>{t('Answer', '直接答案')}</h3><p>{value.answer ?? value.explanation}</p></Stack>
    {value.reasons?.length > 0 && <Stack gap={1.5}><h3>{t('Concept explanation', '知识讲解')}</h3>
      <ol className="reason-list">{value.reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ol>
    </Stack>}
    {value.citations?.length > 0 && <Stack gap={1.5}><h3>{t('Source evidence', '课件出处')}</h3><ul className="source-evidence">
      {value.citations.map(item => <li key={item.id + (item.quote || '')}>
        {item.lecture || item.materialId ? <a href={openSource(item)} target="_blank" rel="noreferrer">{sourceLocation(item, language)}</a> : <Sources ids={[item.id]} />}
        {item.quote && <blockquote>{item.quote}</blockquote>}
      </li>)}
    </ul></Stack>}
    {!value.citations && value.sources?.length > 0 && <Sources ids={value.sources} />}
    <Stack gap={1}><h3>{t('Further application', '延伸应用')}</h3><p>{value.nextStep ?? value.question}</p></Stack>
    {value.traceId && <ModelAuditDisclosure id={value.traceId} />}
  </Stack>;
}

function AnswerPath({ answer, busy }) {
  const { t } = useLanguage();
  const outcome = answer?.retrieval?.outcome;
  const sourceCheck = {
    verified: t('Supporting evidence verified', '已核对支持答案的课件依据'),
    'no-matches': t('No matching course passage', '没有找到匹配的课件片段'),
    'not-supported': t('The passages did not establish the answer', '检索片段不足以支持答案'),
    'verifier-unavailable': t('Local verification unavailable for this API setting', '当前 API 设置下无法本地核对课件'),
    'context-limit': t('Local prompt budget reached', '课件片段超出本机提示词预算'),
  };
  const stages = [
    [t('Search course files', '检索课件'), answer ? t(`${answer.retrieved.length} candidate passages`, `找到 ${answer.retrieved.length} 条候选片段`)
      : busy === 'ask' ? t('Working…', '正在处理…') : t('Search the selected material first.', '先搜索选定的学习资料。')],
    [t('Check coverage', '核对证据'), sourceCheck[outcome] ?? t('Check that passages answer the question.', '核对片段能否回答这个问题。')],
    [t('Write the explanation', '生成解释'), answer ? answer.status === 'supported' ? t('Used course evidence', '采用课件依据') : t('Used model knowledge', '采用模型知识')
      : t('Use model knowledge when sources leave a gap.', '课件覆盖不足时使用模型知识。')],
  ];
  return <Panel className="answer-path">
    {panelHeading('h2', t('Answer path', '问答流程'))}
    <ol>{stages.map(([label, details]) => <li key={label}>
      {answer && <Check size="1rem" aria-hidden="true" />}
      <Stack><strong>{label}</strong><span>{details}</span></Stack>
    </li>)}</ol>
  </Panel>;
}

export default function Knowledge({ config, files, initialSource, initialLecture }) {
  const { t, language } = useLanguage();
  const [prompt, setPrompt] = useState('');
  const [lecture, setLecture] = useState(String(initialLecture ?? ''));
  const [matches, setMatches] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const [model, setModel] = useState(null);
  const [reference, setReference] = useState(false);
  const [pickedSource, setSource] = useState(null);
  const local = config?.runtime === 'local';
  const corpus = config?.corpus;
  const source = pickedSource ?? (files.some(file => file.id === initialSource) ? initialSource : corpus || !files.length ? 'cds703' : 'uploads');
  const provider = model ?? (config?.model ? 'local' : config?.api ? 'api' : 'local');
  const modelReady = provider === 'api' ? !!config?.api : !!config?.model;

  async function run(operation) {
    if (busy || prompt.trim().length < 2) return;
    setError(null);
    setBusy(operation);
    setMatches(null);
    setAnswer(null);
    const filter = lecture && source === 'cds703' ? Number(lecture) : null;
    try {
      if (operation === 'search') setMatches(await searchCourse(prompt.trim(), filter, source));
      else setAnswer(await askCourse({ prompt: prompt.trim(), lecture: filter, provider, shareReference: reference, source, language }));
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy('');
    }
  }

  return <>
    <PageIntro title={t('Q&A agent', '问答智能体')} description={t('Ask about any concept or choose a file for course-specific answers.', '可以询问通用概念，也可以选定课件提问。')}>
      <Action href="#materials" icon={UploadCloud}>{t('Upload course files', '上传课件')}</Action>
    </PageIntro>
    <section className="library-grid">
      <Stack gap={4}>
        <Panel className="query-panel">
          <Stack direction="horizontal" align="center" gap={3}><IconTile icon={BookOpen} />
            {panelHeading('h2', t('Ask a question', '提出问题'))}
          </Stack>
          {local ? <form className="query-form" onSubmit={event => { event.preventDefault(); run('ask'); }}>
            {(corpus || files.length > 0) && <SourcePicker items={files} builtIn={!!corpus} value={source} disabled={!!busy}
              onChange={value => { setSource(value); setMatches(null); setAnswer(null); }} />}
            {source === 'cds703' && corpus && <label className="control-label">{t('Lecture filter', '讲次筛选')}
              <select value={lecture} disabled={!!busy} onChange={event => { setLecture(event.target.value); setMatches(null); setAnswer(null); }}>
                <option value="">{t('All nine lectures', '全部 9 讲')}</option>
                {lectureTitles.map((title, index) => <option key={title[0]} value={index + 1}>{t(`Lecture ${index + 1}`, `第 ${index + 1} 讲`)} · {localized(title, language)}</option>)}
              </select>
            </label>}
            <label htmlFor="course-query">{t('Question or keywords', '问题或关键词')}</label>
            <textarea id="course-query" rows={4} maxLength={550} value={prompt} onChange={event => setPrompt(event.target.value)}
              placeholder={t('How do retrieval and reranking work together?', '初次检索与重排如何配合？')} />
            <ModelPicker config={config} provider={provider} onChange={setModel} reference={reference} onReference={setReference} />
            {!modelReady && <p className="muted">{t('Start Ollama or configure a model API to generate an answer.', '启动 Ollama 或配置模型 API 后即可生成回答。')}</p>}
            <Stack direction="horizontal" gap={3} wrap="wrap">
              <Action appearance="primary" icon={Sparkles} type="submit" isDisabled={prompt.trim().length < 2 || !modelReady || !!busy}
                isLoading={busy === 'ask'}>{t('Ask tutor', '发送问题')}</Action>
              <Action icon={Search} isDisabled={prompt.trim().length < 2 || !!busy || (!corpus && !files.length)}
                isLoading={busy === 'search'} onClick={() => run('search')}>{t('Find passages', '只查课件片段')}</Action>
            </Stack>
          </form> : <Stack align="start" gap={3}>
            <p>{t('The Q&A agent uses the model and course index on your computer.', '问答智能体使用你电脑上的模型和课件索引。')}</p>
            <Action appearance="primary" href="http://127.0.0.1:7030/#ask" target="_blank" rel="noreferrer">{t('Open local Q&A', '打开本机问答')}</Action>
          </Stack>}
          {error && <p role="alert" className="library-error">{errorMessage(error, t)}</p>}
          {error?.traceId && <ModelAuditDisclosure id={error.traceId} />}
        </Panel>
        {matches && <Panel className="query-results">
          {panelHeading('h2', t('Retrieved passages', '检索片段'), matches.length ? undefined : t('No matching passage. Try a more specific term.', '暂无匹配片段。可尝试更具体的关键词。'))}
          <ul className="retrieved-list">{matches.map(item => <li key={item.id}>
            <h3><a href={openSource(item)} target="_blank" rel="noreferrer">{sourceLocation(item, language)}</a></h3><p>{item.text}</p>
          </li>)}</ul>
        </Panel>}
        {answer && <Panel className="query-results"><StudyAnswer value={answer} /></Panel>}
      </Stack>
      <AnswerPath answer={answer} busy={busy} />
    </section>
  </>;
}
