function page(lecture, number, title, explanation, from, to) {
  return {
    id: `L0${lecture}-p${String(number).padStart(3, '0')}-1`,
    lecture, page: number, title, explanation, from, to,
  };
}

const lessons = {
  prompting: {
    goal: {
      search: 'task intent objective audience deliverable instruction prompt constraints 任务目标 受众 交付物 指令 约束',
      pages: [
        page(6, 10, ['The email-summary instruction', '邮件摘要指令'],
          ['In the supervised fine-tuning example, the learner supplies an email and asks for a one-sentence summary. The target response preserves the changed meeting time. At inference time, the same instruction makes the output easy to check against the email.',
            '有监督微调的示例将一封邮件和一句话摘要指令配成一组。目标回答保留了会议改期后的时间。在实际使用模型时，同样的指令让读者可以把摘要逐项与邮件核对。'],
          'User: Summarize this email in one sentence:'),
        page(5, 17, ['A visual goal in one sentence', '一句话定义图像目标'],
          ['The DALL·E prompt specifies a subject and a shape. Each requirement is observable in the picture. Add audience or intended use when it affects the design, such as a campus poster that needs room for a heading.',
            'DALL·E 示例同时指定了物体和形状，两条要求都可以在成图里检查。如果用途会影响设计，可以补充受众或使用场景，例如给校园海报留出标题空间。'],
          'Demo prompt:', 'avocado”'),
      ],
      example: [
        'Turn “Summarize this” into “In one sentence for the budget team, state the new review time from the email.” The sample output is “The budget review is now on Thursday at 3 pm.” Check the required fact, the intended reader, and the one-sentence limit.',
        '把“帮我总结一下”改成“给预算小组写一句话，说明邮件里的新评审时间”。参考输出为“预算评审改至周四下午 3 点”。验收时检查新时间是否正确、是否适合收件人，以及是否只有一句话。',
      ],
    },
    context: {
      search: 'context system user role source document prompt template trusted input policy 相关上下文 系统指令 来源 课件材料 提示模板',
      pages: [
        page(8, 49, ['Sections of an augmented prompt', '增强提示的各个区块'],
          ['Follow the template from system instructions to retrieved information and the current user prompt. Give each section a job. Add only the evidence needed for this turn and label where it came from, so the learner can check which document supports the answer.',
            '顺着模板看系统指令、检索资料和当前问题。每一块有自己的用途。只放入本轮回答所需的证据，并标明出处，读者就能检查答案依赖哪份材料。'],
          '# Retrieved Information', '{chunk 1 text}'),
        page(4, 31, ['Context is counted in tokens', '上下文窗口以 token 计量'],
          ['The slide ties context size to tokenization. Two equally long passages in characters can use different numbers of tokens. Put the decisive paragraph near the question and reserve space for the answer when the model has a small context window.',
            '这一页把上下文大小和分词联系起来。字符数相同的两段文字可能占用不同数量的 token。小模型的窗口有限，构造提示时应把关键段落放在问题旁边，并为回答留出空间。'],
          'Context is counted in tokens'),
      ],
      example: [
        'For a question about a revised deadline, pass the updated notice under “Retrieved information” and ask which deadline applies to the learner’s group. Include the date of the notice if versions compete. The model has enough context when it can identify the exact sentence and the group covered by it.',
        '查询更新后的截止日期时，把新版公告放在“检索资料”区块，并问学习者所在组别应遵守哪个期限。如果存在多个版本，加入公告发布日期。模型应能指出原句，并写清这条规则适用的组别。',
      ],
    },
    format: {
      search: 'structured output JSON schema fields nullable validation response format citation 输出格式 字段 结构化 校验 缺失值',
      pages: [
        page(8, 50, ['Citation format in an augmented prompt', '增强提示中的引用格式'],
          ['The geography template gives citations a fixed form, [DOC X], and assigns matching IDs to the retrieved documents. An application can then check that the ID exists and that its passage supports the answer. A citation format makes that check possible.',
            '地理问答模板规定了 [DOC X] 引用格式，并给检索片段分配对应编号。应用可以先检查编号是否存在，再核对那一段能否支持答案。固定格式为这两项检查提供了入口。'],
          '- Use only retrieved documents', '[DOC X]'),
        page(8, 44, ['A role and content for every message', '消息的角色和正文'],
          ['Here the input messages have two fields, role and content. A similar contract can be applied to the model’s output. Specify each field, its allowed values, and the behavior when information is missing. Then validate the result at the point where the next program reads it.',
            '这一页展示用于输入的消息结构，每条消息含有角色和正文。也可以给模型输出规定类似的结构，逐个说明字段、合法值和缺失时的处理方式，并在下游程序读取结果时实际校验。'],
          'Role:', '"assistant"'),
      ],
      example: [
        'Ask a deadline extractor to return a JSON object with “deadline” and “source_id”. If the notice never gives a deadline, set “deadline” to null. Test the JSON parser, the allowed key names, and whether the cited sentence contains the date.',
        '让期限提取器返回包含 “deadline” 和 “source_id” 的 JSON 对象。公告缺少期限时将 “deadline” 设为 null。分别检查 JSON 能否解析、字段名是否符合约定，以及引用的原句是否确实给出了该日期。',
      ],
    },
  },
  grounding: {
    retrieve: {
      search: 'retriever retrieval reranking BM25 keyword semantic ranking relevance search 相关证据 检索 关键词 语义 重排',
      pages: [
        page(7, 36, ['Keyword search with BM25', '用 BM25 做关键词检索'],
          ['A keyword retriever uses the terms in the query to find candidates. In BM25, distinctive terms usually carry more weight and repeating a term has diminishing returns. Include both the entity and the relation you want, such as Canada and capital.',
            '关键词检索按查询词找候选。BM25 通常给更有区分度的词更高权重，重复某个词带来的增益也会逐渐减小。提问时应保留实体和要找的关系，例如 Canada 和 capital。'],
          'BM25 is the standard keyword search algorithm', 'production retrievers.'),
        page(8, 39, ['Which candidate answers the query?', '哪篇候选文档能回答问题？'],
          ['Compare the four search results for Canada’s capital. Toronto matches the entity, Paris matches the relation, and “maple syrup capital” uses the word in a different sense. The Ottawa sentence matches both the requested entity and the relation, so move it to the top.',
            '比较课件里查询加拿大首都的四个结果。多伦多片段提到了加拿大，巴黎片段谈的是另一个国家的首都，“枫糖浆之都”使用的是引申义。渥太华的句子同时命中实体和关系，应排到首位。'],
          'Initial Results', 'Ottawa is the capital of Canada'),
      ],
      example: [
        'For “Can I renew a camera loan?”, start with camera and renewal. Rerank the results by the loan type, the action, and any deadline or eligibility condition. A camera catalogue can match many terms while contributing little to the answer.',
        '查询“相机能否续借”时，先检索“相机”和“续借”，再按借用类型、续借动作、时间或资格条件对结果重排。器材目录可能匹配多个词，却几乎没有可用的续借依据。',
      ],
    },
    ground: {
      search: 'claim evidence support groundedness factual citation source entailment 证据匹配 事实核对 主张 引用 支持 原文',
      pages: [
        page(8, 50, ['Evidence for the Ottawa answer', '渥太华答案的证据'],
          ['[DOC 1] names Ottawa as the capital. [DOC 2] covers the historical choice. A claim about when it was chosen needs the second document. The earlier conversation has a Toronto fact with its own citation. Match IDs to the documents supplied for the current turn.',
            '[DOC 1] 明确写出首都是渥太华，[DOC 2] 则谈到当年如何选定首都。如果要回答选定时间，需查第二段。历史对话里多伦多事实带着当时的编号，核对时应以本轮提供的文档编号为准。'],
          '[DOC 1] Ottawa is', '1857'),
        page(7, 15, ['Why source citations matter', '为什么要给出处'],
          ['The RAG diagram assigns evidence retrieval and answer writing to different parts of the system. A source citation helps a learner inspect how those parts met. Check the cited sentence against the claim, including numbers, dates, scope, and exceptions.',
            'RAG 示意图把找证据和写回答交给了系统的不同环节。出处让学习者可以核对两者如何衔接。核对时要把主张与原句对照，注意数字、日期、适用范围和例外。'],
          'Includes sources for verifiable answers'),
      ],
      example: [
        'Suppose a notice says the lab accepts equipment returns on weekdays. The notice supports weekday returns. A sentence about public-holiday returns needs a holiday schedule or an explicit exception. Cite the strongest available line for each claim.',
        '假设公告写明实验室在工作日接收设备归还，这段原文可以支持工作日的安排。要回答公共假期能否归还，还需要节假日时刻表或明确的例外条款。逐条主张选用最直接的原文。',
      ],
    },
    abstain: {
      search: 'insufficient missing evidence conflict contradictory current source policy version exception 证据缺口 冲突 信息不足 适用范围 新版 例外',
      pages: [
        page(8, 48, ['Relevance before citation', '先核对相关性，再引用'],
          ['The slide asks the model to check relevance and cite its sources. Apply that check to every condition in the question. When a passage leaves a condition open, say which fact still needs verification and explain how it would change the answer.',
            '课件要求判断片段相关性并给出处。把这个要求应用到问题中的每一项条件。原文没有覆盖某项条件时，指出还需核对什么事实，以及这个事实会怎样影响结论。'],
          'Use only retrieved documents', 'Cite sources in its response'),
        page(7, 15, ['Keeping the knowledge base current', '及时更新知识库'],
          ['The slide links freshness to updating the knowledge base. When retrieved sources disagree, compare their dates and scope. A later update can replace an earlier rule for the same group. Two valid rules can also apply to different learners.',
            '课件把回答的时效性与知识库更新联系起来。检索到的资料互有冲突时，先比对日期和适用范围。同一组别的旧规则可能已被新版替代，两条有效规则也可能各自适用于不同组别。'],
          'Keeps models up to date', 'updating the knowledge base'),
      ],
      example: [
        'A notice lists opening hours, and the user asks about holiday fees. Explain what the notice establishes and where the fee should be checked. If there are two fee notices, compare their effective dates and the groups they cover before giving a number.',
        '公告只列开放时间，用户问的是假期费用。先说明公告能确定哪些信息，再指出应查哪份收费通知。如果找到两份收费通知，先核对生效日期和适用对象，再给出具体金额。',
      ],
    },
  },
  evaluation: {
    coverage: {
      search: 'benchmark test cases coverage edge representative missing data evaluation dataset 基准测试 用例覆盖 边界案例 预期行为 评估',
      pages: [
        page(9, 7, ['Comparable benchmark questions', '可以公平比较的基准题'],
          ['The slide holds the questions and instructions constant across models. Before running a test, list which real use cases the questions represent and what each successful output should contain. Report results for important case types as well as the overall score.',
            '课件强调用相同题目和要求对比模型。开始测评前，列出题目代表的使用场景，并写清每个场景的正确行为。除了总分，也可以看各类关键用例各自的表现。'],
          'Score = share correct.', 'score is 80%.'),
        page(9, 69, ['A small test set of real tasks', '用真实任务组成测试集'],
          ['For agent evaluation, the slide proposes rerunning a set of real tasks after each change. Pick tasks that exercise different paths, including cases where a required file or field is missing. Those cases catch failures that repeated easy examples can conceal.',
            '课件建议用一批真实任务反复检验智能体的改动。选题时覆盖不同执行路径，也要包含缺少必要文件或字段的情况。这些题能发现只测简单样例时容易漏掉的失败。'],
          'your own test set', 're-run after every change.'),
      ],
      example: [
        'Build three deadline-extraction cases: a notice with a clear deadline, a notice with “next Monday”, and a notice with only an event date. Set the expected outputs before running the model: extract the date, resolve it only with a known reference date, and return null, respectively.',
        '设置三类期限提取题：期限明确、出现“下周一”、只有活动日期。先写好预期行为再跑模型：第一类提取日期，第二类有基准日期时才换算，第三类返回 null。',
      ],
    },
    rubric: {
      search: 'rubric scoring criterion judge correctness accuracy format evaluation 评分标准 评分规则 正确性 评审 指标',
      pages: [
        page(9, 36, ['Instructions for an AI judge', '给 AI 评审的指令'],
          ['The slide’s example prioritizes accuracy and restricts the verdict to A, B, or tie. For a course task, make the accuracy test concrete, such as checking whether a quoted date agrees with the source. Keep the response format and the task result as separate criteria.',
            '课件示例要求评审优先判断准确性，结论只能选 A、B 或平局。实际评分时可以把准确性写成可执行的检查，例如对照原文核对所引日期。格式和任务结果各自计分。'],
          'Reply A, B or tie.'),
        page(9, 69, ['Four dimensions of agent evaluation', '智能体评估的四个维度'],
          ['Success, path, cost, and safety answer different questions. An agent may reach the right answer with excessive tool calls, or it may meet a time target while following a poor path. Record each criterion so the result explains which behavior to improve.',
            '成功、路径、成本和安全回答的是不同问题。智能体可能结论正确却调用了过多工具，也可能耗时合格却选择了不合适的路径。分别记录各项指标，才能看出接下来该改哪里。'],
          'Success Path Cost Safety'),
      ],
      example: [
        'Give one point for valid JSON and one point for a date that matches the notice. A valid object with the wrong date scores 1 of 2. Use the same scoring rule for every model and record which of the two checks failed.',
        '合法 JSON 得 1 分，日期与原文一致再得 1 分。格式合格但日期错误的答案得 1/2 分。对所有模型用同一套规则，并记录具体是哪项检查失败。',
      ],
    },
    calibration: {
      search: 'human calibration judge bias agreement human grades position bias validation 人工校准 一致率 评审偏差 人工评分 位置偏差',
      pages: [
        page(9, 37, ['Judge biases and human grades', '评审偏差与人工评分'],
          ['The slide lists biases from answer order and length and recommends checking automated judgments against human grades. To test order effects, swap the presentation order and track whether the same answer still wins.',
            '课件列出了位置和长度等偏差，并建议用人工评分核对模型评审。要检查位置偏差，可以调换两个答案的呈现顺序，观察评审是否仍选择同一个答案。'],
          'Golden rule:', 'before trusting it.'),
        page(9, 9, ['Conditions that change a score', '会改变分数的评测条件'],
          ['The slide separates the test version, wording, available help, marking, and summary. Log these conditions when comparing human and automated grades. Change one condition at a time so a disagreement can be traced back to a specific cause.',
            '课件区分题目版本、措辞、可用帮助、评分标准和汇总方式。对比人工和机器评分时，把这些条件记录下来。每次改一个条件，便于查出分歧由什么引起。'],
          '3 The help', 'tests, a judge'),
      ],
      example: [
        'If a human and a model judge agree on 8 of 10 graded examples, observed agreement is 8 ÷ 10 = 80%. Check the two disagreements for unclear criteria or a bias. After adjusting the rubric, measure again on fresh examples.',
        '人工和模型评审在 10 例中有 8 例一致，观察一致率 = 8 ÷ 10 = 80%。逐题查看两处分歧，判断是评分要求含糊还是评审有偏差。修订评分表后，用新样例再核对一次。',
      ],
    },
  },
};

export function courseLesson(topic, skill) {
  return Object.hasOwn(lessons, topic) && Object.hasOwn(lessons[topic], skill) ? lessons[topic][skill] : null;
}
