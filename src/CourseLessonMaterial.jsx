import { useEffect, useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { BookOpen } from 'lucide-react';
import { readLessonMaterial } from './client.mjs';
import { courseLesson } from './course-lessons.mjs';
import { openSource, sourceLocation } from './Materials.jsx';
import { localized } from './study-bank.mjs';
import { Action, IconTile } from './ui.jsx';
import { errorMessage, useLanguage } from './i18n.jsx';

function Passage({ reference, excerpt }) {
  const { t, language } = useLanguage();
  const source = excerpt ?? reference;
  const title = localized(reference?.title, language);
  const location = sourceLocation(source, language);
  const preview = excerpt?.preview ? `/api/course/page/${excerpt.id}` : null;
  return <Stack as="article" className="lesson-passage" gap={2} padding={3}>
    <Stack direction="horizontal" align="start" justify="between" wrap="wrap" gap={2}>
      <Stack gap={0.5}>
        {title ? <><small>{location}</small><h4>{title}</h4></> : <h4>{location}</h4>}
      </Stack>
      {(excerpt?.original || excerpt?.materialId) && <Action size="sm" href={openSource(excerpt)} target="_blank" rel="noreferrer">
        {excerpt.materialId && excerpt.unit !== 'Page' ? t('Open original file', '打开原文件') : t('Open source PDF page', '打开 PDF 原页')}
      </Action>}
    </Stack>
    {excerpt && <blockquote className="lesson-quote">
      <small>{excerpt.method === 'ocr' ? t('Slide text · OCR', '课件原文（OCR）') : t('Source excerpt', '课件原文')}</small>
      <p lang={reference ? 'en' : undefined}>{excerpt.text}</p>
    </blockquote>}
    {preview && <details className="round-feedback">
      <summary>{t('View original slide here', '展开课件原页')}</summary>
      <img className="lesson-slide" src={preview} alt={`${location} · ${title}`} loading="lazy" decoding="async" />
    </details>}
    {reference && <p className="lesson-explanation">{localized(reference.explanation, language)}</p>}
  </Stack>;
}

export default function CourseLessonMaterial({ topic, skill, source, notes, local }) {
  const { t, language } = useLanguage();
  const [result, setResult] = useState(null);
  const guide = courseLesson(topic, skill);
  const builtIn = source === 'cds703';
  useEffect(() => {
    if (!local || !guide) return;
    const controller = new AbortController();
    readLessonMaterial({ topic, skill, source, notes }, controller.signal).then(
      matches => { if (!controller.signal.aborted) setResult({ matches }); },
      error => { if (!controller.signal.aborted) setResult({ error }); },
    );
    return () => controller.abort();
  }, [local, guide, topic, skill, source, notes]);

  if (!guide) return null;
  const matches = result?.matches ?? [];
  return <Stack as="section" className="lesson-material" gap={3}>
    <Stack direction="horizontal" align="center" gap={2}>
      <IconTile icon={BookOpen} color="mint" small />
      <h3>{builtIn ? t('Read the CDS703 slides', 'CDS703 课件精读') : t('From your course files', '课件中的相关内容')}</h3>
    </Stack>
    {!local && <Stack direction="horizontal" align="center" wrap="wrap" gap={2}>
      <small>{t('Original slide excerpts and pages are available in your local workspace.', '可在本机工作区查看课件原文和原页。')}</small>
      <Action size="sm" href="http://127.0.0.1:7030/#lab" target="_blank" rel="noreferrer">{t('Open local workspace', '打开本机工作区')}</Action>
    </Stack>}
    {local && !result && <small role="status">{t('Loading course excerpts…', '正在读取课件片段…')}</small>}
    {result?.error && <small role="status">{errorMessage(result.error, t)}</small>}
    {local && result?.matches && !matches.length && <small role="status">{builtIn
      ? t('The CDS703 slide index is unavailable in this installation.', '此安装缺少当前课件的 CDS703 索引。')
      : t('No excerpt matched this skill in the selected files. In Q&A, you can search by a section title or a keyword from the file.',
        '所选课件里暂未找到匹配此技能的片段。可以在问答智能体中按课件标题或关键词检索。')}</small>}
    {builtIn ? <>
      {guide.pages.map(reference => <Passage key={reference.id} reference={reference} excerpt={matches.find(row => row.id === reference.id)} />)}
      <Stack className="decision-result">
        <h4>{t('Apply the slide example', '课件知识的应用示例')}</h4>
        <p>{localized(guide.example, language)}</p>
      </Stack>
    </> : matches.map(excerpt => <Passage key={excerpt.id} excerpt={excerpt} />)}
  </Stack>;
}
