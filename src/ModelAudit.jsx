import { useEffect, useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { getModelAudit, getRecentModelAudits } from './client.mjs';
import { errorMessage, useLanguage } from './i18n.jsx';
import { openSource, sourceLocation } from './Materials.jsx';
import { Chip, Panel, panelHeading } from './ui.jsx';

const decisions = {
  'accepted-grounded': ['Accepted with checked quotes', '引用核对通过，已采用'],
  'accepted-knowledge': ['Accepted as model knowledge', '已采用模型知识回答'],
  'unsupported': ['Course evidence check failed', '课件证据核对未通过'],
  'insufficient': ['Model reported insufficient evidence', '模型判断课件依据不足'],
  'incomplete-knowledge': ['Knowledge answer was incomplete', '模型知识回答未达到要求'],
  'invalid-fields': ['Required fields failed validation', '必填字段校验未通过'],
  'invalid-json': ['Output failed JSON parsing', '返回内容无法解析为 JSON'],
  'empty-output': ['Model returned empty content', '模型返回内容为空'],
  'language-mismatch': ['Chinese text check failed', '中文文本检查未通过'],
  'query-ready': ['Search keywords accepted', '已采用扩展关键词'],
  'query-missing': ['No search keywords extracted', '未提取到扩展关键词'],
  'api-format-retry': ['API rejected the first request. Retried with provider defaults.', '接口拒绝首个请求，已按服务商默认格式重试。'],
  'http-error': ['Model returned an HTTP error', '模型接口返回 HTTP 错误'],
  'invalid-envelope': ['API response body could not be parsed', '接口响应体无法解析'],
  'timeout': ['Request timed out', '请求超时'],
  'connection-error': ['Connection failed', '连接失败'],
};

const quoteResults = {
  accepted: ['Matched source text', '匹配课件原文'],
  'unknown-source': ['Source ID outside this request', '该片段编号超出本次引用范围'],
  'quote-length': ['Quote length outside the allowed range', '引文长度未通过检查'],
  'quote-mismatch': ['Quote differs from the retrieved passage', '引文与检索片段不匹配'],
  'duplicate-quote': ['Duplicate quote', '重复引文'],
};

const phases = { grounded: ['Course evidence', '课件证据'], knowledge: ['Model knowledge', '模型知识'], expansion: ['Query expansion', '查询扩展'] };
const outcomes = {
  'verified-guide': ['Matched a verified course guide', '命中已核对的课程参考答案'],
  verified: ['Accepted course evidence', '采用已核对的课件证据'],
  'no-matches': ['No matching passages', '未找到匹配片段'],
  'not-supported': ['Retrieved evidence failed the answer check', '检索片段未能通过答案校验'],
  'verifier-unavailable': ['Local verification unavailable for this request', '本次请求缺少可用的本机核对模型'],
  'context-limit': ['Local prompt budget reached', '课件片段超出本机提示词预算'],
};
const statusLabels = { supported: ['Course answer', '课件回答'], general: ['Model answer', '模型回答'], error: ['Failed', '运行失败'] };
const fields = { status: ['Status value', '状态取值'], answer: ['Direct answer', '直接答案'], reasons: ['At least two reasons', '至少两条理由'], nextStep: ['Next step', '下一步'] };

function CheckDetails({ validation }) {
  const { t } = useLanguage();
  if (!validation) return null;
  const { decision, declaredStatus, fields: checks, citations, examined } = validation;
  return <Stack className="audit-checks" gap={2}>
    <h4>{t('Output validation', '输出校验')}</h4>
    <p>{t(...decisions[decision])}{declaredStatus && <> · <code>{declaredStatus}</code></>}</p>
    {checks && <ul className="audit-field-list">{Object.entries(checks).map(([field, valid]) => <li key={field}>
      <strong>{t(...fields[field])}</strong><Chip variant={valid ? 'green' : 'orange'}>{valid ? t('Passed', '通过') : t('Failed', '未通过')}</Chip>
    </li>)}</ul>}
    {citations && <Stack gap={2}>
      <h4>{t('Quote checks', '引文校验')}</h4>
      {citations.length ? <ul className="source-evidence">{citations.map((item, index) => <li key={index}>
        <strong>{item.id || '—'} · {t(...quoteResults[item.result])}</strong>
        {item.quote && <blockquote>{item.quote}</blockquote>}
      </li>)}</ul> : <p>{t('The reply supplied no usable quotes.', '回答没有提供可核对的引文。')}</p>}
      {examined > citations.length && <p>{t(`Checked ${examined} quotes.`, `共检查 ${examined} 条引文。`)}</p>}
    </Stack>}
  </Stack>;
}

function RequestDetails({ call, last }) {
  const { t } = useLanguage();
  const { engine, body, validation, phase, httpStatus, output, outputTruncated, inputTokens, outputTokens, context } = call;
  const transport = engine === 'api' ? t('External API', '外部 API') : t('Local Ollama', '本地 Ollama');
  const format = body.response_format?.type ?? (body.format ? t('JSON schema', 'JSON 结构约束') : t('Provider default', '服务商默认格式'));
  return <details className="model-audit-request" open={last || undefined}>
    <summary>
      <strong>{transport} · {body.model}</strong>
      <small>{t(...phases[phase])}{httpStatus ? ` · HTTP ${httpStatus}` : ''}</small>
    </summary>
    <Stack className="audit-request-content" gap={3}>
      <CheckDetails validation={validation} />
      {(inputTokens !== undefined || outputTokens !== undefined || body.options?.num_ctx) && <ul className="audit-token-list">
        {inputTokens !== undefined && <li>{t('Input tokens', '输入 token')} · {inputTokens}</li>}
        {outputTokens !== undefined && <li>{t('Output tokens', '输出 token')} · {outputTokens}</li>}
        {body.options?.num_ctx && <li>{t('Local context window', '本机上下文窗口')} · {body.options.num_ctx}</li>}
        {context && <li>{t('Prompt budget', '提示词预算')} · {context.inputBytes}/{context.limitBytes} {t('bytes', '字节')}</li>}
        {context?.adjustedPassages > 0 && <li>{t('Trimmed or omitted', '截短或省略')} · {t(`${context.adjustedPassages} passages`, `${context.adjustedPassages} 个片段`)}</li>}
      </ul>}
      <Stack gap={2}>
        <h4>{t('Actual request messages', '实际请求提示词')}</h4>
        <p className="muted">{t('Response format', '请求输出格式')} · <code>{format}</code></p>
        {body.messages.map((message, index) => <Stack className="audit-message" key={index}>
          <strong>{message.role}</strong>
          <pre>{message.content}</pre>
        </Stack>)}
      </Stack>
      {output && <details className="round-feedback">
        <summary>{t('Raw model output', '模型原始返回')}{outputTruncated && t(' · excerpt', ' · 节选')}</summary>
        <pre className="audit-output">{output}</pre>
      </details>}
    </Stack>
  </details>;
}

function RetrievedPassages({ run }) {
  const { t, language } = useLanguage();
  const { candidates, expandedQuery, outcome, lecture, collection } = run.retrieval;
  const cited = new Set(run.result.citations?.map(item => item.id));
  return <details className="model-audit-retrieval">
    <summary>{t('Retrieved passages', '检索片段')} · {candidates.length}</summary>
    <Stack gap={2} className="audit-request-content">
      <p>{collection}{lecture ? t(` · Lecture ${lecture}`, ` · 第 ${lecture} 讲`) : ''}{outcome && <> · {t(...outcomes[outcome])}</>}</p>
      {expandedQuery && <p>{t('Expanded query', '扩展检索词')} · {expandedQuery}</p>}
      {candidates.map(item => {
        const requests = run.requests.filter(call => call.phase === 'grounded' && call.passageIds.includes(item.id));
        const api = requests.some(call => call.engine === 'api');
        const local = requests.some(call => call.engine === 'local');
        const source = item.materialId || item.lecture;
        return <Stack key={item.id} className="audit-message">
          <Stack direction="horizontal" gap={2} align="center" wrap="wrap" className="audit-passage-meta">
            <code>{item.alias || item.id}</code>
            {source ? <a href={openSource(item)} target="_blank" rel="noreferrer">{sourceLocation(item, language)}</a> : <span>{item.title}</span>}
            {api && <Chip variant="purple">{t('API context', 'API 请求片段')}</Chip>}
            {local && <Chip variant="blue">{t('Local context', '本机请求片段')}</Chip>}
            {cited.has(item.id) && <Chip variant="green">{t('Cited', '已引用')}</Chip>}
            {Number.isFinite(item.score) && <small>{t('Retrieval score', '检索得分')} · {item.score}</small>}
          </Stack>
          <pre>{item.text}</pre>
        </Stack>;
      })}
    </Stack>
  </details>;
}

function useAuditData(load, value) {
  const [response, setResponse] = useState(null);
  useEffect(() => {
    let active = true;
    load(value).then(data => { if (active) setResponse({ value, data }); },
      error => { if (active) setResponse({ value, error }); });
    return () => { active = false; };
  }, [load, value]);
  return response?.value === value ? response : null;
}

function ModelAuditRun({ id }) {
  const { t } = useLanguage();
  const reply = useAuditData(getModelAudit, id);
  if (!reply) return <p role="status">{t('Loading model trace…', '正在加载模型轨迹…')}</p>;
  if (reply.error) return <p role="alert">{errorMessage(reply.error, t)}</p>;
  const run = reply.data;
  return <Stack className="model-audit-run" gap={3}>
    <Stack direction="horizontal" align="center" gap={2} wrap="wrap">
      <Chip variant={run.result.status === 'error' ? 'orange' : 'green'}>{t(...statusLabels[run.result.status])}</Chip>
      {run.result.model && <strong>{run.result.model}</strong>}
    </Stack>
    <p className="audit-question">{run.prompt}</p>
    {run.result.message && <p className="library-error">{errorMessage(run.result.message, t)}</p>}
    <RetrievedPassages run={run} />
    <h4>{t('Model requests', '模型调用')} · {run.requests.length}</h4>
    {run.requests.map((call, index) => <RequestDetails key={index} call={call} last={index === run.requests.length - 1} />)}
  </Stack>;
}

export function ModelAuditDisclosure({ id }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return <details className="model-audit-disclosure" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t('View model execution trace', '查看模型执行轨迹')}</summary>
    {open && <ModelAuditRun id={id} />}
  </details>;
}

