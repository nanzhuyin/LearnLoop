import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AppShell } from '@astryxdesign/core/AppShell';
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { Stack } from '@astryxdesign/core/Stack';
import { Theme } from '@astryxdesign/core/theme';
import { ChevronRight, FolderOpen, MessagesSquare, Network, X } from 'lucide-react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import { themes, defaultThemeSlug } from './astryx-themes';
import { getMaterials, getRecords, readConfig, sendAction, startRecord } from './client.mjs';
import { DEFAULT_TOPIC, TOPICS } from './course.mjs';
import { Topics } from './Overview.jsx';
import Lab from './Lab.jsx';
import LearningSession from './LearningSession.jsx';
import ModelSettings, { ModelSettingsLink } from './ModelSettings.jsx';
import Knowledge from './Knowledge.jsx';
import Materials from './Materials.jsx';
import { Evaluation, Progress } from './Project.jsx';
import { Brand } from './ui.jsx';
import { LanguageProvider, errorMessage, useLanguage } from './i18n.jsx';
import './style.css';

const Workflow = lazy(() => import('./Workflow.jsx'));

const nav = [
  { id: 'workflow', title: ['Agent workflow', '智能体流程'], icon: Network },
  { id: 'ask', title: ['Q&A agent', '问答智能体'], icon: MessagesSquare },
  { id: 'materials', title: ['Course files', '课件资料'], icon: FolderOpen },
];

function currentRoute() {
  const [page, id] = window.location.hash.slice(1).split('/');
  if (page === 'ask' || page === 'notes') {
    const lecture = /^lecture-([1-9])$/.exec(id ?? '');
    return { page: 'ask', file: lecture ? undefined : id, lecture: lecture ? Number(lecture[1]) : undefined };
  }
  if (['materials', 'progress', 'evaluation', 'models'].includes(page)) return { page };
  return { page: 'workflow', choose: page === 'topics', topic: page === 'topics' ? TOPICS.find(item => item.id === id) : undefined };
}

function Sidebar({ page, onNavigate }) {
  const { t } = useLanguage();
  return (
    <Stack className="app-rail">
      <SideNav header={<SideNavHeading heading="LearnLoop" headingHref="#workflow" icon={<Brand />} />}>
        <SideNavSection>{nav.map(({ id, icon: Icon, title }) => (
          <SideNavItem key={id} label={t(...title)} isSelected={page === id} href={`#${id}`} onClick={onNavigate}
            icon={<Icon size="1.12rem" strokeWidth={1.75} aria-hidden="true" />} />
        ))}</SideNavSection>
      </SideNav>
    </Stack>
  );
}

function LanguageSwitch() {
  const { language, setLanguage, t } = useLanguage();
  return <Stack direction="horizontal" className="language-switch" role="group" aria-label={t('Interface language', '界面语言')}>
    <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
    <button type="button" lang="zh-Hans" aria-pressed={language === 'zh'} onClick={() => setLanguage('zh')}>简体中文</button>
  </Stack>;
}

