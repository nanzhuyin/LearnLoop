export const knowledgeBySkill = {
  goal: {
    concept: [
      'A useful task instruction specifies the deliverable, audience, and success condition. Scope limits such as length or deadline help when they change what the reader can do with the result. Tone and formatting can be added as separate requirements.',
      '清楚的任务指令要写出交付物、读者和完成条件。篇幅或时间等限制关系到交付结果的使用时，也应明确写出。语气和排版可以作为独立要求。',
    ],
    extension: [
      'Turn “write an orientation note” into “write a three-step equipment booking guide for first-year students, with the booking deadline after the last step.” A reviewer can check the audience, all three actions, and the deadline. For staff, change the reader and revise the steps that use student-only resources.',
      '把“写一份入门提醒”改成“为一年级学生写三步器材预约指南，在最后一步后标出截止时间”。评审可以核对读者、三个动作和截止时间。读者若换成教职员，应同步调整涉及学生专用资源的步骤。',
    ],
  },
  context: {
    concept: [
      'Instructions tell the model what task to perform. Context supplies the specific facts and conditions it needs. Label each source with its purpose, date, or audience where these affect applicability, and distinguish the document to process from a sample of the desired output.',
      '指令规定模型要做什么，上下文提供完成任务所需的具体事实和条件。若适用范围受来源日期或读者影响，要给材料标明这些信息。待处理的文档和输出示范应分别标注。',
    ],
    extension: [
      'To summarize a revised campus rule, pass the current notice under a “Source” heading and ask for the rule for part-time students. If the notice contains separate rules for full-time and part-time students, only the latter supports the requested summary. A brief sample can demonstrate wording while the notice supplies the facts.',
      '概括新版校园规定时，可以把现行公告放在“材料”一栏，并明确要总结适用于兼读制学生的规则。若公告分别规定全日制与兼读制学生的处理方式，就用兼读制条款作答。示例可以提供写法，公告提供事实。',
    ],
  },
  format: {
    concept: [
      'An output schema specifies the structure and allowed values. Define required keys, value types, array length when applicable, and the representation of missing information. The receiving program can check these conditions before using the response.',
      '输出结构约定应包括必填字段、值的类型、数组长度和缺失信息的表示方法。接收程序可以先核对这些约定，再处理模型的回答。',
    ],
    extension: [
      'A notice extractor can use a string for a known deadline and null for an unspecified deadline. Test one notice with a date and one without it. If a downstream form also reads title, check both keys and both value types. A valid JSON object can still contain an incorrect date, so the extracted fact needs a separate source check.',
      '期限提取器可约定：给出日期时输出字符串，未写日期时输出 null。分别用一份有日期和一份没有日期的公告测试。如果下游表单还要读取 title，也应检查两个字段及其值类型。可解析的 JSON 仍可能填错日期，提取出的事实需要单独核对原文。',
    ],
  },
  retrieve: {
    concept: [
      'Retrieval in RAG selects evidence for a query. A strong result covers the entity, requested action, and any qualifying conditions. Keyword methods such as BM25 rank candidate text. Filters enforce known constraints such as campus, and reranking can move the more directly relevant candidates up.',
      'RAG 的检索阶段负责为当前问题找证据。判断相关性时，要看片段是否覆盖对象、动作和适用条件。BM25 等方法先按关键词给候选文本排序，筛选可限定校区等条件，重排可把更直接相关的候选往前放。',
    ],
    extension: [
      'For “Can students renew a camera loan at the main campus?”, use student, camera loan, renewal, and main campus as search cues. The renewal policy for another campus has the right action with the wrong scope. A camera equipment page has the right object but may give no renewal rules. Prefer the applicable renewal policy and check its conditions.',
      '遇到“学生在主校区能否续借相机”，可用学生、相机借用、续借、主校区作为检索线索。其他校区的续借政策动作相关，适用范围有差别。器材说明可能只涵盖相机参数。优先查找主校区的学生续借政策，再核对具体条件。',
    ],
  },
  ground: {
    concept: [
      'Grounding checks each factual claim against an applicable source. Split a compound answer into individual claims and check quantities, dates, audience, and exceptions one at a time. A citation lets the reader locate the passage. Its wording determines what the passage supports.',
      '证据核对要把复合回答拆成单项主张，逐条检查数字、日期、适用人群和例外条件。引用帮读者定位片段，片段原文决定它能支持哪些主张。',
    ],
    extension: [
      'If a notice says a desk opens at 9:00, use the passage to support the opening time. A separate claim about free service needs its own source. If that source says “free for students,” keep the restriction when answering a question about students and visitors.',
      '公告写明服务台 9 点开放，这段原文可以支撑开放时间。“服务免费”需要另外的依据。若另一条规定写的是“学生免费”，回答同时涉及学生和访客时就要保留这个适用条件。',
    ],
  },
  abstain: {
    concept: [
      'Separate what the source establishes from the detail the learner still needs. For conflicts, compare the authority, effective dates, and applicable groups. When multiple cases are possible, give a conditional answer with the condition attached to each case.',
      '先列出资料能够确认的事实，再指出完成回答还需要什么。资料冲突时，核对发布方、生效日期和适用对象。出现多个可能情况时，可以分条件回答，并把条件和结论配在一起。',
    ],
    extension: [
      'Suppose one policy allows three days for visiting researchers and a newer policy allows five days for enrolled students. Give both rules with their audiences if the learner’s category is unknown. Use five days for an enrolled student after confirming the effective date, and cite the applicable policy.',
      '假设访学人员的旧政策写三天，面向在读学生的新政策写五天。身份未确定时，可以列出两条规则各适用谁。确认提问者是当前在读学生且新政策已生效后，再用五天作答并引用对应条款。',
    ],
  },
  coverage: {
    concept: [
      'Coverage describes the situations represented by a test set. Include routine queries, borderline or exceptional cases, and examples with missing evidence. Give every case an expected behavior, and use the same set when comparing variants.',
      '测试覆盖率要看用例包含了哪些使用情境。应同时覆盖常见问题、边界或例外、以及缺关键证据的输入。为每个用例指定预期行为，比较版本时使用同一套用例。',
    ],
    extension: [
      'A course notice extractor can be tested with a clear deadline, a phrase like “next Monday,” and a notice listing an event day without a deadline. The three cases check ordinary extraction, date interpretation with a known reference date, and missing-value handling.',
      '给课程通知提取器设计三道用例：明确的截止日期、“下周一”这样的相对日期，以及只写活动日期的通知。三题分别测试普通提取、已知发布日期时如何换算相对日期、以及缺失值的处理。',
    ],
  },
  rubric: {
    concept: [
      'A rubric converts requirements into observable checks. With one point per correct field, the score ratio is the number of correct fields divided by the total checked fields. For model answers, format validity, factual accuracy, and source applicability can be recorded as distinct criteria.',
      '评分标准把要求变成可观察的检查项。若每个正确字段得 1 分，则正确率 = 答对字段数 ÷ 被检查的字段总数。模型回答的格式有效性、事实准确性和来源适用范围可以逐项记录。',
    ],
    extension: [
      'A deadline reply can earn one point for valid JSON and one for a deadline matching the current policy. Valid JSON with an outdated deadline gets 1/2. The two separate results tell the team to fix the source or fact-checking step while retaining the format check.',
      '可以给“JSON 格式有效”和“截止日期与现行规则一致”各设 1 分。格式正确、日期过时的回答得 1/2。两项记录能指向改进位置：检查政策版本或日期核验，同时保留格式检查。',
    ],
  },
  calibration: {
    concept: [
      'Calibrate an automated judge by comparing its ratings with human ratings on the same examples and rubric. Inspect disagreements to locate unclear criteria or systematic judge errors. Use new labeled examples to check whether rubric changes generalize.',
      '校准自动评审时，用同一评分表对同一批样例分别做人评和自动评分。分析分歧可以找出含糊的标准或评审的系统性错误。修改标准后，用有人工标注的新样例验证效果。',
    ],
    extension: [
      'Eight agreements in ten independent ratings give 8 ÷ 10 = 80% agreement. If both disagreements involve correctly acknowledging missing evidence, add examples of what counts as a useful evidence-gap response. Then measure agreement again on a different sample.',
      '十个独立样例有八个评分一致，一致率 = 8 ÷ 10 = 80%。若两处不同都涉及恰当说明证据缺口，可以补充“怎样的证据缺口回答算有帮助”的正反例。随后换一批样例重新计算一致率。',
    ],
  },
};

export function reviewedQuestions(grade) {
  const byId = new Map((grade?.items ?? []).map(item => [item.question, item]));
  return (grade?.questions ?? []).flatMap((question, index) => {
    const item = byId.get(question.id);
    return item ? [{ question, item, number: index + 1 }] : [];
  });
}

export function quizAtTraceEvent(record, index) {
  if (!record?.learningLoop) return null;
  const agent = record.trace[index]?.name;
  if (agent === 'Diagnose') return record.pre;
  if (agent !== 'Assess') return null;
  const priorAssessments = record.trace.slice(0, index).filter(event => event.name === 'Assess').length;
  return record.rounds[priorAssessments]?.grade ?? null;
}
