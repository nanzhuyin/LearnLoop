import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const indexFile = process.env.LEARNLOOP_INDEX || fileURLToPath(new URL('../private/course-index.json', import.meta.url));

const stop = new Set('a an the of and or are is be was it i me you to from how what does do in on for with by about lecture slide please explain tell describe difference between versus model uses format example section today pdf formula equation'.split(' '));
const cn = [
  ['生成式', 'generative generation'], ['词向量', 'word2vec embeddings vector'], ['词嵌入', 'word2vec embeddings vector'],
  ['语言模型', 'language modelling language modeling'], ['下一个', 'predict next token prediction'], ['困惑度', 'perplexity probability'],
  ['循环神经网络', 'recurrent neural network rnn'], ['长短期记忆', 'lstm long short term memory'],
  ['注意力', 'attention'], ['自注意力', 'self attention query key value'], ['位置编码', 'positional encoding position'],
  ['序列到序列', 'sequence seq2seq encoder decoder'], ['图像生成', 'image generation diffusion'], ['扩散', 'diffusion noise denoise'],
  ['预训练', 'pre training pretraining'], ['微调', 'fine tuning finetuning'], ['指令微调', 'instruction tuning'], ['低秩', 'lora low rank'],
  ['量化', 'quantization qlora bits'], ['检索增强', 'rag retrieval augmented generation'], ['分块', 'chunk chunking'], ['切块', 'chunk chunking'],
  ['检索', 'retrieval retrieve'], ['向量搜索', 'vector search semantic'], ['相似度', 'similarity cosine'],
  ['混合检索', 'hybrid search keyword vector'], ['倒排', 'bm25 inverted index'], ['重排', 'rerank reranking rank'],
  ['幻觉', 'hallucination groundedness'], ['基准', 'benchmark evaluation'], ['评估', 'evaluation evaluate'],
  ['智能体', 'agent agentic'], ['规划', 'planning plan'], ['工具调用', 'tool use tool calling'], ['反思', 'reflect reflection'],
  ['精确率', 'precision'], ['召回率', 'recall'],
];

function tokenise(text) {
  return (text.normalize('NFKC').toLowerCase().match(/[a-z][a-z0-9]*/g) || [])
    .filter(word => word.length > 1 && !stop.has(word));
}

function queryTerms(prompt) {
  const words = tokenise(prompt);
  for (const [term, english] of cn) if (prompt.includes(term)) words.push(...tokenise(english));
  return [...new Set(words)];
}

function buildIndex(raw, tokenize = tokenise) {
  const counts = new Map();
  const entries = raw.passages.map(passage => {
    const tokens = tokenize(passage.text);
    const tf = new Map();
    for (const token of tokens) tf.set(token, (tf.get(token) || 0) + 1);
    for (const token of tf.keys()) counts.set(token, (counts.get(token) || 0) + 1);
    return { passage, length: tokens.length, tf };
  });
  const average = entries.reduce((total, row) => total + row.length, 0) / entries.length;
  return { raw, entries, counts, average };
}

function bm25(index, entry, words) {
  let score = 0;
  let matched = 0;
  for (const word of words) {
    const frequency = entry.tf.get(word);
    if (!frequency) continue;
    const df = index.counts.get(word);
    const idf = Math.log(1 + (index.entries.length - df + 0.5) / (df + 0.5));
    score += idf * (frequency * 2.2 / (frequency + 1.2 * (0.25 + 0.75 * entry.length / index.average)));
    matched++;
  }
  return { score, matched };
}

let cached;
async function courseIndex() {
  // A compiled snapshot is immutable for a running server.
  cached ??= readFile(indexFile, 'utf8').then(JSON.parse).then(buildIndex).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  return cached;
}

export async function corpusInfo() {
  const index = await courseIndex();
  if (!index) return null;
  const { lectures, page_count, ocr_pages, indexed_pages, passages } = index.raw;
  return {
    lectures: lectures.map(({ number, title, pages }) => ({ number, title, pages })),
    pages: page_count,
    indexedPages: indexed_pages,
    ocrPages: ocr_pages,
    passages: passages.length,
  };
}

export async function lectureFile(number) {
  const index = await courseIndex();
  return index?.raw.lectures.find(lecture => lecture.number === number);
}

export async function retrieveLesson(guide, uploaded, notes = '') {
  if (uploaded) {
    return retrieveMaterials(guide.search, uploaded, { limit: 2, expansion: notes })
      .filter(passage => passage.matched >= 2);
  }

  const index = await courseIndex();
  if (!index) return [];
  return guide.pages.flatMap(reference => {
    const passage = index.raw.passages.find(item => item.id === reference.id);
    if (!passage) return [];
    const start = passage.text.indexOf(reference.from);
    const last = reference.to ? passage.text.indexOf(reference.to, start) : start;
    const text = start >= 0 && last >= start
      ? passage.text.slice(start, last + (reference.to ?? reference.from).length)
      : passage.text;
    const title = index.raw.lectures.find(item => item.number === passage.lecture)?.title;
    return [{ ...passage, title, text }];
  });
}

