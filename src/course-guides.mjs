// Reference answers verified against the indicated physical PDF pages.
const guides = [
  {
    lecture: 1, page: 23, title: 'Discriminative and generative AI',
    match: /discriminative.*generative|generative.*discriminative|判别.*生成|生成.*判别/i,
    en: ['A discriminative model predicts a label or decision. A generative model produces a new example or response.',
      'The slide’s discriminative task is to identify whether an image shows a nest or an egg.',
      'Its generative task is to draw a nest containing three eggs. The requested output is a new image.'],
    zh: ['判别式模型预测标签或作出判断。生成式模型产生新的样本或回答。',
      '课件的判别例子是判断图片画的是鸟巢还是蛋。',
      '生成例子是画一个装有三个蛋的鸟巢。需要输出的是一张新图片。'],
  },
  {
    lecture: 2, page: 18, title: 'Language modelling',
    match: /language model.*predict.*(?:sequence|next word)|language model.*given.*words|给定.*(?:词序列|上下文).*语言模型/i,
    en: ['Given preceding words, a language model estimates a probability distribution over the next word.',
      'The slide formalizes the conditioning as P(xₜ₊₁ | x₁, …, xₜ). The vocabulary supplies the possible values of xₜ₊₁.',
      'A generator can choose or sample a word from the distribution, append it to the context, and repeat.'],
    zh: ['给定前面的词，语言模型估计下一个词在词表上的概率分布。',
      '课件把这个条件概率写为 P(xₜ₊₁ | x₁, …, xₜ)，词表给出下一个词的候选集合。',
      '生成时可以从分布中选词或采样，把得到的词加入上下文，再预测下一步。'],
  },
  {
    lecture: 3, page: 11, title: 'LSTM cell preservation',
    match: /forget gate.*(?:one|1).*input gate.*(?:zero|0)|遗忘门.*1.*输入门.*0/i,
    en: ['That LSTM cell dimension keeps its previous value.',
      'The forget gate at 1 retains the existing cell component.',
      'The input gate at 0 contributes no new candidate content. Thus cₜ = 1·cₜ₋₁ + 0·c̃ₜ for this component.'],
    zh: ['这一维的 LSTM 单元状态会保留上一步的值。',
      '遗忘门为 1，使原有状态的这一维完整保留。',
      '输入门为 0，使候选新内容在这一维的贡献为零，因此 cₜ = 1·cₜ₋₁ + 0·c̃ₜ。'],
  },
  {
    lecture: 4, page: 5, extra: [6], title: 'Queries, keys, and values',
    match: /(?:roles|difference|what|how).*(?:queries|query).*(?:keys|key).*(?:values|value)|查询.*键.*值.*(?:作用|区别)/i,
    en: ['The query and keys determine attention weights. The values are the vectors combined using those weights.',
      'Think of the query as what the current position is looking for. The keys describe candidate positions for comparison.',
      'Attention combines the corresponding values using a weighted sum. In self-attention, all three are projected from the same input sequence.'],
    zh: ['查询和键决定注意力权重，值向量是按这些权重加权汇总的内容。',
      '查询表示当前位置要寻找的信息，键描述每个候选位置，供查询进行匹配。',
      '输出是各值向量的加权和。在自注意力中，查询、键和值都由同一输入序列投影得到。'],
  },
  {
    lecture: 5, page: 28, title: 'Diffusion and autoregressive image generation',
    match: /diffusion.*autoregressive|autoregressive.*diffusion|扩散.*自回归|自回归.*扩散/i,
    en: ['Diffusion generation progressively denoises a whole image representation. Autoregressive image models generate image tokens sequentially.',
      'A diffusion model removes noise in steps from an initial noisy representation.',
      'An autoregressive model conditions the next image token on the prompt and previously generated tokens.'],
    zh: ['扩散模型逐步对整张图的表示去噪，自回归图像模型按顺序生成图像 token。',
      '扩散生成从带噪表示出发，多次去噪得到图像。',
      '自回归生成根据提示词和已经生成的 token 预测下一个图像 token。'],
  },
  {
    lecture: 6, page: 10, title: 'Supervised fine-tuning',
    match: /(?:what is|how does|define).*supervised fine[- ]tuning|什么是.*(?:监督微调|指令微调)/i,
    en: ['Supervised fine-tuning continues training a pretrained model on instruction–response examples.',
      'Each example supplies the instruction and a desired response, so the training data demonstrates the intended task behavior.',
      'In the illustrated setup, prediction loss focuses on the response tokens.'],
    zh: ['监督微调是在预训练模型上继续用“指令—目标回答”样本训练。',
      '每条样本同时给出指令和期望回答，用回答示范模型应怎样执行任务。',
      '课件中的做法把预测损失集中在回答 token 上，训练信号来自经整理的指令与回答样本。'],
  },
  {
    lecture: 7, page: 7, extra: [13, 15], title: 'The retriever in RAG',
    match: /(?:what does|role of|what is the role of).*retriever|检索器.*(?:做什么|职责|作用)/i,
    en: ['The retriever finds passages in a knowledge base that are relevant to the query, then supplies them as context for the language model.',
      'A knowledge base holds information that may be task-specific or newer than the model’s training data.',
      'The question and retrieved passages are combined into an augmented prompt. The generator uses that context to produce an answer that can cite sources.',
      'If the retriever misses a necessary passage, the generator may lack evidence for its answer.'],
    zh: ['检索器从知识库中找出与问题相关的片段，再把片段交给语言模型作为回答上下文。',
      '知识库存放和任务相关的资料，也可以包含模型预训练数据中没有的新信息。',
      '系统把问题与检索片段合并成增强提示，生成模型据此回答并附上可核查的来源。',
      '如果漏检了关键片段，生成模型就可能得不到回答所需的依据。'],
  },
  {
    lecture: 8, page: 38, extra: [39], title: 'Reranking after retrieval',
    match: /(?:what|why|how).*rerank.*(?:retriev|initial|work)|重排.*(?:作用|为什么|怎么)|为什么.*重排/i,
    en: ['Reranking reorders candidates from initial retrieval to put the passages that best answer the query near the top.',
      'Initial retrieval finds plausible matches quickly. Some candidates mention related terms while addressing a different question.',
      'A reranker scores each candidate against the actual query. For the slide’s Canada-capital example, a passage naming Ottawa is closer to the task than a generic passage about Canada.'],
    zh: ['重排会对初次检索得到的候选片段重新排序，把最能回答当前问题的片段放到前面。',
      '初次检索快速找出可能相关的候选。其中一些只共享关键词或主题，回答不了具体问题。',
      '重排按候选与当前问题的相关程度评分。课件用加拿大首都举例，直接说首都是渥太华的片段更切合问题。'],
  },
  {
    lecture: 9, page: 69, title: 'Four dimensions of agent evaluation',
    match: /success.*path.*cost.*safety|(?:evaluate|evaluation).*agent.*(?:metrics|criteria|dimensions)|(?:智能体|agent).*(?:评估|评价).*(?:维度|成功|路径|成本|安全)|(?:评估|评价).*(?:智能体|agent).*(?:维度|成功|路径|成本|安全)/i,
    en: ['Evaluate an agent on success, path, cost, and safety.',
      'Success asks whether the agent reached the user’s goal. Define the expected outcome for each test case.',
      'Path checks whether the steps and selected tools made sense for that goal.',
      'Cost measures tokens, elapsed time, and calls. Record each quantity separately.',
      'Safety asks whether the agent stayed within the task’s bounds. Check applicable constraints and permissions against the trace.'],
    zh: ['智能体评估包括任务成功、执行路径、成本和安全四个维度。',
      '任务成功检查智能体是否达到用户目标。每个测试案例应先明确预期结果。',
      '执行路径检查所走的步骤和所选工具是否合理。',
      '成本分别记录 token 用量、耗时和调用次数，便于比较不同运行。',
      '安全检查智能体是否始终在任务边界内。可以对照轨迹核查适用的限制和权限。'],
  },
];

export function verifiedGuide(prompt, lecture, indexedLectures, language) {
  const guide = guides.find(item =>
    (!lecture || lecture === item.lecture) && indexedLectures.includes(item.lecture) && item.match.test(prompt));
  if (!guide) return null;
  const zh = language === 'zh' || (!language && /[\u3400-\u9fff]/.test(prompt));
  const [answer, ...reasons] = zh ? guide.zh : guide.en;
  const citations = [guide.page, ...(guide.extra ?? [])].map(page => ({
    id: 'L' + String(guide.lecture).padStart(2, '0') + '-p' + String(page).padStart(3, '0') + '-1',
    lecture: guide.lecture, page, title: guide.title,
  }));
  return {
    status: 'supported', answer, reasons, citations, trustedGuide: true,
    nextStep: zh ? '打开引用页核对术语和示例，再用自己的案例复述这一概念。' : 'Open the cited slide and apply the distinction to a fresh example.',
  };
}
