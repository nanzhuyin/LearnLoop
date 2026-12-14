import { useEffect, useRef, useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { BookOpen, Database, FileText, MessagesSquare, UploadCloud, X } from 'lucide-react';
import { saveMaterial } from './client.mjs';
import { BUILT_IN_COURSE } from './course.mjs';
import { MATERIAL_ACCEPT, MATERIAL_TYPES } from './material-spec.mjs';
import { courseTitle, lectureTitles, localized } from './study-bank.mjs';
import { errorMessage, useLanguage } from './i18n.jsx';
import { Action, Chip, IconTile, PageIntro, Panel, panelHeading } from './ui.jsx';

const units = { Page: '页', Slide: '张幻灯片', Section: '节' };
const resultsZh = { 'Already indexed': '已存在', 'Import failed': '导入失败', 'Import cancelled': '已取消导入' };

export function sourceLocation(item, language = 'en') {
  if (language === 'zh') return item.materialId ? `第 ${item.page} ${units[item.unit]} · ${item.title}` : `第 ${item.lecture} 讲 · 第 ${item.page} 页`;
  return item.materialId ? `${item.unit} ${item.page} · ${item.title}` : `Lecture ${item.lecture} · page ${item.page}`;
}

export function openSource(item) {
  if (!item.materialId) return `/api/course/pdf/${item.lecture}#page=${item.page}`;
  const path = `/api/materials/${item.materialId}/file`;
  return item.unit === 'Page' ? `${path}#page=${item.page}` : path;
}

export function SourcePicker({ items, value, onChange, builtIn, disabled, label }) {
  const { t, language } = useLanguage();
  const heading = label ?? t('Source material', '学习资料');
  return <label className="control-label">{heading}
    <select aria-label={heading} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
      {builtIn && <option value="cds703">{BUILT_IN_COURSE.code} · {localized(courseTitle, language)}</option>}
      {items.length > 0 && <option value="uploads">{t('All my uploads', '我的全部上传资料')}</option>}
      {items.map(file => <option key={file.id} value={file.id}>{file.name}</option>)}
    </select>
  </label>;
}

function summary(file, t) {
  const unit = MATERIAL_TYPES[file.extension].unit;
  const name = unit.toLowerCase() + (file.unitCount === 1 ? '' : 's');
  const size = file.bytes >= 1024 ** 2 ? `${(file.bytes / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(file.bytes / 1024))} KB`;
  const count = t(`${file.indexedUnits}/${file.unitCount} ${name} indexed`, `已索引 ${file.indexedUnits}/${file.unitCount} ${units[unit]}`);
  return [count, file.ocrUnits ? `${file.ocrUnits} OCR` : '', size].filter(Boolean).join(' · ');
}

export default function Materials({ config, items, onSaved }) {
  const { t, language } = useLanguage();
  const [ocrLanguage, setOcrLanguage] = useState('eng');
  const [scan, setScan] = useState(true);
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState(null);
  const [results, setResults] = useState([]);
  const input = useRef(null);
  const inFlight = useRef(null);
  const local = config?.runtime === 'local';
  useEffect(() => () => { inFlight.current?.abort(); }, []);

  async function importFiles(files) {
    if (!local || inFlight.current || !files.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    inFlight.current = controller;
    setResults([]);
    try {
      for (let index = 0; index < files.length && !signal.aborted; index++) {
        const file = files[index];
        const status = { name: file.name, ordinal: index + 1, totalFiles: files.length };
        setProgress({ ...status, phase: 'open' });
        try {
          const { extractMaterial } = await import('./material-import.mjs');
          const rows = await extractMaterial(file, {
            scan, language: ocrLanguage, signal, onProgress: current => { if (!signal.aborted) setProgress({ ...status, ...current }); },
          });
          setProgress({ ...status, phase: 'save' });
          const result = await saveMaterial(file, rows, signal);
          onSaved(result.material);
          setResults(previous => [...previous, { name: file.name, status: result.existing ? 'Already indexed' : 'Indexed', material: result.material }]);
        } catch (error) {
          if (signal.aborted) break;
          setResults(previous => [...previous, { name: file.name, status: 'Import failed', error }]);
        }
      }
      if (signal.aborted) setResults(previous => [...previous, { status: 'Import cancelled' }]);
    } finally {
      inFlight.current = null;
      setProgress(null);
      if (input.current) input.current.value = '';
    }
  }

  const state = progress?.phase === 'ocr' ? t('Recognizing text', '识别文字')
    : progress?.phase === 'read' ? t('Reading pages or slides', '读取课件')
      : progress?.phase === 'save' ? t('Saving the file and index', '保存课件和索引') : t('Opening the file', '打开课件');
  const indexed = results.filter(result => result.status === 'Indexed').length;
  return <>
    <PageIntro title={t('Course files', '课件资料')} description={t('Use your slides or notes as sources for lessons and Q&A.', '上传幻灯片或笔记，供讲解和问答检索。')}>
      <Action href="#ask" icon={MessagesSquare}>{t('Open Q&A agent', '打开问答智能体')}</Action>
    </PageIntro>
    <section className="material-layout">
      <Panel className="upload-panel">
        <Stack direction="horizontal" align="center" gap={3}><IconTile icon={UploadCloud} />
          {panelHeading('h2', t('Upload course files', '上传课件'), t('PDF, PPTX, DOCX, TXT and Markdown · up to 48 MB each', '支持 PDF、PPTX、DOCX、TXT 和 Markdown，每份最多 48 MB。'))}
        </Stack>
        {local ? <>
          <Stack className={`file-drop${drag ? ' file-drop--active' : ''}`} align="center" gap={2}
            onDragOver={event => { event.preventDefault(); if (!progress) setDrag(true); }}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDrag(false); }}
            onDrop={event => { event.preventDefault(); setDrag(false); importFiles([...event.dataTransfer.files]); }}>
            <UploadCloud size="2rem" aria-hidden="true" />
            <strong>{t('Drop files here', '拖放文件到这里')}</strong>
            <input ref={input} type="file" multiple accept={MATERIAL_ACCEPT} className="file-native-input"
              aria-label={t('Course files', '课件文件')} onChange={event => importFiles(Array.from(event.target.files))} />
            <Action appearance="primary" isDisabled={!!progress} onClick={() => input.current?.click()}>{t('Choose files', '选择文件')}</Action>
          </Stack>
          <Stack direction="horizontal" align="center" wrap="wrap" gap={3} className="ocr-settings">
            <label className="reference-toggle"><input type="checkbox" checked={scan} disabled={!!progress} onChange={event => setScan(event.target.checked)} />
              {t('Recognize text in scanned pages', '识别扫描页中的文字')}</label>
            <label className="control-label">{t('OCR language', 'OCR 识别语言')}
              <select value={ocrLanguage} disabled={!scan || !!progress} onChange={event => setOcrLanguage(event.target.value)}>
                <option value="eng">{t('English', '英文')}</option><option value="eng+chi_sim">{t('English and 简体中文', '英文与简体中文')}</option>
                <option value="eng+chi_tra">{t('English and 繁體中文', '英文与繁體中文')}</option>
              </select>
            </label>
          </Stack>
          {progress && <Stack direction="horizontal" align="center" justify="between" gap={2} className="import-status">
            <Stack role="status"><strong>{progress.name}</strong><p>{progress.ordinal}/{progress.totalFiles} · {state}{progress.total ? ` · ${progress.unit}/${progress.total}` : ''}</p></Stack>
            <Action icon={X} appearance="ghost" onClick={() => inFlight.current?.abort()}>{t('Cancel', '取消')}</Action>
          </Stack>}
          {!!results.length && <ul className="import-results" aria-label={t('Upload results', '上传结果')}>
            {indexed > 0 && <li role="status"><strong>{t(`${indexed} ${indexed === 1 ? 'file' : 'files'} ready for retrieval`, `${indexed} 份文件已建立索引`)}</strong><Chip variant="green">{t('Ready', '可用')}</Chip></li>}
            {results.filter(result => result.status !== 'Indexed').map((result, index) => <li key={index}>
              <Stack><strong>{result.name || t(result.status, resultsZh[result.status])}</strong>
                <span>{result.error ? errorMessage(result.error, t) : result.material ? summary(result.material, t) : ''}</span></Stack>
              {result.name && <Chip variant={result.error ? 'orange' : 'green'}>{t(result.status, resultsZh[result.status])}</Chip>}
            </li>)}
          </ul>}
        </> : <Stack align="start" gap={3}>
          <p>{t('Import files in your local workspace. Sources and their index stay on your computer.', '请在本机工作区导入文件。课件和索引保存在你的电脑上。')}</p>
          <Action appearance="primary" icon={UploadCloud} href="http://127.0.0.1:7030/#materials" target="_blank" rel="noreferrer">{t('Open local upload', '打开本机上传')}</Action>
        </Stack>}
      </Panel>
      <Stack gap={4}>
        <Panel className="uploaded-panel">
          <Stack direction="horizontal" align="center" gap={3}><IconTile icon={Database} color="mint" />
            {panelHeading('h2', t('Indexed files', '已索引的文件'), items.length
              ? t(`${items.length} ${items.length === 1 ? 'file' : 'files'} ready to search`, `${items.length} 份资料可用于检索`)
              : t('Your imported materials will appear here.', '上传并索引后的课件会显示在这里。'))}
          </Stack>
          {!!items.length && <ul className="uploaded-list">{items.map(file => <li key={file.id}>
            <IconTile icon={FileText} small color="blue" />
            <Stack className="file-name"><strong>{file.name}</strong><span>{summary(file, t)}</span></Stack>
            <Action size="sm" href={`#ask/${file.id}`}>{t('Ask about file', '问这份课件')}</Action>
          </li>)}</ul>}
        </Panel>
        <Panel className="lecture-panel">
          <Stack direction="horizontal" gap={3} align="center"><IconTile icon={BookOpen} color="mint" />
            {panelHeading('h2', localized(courseTitle, language), `${BUILT_IN_COURSE.code} · ${t('9 lectures', '9 讲')}`)}
          </Stack>
          <details className="round-feedback"><summary>{t('Browse lectures', '浏览讲次')}</summary>
            <ol className="lecture-list">{lectureTitles.map((title, index) => <li key={title[0]}>
              <a href={`#ask/lecture-${index + 1}`}>{t(`Lecture ${index + 1}`, `第 ${index + 1} 讲`)} · {localized(title, language)}</a>
            </li>)}</ol>
          </details>
        </Panel>
      </Stack>
    </section>
  </>;
}