export async function retrieveCourse(prompt, { lecture, preferred = [], limit = 4 } = {}) {
  const index = await courseIndex();
  if (!index) return [];
  const words = queryTerms(prompt);
  if (!words.length) return [];
  const lectureMatch = String(prompt).match(/(?:lecture|lec)\s*([1-9])\b|第\s*([1-9])\s*[讲課课章]/i);
  const wanted = lecture || (lectureMatch && Number(lectureMatch[1] || lectureMatch[2]));
  const english = tokenise(prompt);
  const phrases = [...new Set([
    ...english.slice(0, -1).map((word, i) => `${word} ${english[i + 1]}`),
    ...(prompt.match(/\b(?:word2vec|self attention|positional encoding|fine tuning|vector database|hybrid search|language modelling|tool use)\b/gi) ?? []),
  ])];
  const { entries, raw } = index;
  const rows = entries.flatMap(entry => {
    const { passage } = entry;
    if (wanted && passage.lecture !== wanted) return [];
    let { score, matched } = bm25(index, entry, words);
    if (!matched) return [];
    const excerpt = passage.text.toLowerCase();
    for (const phrase of phrases) if (excerpt.includes(phrase.toLowerCase())) score += 1.1;
    if (matched >= 2) score *= 1 + Math.min(matched, 5) * 0.05;
    if (preferred.includes(passage.lecture)) score *= 1.15;
    if (/^(agenda today|today.s lesson plan|announcement|fundamentals? of generative ai)/i.test(passage.text)) score *= 0.43;
    const likely = matched > 1 || (words.length <= 3 && score >= 1.8);
    return likely ? [{ ...passage, score, matched }] : [];
  });
  const seen = new Set();
  const result = [];
  for (const row of rows.sort((a, b) => b.score - a.score || a.lecture - b.lecture || a.page - b.page)) {
    const page = `${row.lecture}:${row.page}`;
    if (seen.has(page)) continue;
    seen.add(page);
    result.push({
      ...row,
      score: Number(row.score.toFixed(2)),
      title: raw.lectures.find(item => item.number === row.lecture)?.title,
    });
    if (result.length === limit) break;
  }
  return result;
}

const wordSegmenter = new Intl.Segmenter('zh', { granularity: 'word' });
const materialStop = new Set('this these that about what which where could can should would my notes material based according slides document file does explain summarise summarize 我要 请问 根据 如何 什么 哪些 课件 文件 内容 解释 总结 这份 本文'.split(' '));

function materialTokens(text) {
  const normalized = text.normalize('NFKC').toLowerCase();
  const words = [...wordSegmenter.segment(normalized)]
    .filter(part => part.isWordLike && part.segment.length > 1 && !stop.has(part.segment) && !materialStop.has(part.segment))
    .map(part => part.segment);
  // Index Han bigrams as well so rare terms survive different segmentations.
  for (const block of normalized.match(/\p{Script=Han}+/gu) || []) {
    for (let i = 0; i < block.length - 1; i++) {
      const term = block.slice(i, i + 2);
      if (!materialStop.has(term)) words.push(term);
    }
  }
  return words;
}

function materialOverview(collection, limit) {
  const distinct = new Map();
  for (const item of collection.passages) {
    const key = `${item.materialId}:${item.page}`;
    if (!distinct.has(key)) distinct.set(key, item);
  }
  const pages = [...distinct.values()];
  if (pages.length <= limit) return pages;
  return Array.from({ length: limit }, (_, i) => pages[Math.round(i * (pages.length - 1) / (limit - 1))]);
}

export function retrieveMaterials(prompt, collection, { limit = 5, expansion = '', allowOverview = false } = {}) {
  const terms = [...new Set(materialTokens(prompt + ' ' + expansion))];
  const overview = /^(summari[sz]e|give (?:me )?an overview|outline|总结|概述|归纳).*(?:slides?|document|lecture|file|课件|文件|本讲)/i.test(prompt.trim());
  if (overview && allowOverview) return materialOverview(collection, limit);
  if (!terms.length) return [];
  const index = buildIndex(collection, materialTokens);
  const matches = index.entries.flatMap(entry => {
    const { score, matched } = bm25(index, entry, terms);
    if (!matched) return [];
    const relevance = score * (1 + Math.min(matched, 6) * 0.075);
    return [{ ...entry.passage, matched, score: Number(relevance.toFixed(2)) }];
  }).sort((a, b) => b.score - a.score);
  const pages = new Set();
  const ranked = [];
  for (const match of matches) {
    const key = `${match.materialId}:${match.page}`;
    if (pages.has(key)) continue;
    pages.add(key);
    ranked.push(match);
    if (ranked.length >= limit) break;
  }
  // If a single page has multiple relevant sections and space is left, let the tutor see them.
  if (ranked.length < limit) {
    const ids = new Set(ranked.map(item => item.id));
    ranked.push(...matches.filter(item => !ids.has(item.id)).slice(0, limit - ranked.length));
  }
  return ranked;
}