function App() {
  const { t } = useLanguage();
  const [route, setRoute] = useState(currentRoute);
  const [config, setConfig] = useState(null);
  const [records, setRecords] = useState([]);
  const [files, setFiles] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(null);
  const [alert, setAlert] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const running = useRef(false);
  const scrollRoot = useRef(null);
  const { page, topic, choose } = route;
  const active = records.find(record => record.id === selectedId) ?? records.find(record => record.learningLoop) ?? null;
  const navPage = page === 'progress' || page === 'evaluation' ? 'workflow' : page;
  const extraHeadings = { progress: ['My progress', '学习进度'], evaluation: ['Evaluation', '项目评估'], models: ['Model settings', '模型设置'] };
  const heading = t(...(extraHeadings[page] ?? nav.find(item => item.id === navPage).title));
  const runtime = config?.runtime;

  useEffect(() => {
    function navigate() {
      setRoute(currentRoute());
      scrollRoot.current?.closest('main')?.scrollTo({ top: 0 });
      window.scrollTo({ top: 0 });
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const nextConfig = await readConfig();
        const rows = await getRecords(nextConfig.runtime);
        const imported = nextConfig.runtime === 'local' ? await getMaterials() : [];
        if (mounted) {
          setConfig(nextConfig);
          setRecords(rows);
          setFiles(imported);
        }
      } catch (error) {
        if (mounted) setAlert(error);
      }
    }
    init();
    return () => { mounted = false; };
  }, []);

  async function mutate(name, operation) {
    if (running.current || !runtime) return false;
    running.current = true;
    setAlert('');
    setBusy(name);
    try {
      const result = await operation();
      setRecords(rows => rows.some(row => row.id === result.id)
        ? rows.map(row => row.id === result.id ? result : row)
        : [result, ...rows]);
      return result;
    } catch (error) {
      setAlert(error);
      return false;
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  async function launch(mode, courseId = DEFAULT_TOPIC, goal = null) {
    const result = await mutate('start', () => startRecord(runtime, mode, courseId, goal));
    if (result) {
      setSelectedId(result.id);
      window.location.hash = 'lab';
    }
  }

  function select(id) {
    setSelectedId(id);
    window.location.hash = 'lab';
  }

  const act = (record, action, payload) => mutate(action, () => sendAction(runtime, record, action, payload));
  function recordFile(file) {
    setFiles(items => items.some(item => item.id === file.id) ? items : [file, ...items]);
  }
  const screens = {
    workflow: <Workflow record={active} busy={busy} topic={topic} choosing={choose} runtime={runtime}>
      {choose || !active
        ? <Topics key={topic?.id} topic={topic} records={records} ready={!!config} busy={busy} start={launch} />
        : active.learningLoop
          ? <LearningSession key={active.id} record={active} config={config} act={act} busy={busy} files={files} />
          : <Lab key={active.id} record={active} config={config} act={act} busy={busy} files={files} />}
    </Workflow>,
    progress: <Progress records={records} select={select} />,
    models: <ModelSettings config={config} onChange={api => setConfig(current => ({ ...current, api }))} />,
    ask: <Knowledge key={route.file || route.lecture || 'default'} config={config} files={files} initialSource={route.file} initialLecture={route.lecture} />,
    materials: <Materials config={config} items={files} onSaved={recordFile} />,
    evaluation: <Evaluation records={records} busy={busy} act={act} start={launch} ready={!!config} />,
  };

  return (
    <AppShell variant="section" height="auto" sideNav={<Sidebar page={navPage} onNavigate={() => setMobileOpen(false)} />}
      mobileNav={{ breakpoint: 'md', isOpen: mobileOpen, onOpenChange: setMobileOpen }}>
      <header className="topbar">
        <Stack direction="horizontal" className="breadcrumbs">
          <span>LearnLoop</span><ChevronRight size="0.88rem" aria-hidden="true" /><strong>{heading}</strong>
        </Stack>
        <Stack direction="horizontal" className="top-actions" align="center">
          <Stack as="span" direction="horizontal" className={`runtime ${config?.model || config?.api ? 'runtime--online' : ''}`}>
            {config?.model ? t('Local AI ready', '本地模型就绪') : config?.api ? t('Model API ready', '模型 API 就绪')
              : runtime === 'browser' ? t('Web workspace', '在线工作区') : runtime ? t('Local workspace', '本机工作区') : t('Loading', '正在加载')}
          </Stack>
          <ModelSettingsLink selected={page === 'models'} />
          <LanguageSwitch />
        </Stack>
      </header>
      <section className={`workspace page--${page}`} ref={scrollRoot} aria-label={heading}>
        <Suspense fallback={<p role="status">{t('Loading workflow…', '正在加载流程…')}</p>}>{screens[page]}</Suspense>
      </section>
      {alert && (
        <Stack direction="horizontal" className="error-toast" align="center" role="alert">
          <p>{errorMessage(alert, t)}</p>
          <button type="button" className="icon-button" aria-label={t('Dismiss message', '关闭消息')} onClick={() => setAlert('')}><X size="1.05rem" /></button>
        </Stack>
      )}
    </AppShell>
  );
}

createRoot(document.getElementById('root')).render(
  <Theme theme={themes[defaultThemeSlug]} mode="light"><LanguageProvider><App /></LanguageProvider></Theme>,
);