export function ModelAuditHistory({ agent, traceId }) {
  const { t, language } = useLanguage();
  const [selection, setSelection] = useState(null);
  const reply = useAuditData(getRecentModelAudits, agent);
  const rows = reply?.data ?? [];
  const selected = selection ?? traceId ?? rows[0]?.id;
  const formatTime = new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en', { dateStyle: 'short', timeStyle: 'short' });
  return <Panel className="model-audit-history">
    {panelHeading('h2', t('Model execution trace', '模型执行轨迹'))}
    {!reply && !selected && <p role="status">{t('Loading recent requests…', '正在加载最近请求…')}</p>}
    {reply?.error && <p role="alert">{errorMessage(reply.error, t)}</p>}
    {reply?.data && !selected && <p className="muted">{t('New lesson and Q&A requests appear here.', '新的讲解和问答运行会显示在这里。')}</p>}
    {!!rows.length && <label className="control-label">{t('Recent runs', '最近运行')}
      <select value={selected} onChange={event => setSelection(event.target.value)}>
        {traceId && !rows.some(row => row.id === traceId) && <option value={traceId}>{t('Selected workflow event', '当前选中的执行事件')}</option>}
        {rows.map(row => <option key={row.id} value={row.id}>
          {row.sessionId ? t('Learning session', '学习会话') : t('Standalone Q&A', '独立问答')} · {formatTime.format(new Date(row.at))} · {row.prompt.slice(0, 90)}
        </option>)}
      </select>
    </label>}
    {selected && <ModelAuditRun key={selected} id={selected} />}
  </Panel>;
}
