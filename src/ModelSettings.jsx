import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Cpu, Plug, Settings2 } from 'lucide-react';
import { updateModelConnection } from './client.mjs';
import { errorMessage, useLanguage } from './i18n.jsx';
import { Action, Chip, IconTile, PageIntro, Panel, panelHeading } from './ui.jsx';

export function ModelSettingsLink({ selected }) {
  const { t } = useLanguage();
  const label = t('Model settings', '模型设置');
  return <a href="#models" className="model-settings-link" aria-label={label} aria-current={selected ? 'page' : undefined}>
    <Settings2 size="1rem" aria-hidden="true" /><span>{label}</span>
  </a>;
}

function ConnectionForm({ config, onChange }) {
  const { t } = useLanguage();
  const [base, setBase] = useState(config.api?.base ?? '');
  const [model, setModel] = useState(config.api?.model ?? '');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const api = config.api;
  const keepKey = api?.hasKey && base.trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '') === api.base;

  async function change(action) {
    if (busy) return;
    setBusy(action);
    setError(null);
    setMessage('');
    try {
      const saved = await updateModelConnection(action === 'save' ? { action, base, model, key } : { action });
      setBase(saved?.base ?? '');
      setModel(saved?.model ?? '');
      setKey('');
      onChange(saved);
      setMessage(action);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy('');
    }
  }

  return <Panel className="model-connection">
    <Stack direction="horizontal" align="start" justify="between" gap={3} wrap="wrap">
      <Stack direction="horizontal" gap={3} align="center"><IconTile icon={Plug} />
        {panelHeading('h2', t('OpenAI-compatible model API', 'OpenAI 兼容模型 API'))}
      </Stack>
      {api && <Chip variant="green">{api.source === 'environment'
        ? t('Configured by .env', '通过 .env 配置') : t('Connected', '已连接')}</Chip>}
    </Stack>
    <form className="query-form" onSubmit={event => { event.preventDefault(); change('save'); }}>
      <label htmlFor="model-base">{t('API base URL', 'API 地址')}</label>
      <input id="model-base" type="url" required maxLength={1000} spellCheck={false} autoCapitalize="off" autoComplete="off"
        value={base} disabled={!!busy} onChange={event => setBase(event.target.value)} placeholder="https://api.openai.com/v1" />
      <label htmlFor="model-id">{t('Model ID', '模型名')}</label>
      <input id="model-id" required maxLength={250} spellCheck={false} autoCapitalize="off" autoComplete="off"
        value={model} disabled={!!busy} onChange={event => setModel(event.target.value)}
        placeholder={t('Exact ID from your provider', '填写服务商提供的模型 ID')} />
      <label htmlFor="model-key">{t('API key', 'API 密钥')}</label>
      <input id="model-key" type="password" maxLength={2000} autoComplete="new-password" aria-describedby="model-key-help"
        value={key} disabled={!!busy} onChange={event => setKey(event.target.value)}
        placeholder={keepKey ? t('Use the saved key', '使用已保存的密钥') : t('Paste the key from your provider', '粘贴服务商提供的密钥')} />
      <p className="muted" id="model-key-help">{keepKey
        ? t('Leave this field empty to keep the key for this endpoint.', '保持空白即可继续使用此地址已保存的密钥。')
        : t('Local API services may allow an empty key.', '本机 API 服务可按其配置留空。')}</p>
      <Stack direction="horizontal" gap={2} wrap="wrap">
        <Action appearance="primary" type="submit" isLoading={busy === 'save'} isDisabled={!!busy || !base.trim() || !model.trim()}>
          {t('Test and save', '测试并保存')}
        </Action>
        {api?.source === 'settings' && <Action appearance="ghost" isDisabled={!!busy} isLoading={busy === 'remove'}
          onClick={() => change('remove')}>{t('Remove connection', '移除连接')}</Action>}
      </Stack>
      {error && <p role="alert" className="library-error">{errorMessage(error, t)}</p>}
      {message && <p role="status" className="connection-status">{message === 'save'
        ? t('Connection tested and saved. Select this model in Q&A or a lesson.', '连接测试通过并已保存。现在可以在问答或讲解里选择该模型。')
        : t('Saved connection removed.', '已移除保存的连接。')}</p>}
    </form>
  </Panel>;
}

export default function ModelSettings({ config, onChange }) {
  const { t } = useLanguage();
  const local = config?.runtime === 'local';
  return <>
    <PageIntro title={t('Model settings', '模型设置')}
      description={t('Choose a local model or connect a compatible API for Q&A and lessons.', '问答和讲解可以使用本地模型，也可以接入兼容 API。')}>
      {local && <Action href="#ask">{t('Go to Q&A', '前往问答')}</Action>}
    </PageIntro>
    {!config ? <p role="status">{t('Loading model settings…', '正在加载模型设置…')}</p>
      : local ? <section className="model-settings-layout">
        <ConnectionForm config={config} onChange={onChange} />
        <Panel className="model-connection">
          <Stack direction="horizontal" gap={3} align="center"><IconTile icon={Cpu} color="mint" />
            {panelHeading('h2', t('Local Ollama', '本地 Ollama'),
              config.model ?? t('Start Ollama to use a local model.', '启动 Ollama 后可使用本地模型。'))}
          </Stack>
          <p>{t('A connection test sends a short test question. To share matching course passages with the API, use the source-sharing option when you ask.',
            '连接测试会发送一条简短的测试提问。问答时可自行选择是否将匹配的课件片段提供给 API。')}</p>
        </Panel>
      </section> : <Panel className="model-connection">
        {panelHeading('h2', t('Configure your model in the local workspace', '在本机工作区接入模型'),
          t('The local workspace stores your API key and runs the connection test.', '本机工作区负责保存 API 密钥并测试连接。'))}
        <Action appearance="primary" icon={Settings2} href="http://127.0.0.1:7030/#models" target="_blank" rel="noreferrer">
          {t('Open local model settings', '打开本机模型设置')}
        </Action>
      </Panel>}
  </>;
}
