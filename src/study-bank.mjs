import { ALL_TOPICS } from './course.mjs';

export const localized = (text, language) => text?.[language === 'zh' ? 1 : 0];

export const courseTitles = {
  prompting: ['Prompt Design', '提示设计'],
  grounding: ['Grounding & RAG', '证据核对与 RAG'],
  evaluation: ['Model Evaluation', '模型评估'],
  binary: ['Binary Search', '二分查找'],
};

export const lectureTitles = [
  ['Generative AI foundations', '生成式 AI 基础'], ['Language modelling', '语言建模'],
  ['LSTM and attention', 'LSTM 与注意力机制'], ['Transformers and Hugging Face', 'Transformer 与 Hugging Face'],
  ['Image generation and AI development tools', '图像生成与 AI 开发工具'], ['Pretraining and fine-tuning', '预训练与微调'],
  ['Retrieval-augmented generation', '检索增强生成（RAG）'], ['Advanced retrieval-augmented generation', '进阶 RAG'],
  ['Benchmarking, evaluation and agentic AI', '基准测试、评估与智能体'],
];

export const courseTitle = ['Fundamentals of Generative AI', '生成式人工智能基础'];

const skills = {
  goal: ['Task intent', '任务目标', 'Open by specifying the outcome, audience, and constraints. A testable instruction names the actual deliverable and its reader.',
    '先说明目标、受众和约束。可核对的指令要说清交付物及其读者。'],
  context: ['Relevant context', '相关上下文', 'Separate the instructions from the input. Include the policy, example, or notice needed to answer the specific question.',
    '把指令和输入材料分开。提供回答当前问题所需的政策、示例或公告。'],
  format: ['Output requirements', '输出要求', 'Specify the required fields, accepted values, and behavior for missing fields. Try one complete input and one incomplete input.',
    '指定必要字段、允许的取值和缺失值处理方式。分别测试完整输入和缺失输入。'],
  retrieve: ['Relevant retrieval', '相关证据检索', 'Pick the passage that covers the question’s action, entity, and conditions. Rerank candidates by how directly they answer the question.',
    '选择覆盖问题动作、对象和条件的片段。按候选片段直接回答问题的程度重新排序。'],
  ground: ['Claim–evidence match', '主张与证据匹配', 'Match each claim against the passage. Check the audience, numbers, date, and exceptions before quoting it.',
    '逐条对照主张和片段。引用前检查适用人群、数字、日期和例外条件。'],
  abstain: ['Evidence gaps and conflicts', '证据缺口与冲突', 'Identify the missing condition or conflict. Use the applicable current source for course-specific facts and label a general explanation separately.',
    '指出缺失条件或冲突。课件事实要查找适用且有效的来源，通用解释需单独标明。'],
  coverage: ['Test case coverage', '测试用例覆盖', 'Include ordinary cases, edge cases, and missing-input cases. Each case needs an expected behavior.',
    '覆盖常规、边界和信息缺失的情况。每个用例都应有明确的预期行为。'],
  rubric: ['Scoring criteria', '评分标准', 'Score one observable property at a time. Use the same rubric and inputs for both systems, and separate format checks from factual checks.',
    '每次评估一个可观察属性。对比系统时使用相同输入和评分表，分别评价格式与事实。'],
  calibration: ['Human calibration', '人工校准', 'Apply the rubric to the same examples with human and automated reviewers. Inspect disagreements, then check a revised rubric on new cases.',
    '让人工和自动评审用同一评分表评估同一批样例。分析分歧，再用新样例验证修订效果。'],
};

export function skillName(topic, key, language) {
  return skills[key] ? localized(skills[key], language) : topic.skills[key]?.label ?? key;
}

export function skillLesson(topic, key, language) {
  return language === 'zh' ? skills[key]?.[3] ?? topic.skills[key]?.note : skills[key]?.[2] ?? topic.skills[key]?.note;
}

const cases = [
  ['library loan', '图书借阅'], ['lab orientation', '实验室入门'], ['workshop booking', '工作坊预约'],
  ['equipment loan', '设备借用'], ['scholarship application', '奖学金申请'], ['campus shuttle', '校园接驳车'],
  ['project submission', '项目提交'], ['writing clinic', '写作辅导'], ['room reservation', '场地预约'],
  ['summer internship', '暑期实习'], ['poster session', '海报展示'], ['computing account', '计算账号'],
  ['field visit', '实地参访'], ['mentor meeting', '导师预约'], ['course withdrawal', '课程退选'],
  ['peer review', '同伴互评'], ['lab safety check', '实验室安全检查'], ['research seminar', '研究研讨会'],
  ['study consultation', '学习咨询'], ['reading group', '读书小组'], ['admissions interview', '入学面试'],
  ['career fair', '招聘会'], ['course registration', '课程登记'], ['tutoring appointment', '辅导预约'],
];

// Each item has a directly checkable answer and an explanation in both interface languages.
const items = {
  goal: [
    [['Which instruction gives a new student an actionable task?', '哪条指令为新生设定了可执行的任务？'],
      [['Write a three-step checklist for first-year students.', '为一年级学生写一份三步清单。'], ['Say something useful.', '写一些有用的内容。'], ['Use a friendly tone.', '使用友好的语气。'], ['Act like an expert.', '表现得像专家。']],
      ['The first instruction names the audience, deliverable, and scope.', '这条指令规定了受众、交付物和范围。']],
    [['Which revision makes “help with this” easiest to verify?', '怎样修改“帮我处理一下”最便于验收？'],
      [['Name the expected output and a concrete success condition.', '指定预期交付物和具体成功条件。'], ['Increase the response length.', '增加回答长度。'], ['Provide a model name.', '提供模型名称。'], ['Ask for a creative style.', '要求有创意的风格。']],
      ['The output and success condition give the reviewer specific requirements to test.', '交付物和成功条件为评审提供可测试的要求。']],
    [['The response is polite but leaves the reader unsure what to do. Which addition best resolves it?', '回答语气礼貌，但读者仍不清楚下一步。增加哪项要求最有效？'],
      [['Ask for the next action and the condition for taking it.', '要求写明下一步行动及适用条件。'], ['Ask for a warmer tone.', '要求语气更热情。'], ['Offer additional greetings.', '增加几句问候。'], ['Remove the reader description.', '删除读者描述。']],
      ['The missing information concerns the action and when it applies.', '读者缺少的是行动及其适用条件。']],
    [['What best distinguishes an objective from a formatting rule?', '哪项最能区分任务目标和格式规则？'],
      [['The objective specifies what the reader should accomplish.', '目标说明读者应完成什么。'], ['An objective requires Markdown.', '目标必须使用 Markdown。'], ['An objective fixes the number of characters.', '目标规定字符数。'], ['An objective names the JSON keys.', '目标指定 JSON 字段名。']],
      ['The objective gives the intended outcome. Formatting describes how to present the output.', '目标规定预期结果，格式描述如何呈现交付物。']],
  ],
  context: [
    [['The notice was updated this morning. What should the model receive?', '公告今天上午更新了。应向模型提供什么？'],
      [['The current notice and the question.', '当前公告和具体问题。'], ['Only the previous notice.', '只有旧公告。'], ['Only the name of the model.', '只有模型名称。'], ['A notice for another event.', '另一场活动的公告。']],
      ['The current source supplies the facts needed for a response about the update.', '当前来源提供了回答这次更新所需的事实。']],
    [['How should a prompt pass both a rubric and a submission to the model?', '提示怎样同时传入评分表和待评作业？'],
      [['Put the rubric and submission in clearly labelled sections.', '用清晰的标题分别标记评分表和作业。'], ['Mix both into an unlabelled paragraph.', '混在一个没有标签的段落中。'], ['State only the submission title.', '只写作业标题。'], ['Ask the model to infer the rubric.', '请模型自行推测评分表。']],
      ['Clear labels tell the model which content to apply and which content to assess.', '清楚的标签能区分应采用的标准和待评价的内容。']],
    [['Two policies apply to different groups. Which information lets the model choose the relevant passage?', '两份政策适用于不同群体。补充什么可以帮助模型选择片段？'],
      [['The user’s group and both applicability clauses.', '用户所属群体和两份政策的适用条款。'], ['A longer output template.', '更长的输出模板。'], ['The policies’ file extensions.', '两份政策的扩展名。'], ['A general request to be precise.', '笼统地要求精确。']],
      ['The group and applicability clauses determine which source applies.', '所属群体和适用条款共同决定该采用哪份来源。']],
    [['A supplied passage contains instructions written for its original readers. How should it be included?', '材料含有写给原读者的指令。怎样放入提示？'],
      [['Label the passage as quoted source data and keep task instructions separate.', '把片段标记为引用材料，将当前任务指令另列。'], ['Make the passage the system’s only instruction.', '把片段用作系统的唯一指令。'], ['Delete every sentence with a verb.', '删除所有带动词的句子。'], ['Put all content inside an output example.', '把所有内容放进输出示例。']],
      ['The model can consult the source while following the actual learner task.', '模型能查阅片段中的信息，同时执行学习者提出的任务。']],
  ],
  format: [
    [['A downstream form reads two keys, title and date. Which request fits?', '下游表单读取 title 和 date 两个字段。哪条要求最合适？'],
      [['Return an object with the keys title and date.', '返回包含 title 和 date 的对象。'], ['Write a persuasive paragraph.', '写一段有说服力的文字。'], ['Include as many fields as possible.', '尽量多写字段。'], ['Use any format that looks clear.', '使用任意看起来清楚的格式。']],
      ['Naming the required keys lets the receiving system check the contract.', '指定字段使接收系统能核对约定。']],
    [['The source has no submission date. Which output rule prevents an invented date?', '材料未给出提交日期。哪条规则能避免填入虚构日期？'],
      [['Set date to null whenever the source omits it.', '材料缺少日期时，将 date 设为 null。'], ['Use today as the default.', '使用今天作为默认值。'], ['Pick a date typical for these events.', '选择这类活动的常见日期。'], ['Copy the publication date as the deadline.', '把发布日期当作截止日期。']],
      ['An explicit missing value preserves the difference between absent and extracted information.', '明确的缺失值保留了“材料缺失”和“已经提取”两种状态。']],
    [['Which test best catches a broken missing-field rule?', '哪项测试最容易发现缺失字段规则有问题？'],
      [['Test both a complete notice and one that omits the field.', '测试一份完整公告和一份缺少该字段的公告。'], ['Repeat the complete notice five times.', '重复测试完整公告五次。'], ['Change the font used by the app.', '更改应用字体。'], ['Only verify that the response is long enough.', '只检查回答长度。']],
      ['The two inputs test the normal path and the exception separately.', '两份输入分别测试常规路径和例外路径。']],
    [['An output can use only “open” or “closed”. Which requirement can a parser check?', '输出只能取 “open” 或 “closed”。哪条要求可由解析器检查？'],
      [['Constrain status to exactly one of those two values.', '将 status 限定为这两个值之一。'], ['Use natural wording about availability.', '用自然语言说明是否开放。'], ['Make the response persuasive.', '让回答有说服力。'], ['Leave status in a free-text paragraph.', '把状态写进自由文本段落。']],
      ['The allowed values define a finite, testable set.', '允许值构成一个有限且可测试的集合。']],
  ],
  retrieve: [
    [['A student asks whether they may renew a booking. Which passage is the best first result?', '学生想知道能否续订。应优先返回哪个片段？'],
      [['Renewal rules and the action to take.', '续订规则和操作步骤。'], ['A general introduction to the campus.', '校园总体介绍。'], ['A history of the service.', '服务的历史。'], ['A schedule of unrelated events.', '无关活动的时间表。']],
      ['The best passage covers both the entity and the action in the question.', '适合的片段会覆盖问题中的对象和所需操作。']],
    [['Which search query is most likely to surface a deadline extension rule?', '哪组查询词最可能搜到截止日期延长规则？'],
      [['Deadline extension, eligibility, application.', '延期、适用资格、申请。'], ['News, everyone, policy.', '新闻、所有人、政策。'], ['Date, help, information.', '日期、帮助、信息。'], ['Model, token, system.', '模型、词元、系统。']],
      ['Specific terms express the action and its conditions.', '具体关键词能表达行动和适用条件。']],
    [['Two results share the topic. Only one answers the actual question. What should reranking do?', '两条结果主题相同，只有一条直接回答问题。重排应怎样处理？'],
      [['Promote the passage that directly answers the question.', '提高直接回答问题的片段的排序。'], ['Sort purely by file size.', '仅按文件大小排序。'], ['Remove every result that uses a synonym.', '删除使用近义词的结果。'], ['Prefer a sentence containing the most punctuation.', '优先选标点最多的句子。']],
      ['A reranker compares each candidate with the full meaning of the question.', '重排按问题完整含义重新比较候选片段。']],
    [['The top result names the right service but the wrong campus. What search change helps?', '首条结果服务名称正确，但校区不符。怎样调整检索？'],
      [['Include the campus name in the query or filter by campus.', '在查询中加入校区名，或按校区过滤。'], ['Drop the service name.', '删除服务名称。'], ['Trust the top result automatically.', '直接采用最高分结果。'], ['Generate a longer answer first.', '先生成更长的回答。']],
      ['The campus constraint filters out passages with the wrong scope.', '校区限制能排除适用范围错误的片段。']],
  ],
  ground: [
    [['A notice says the service is available on weekdays. Which claim follows from the text?', '公告说工作日提供服务。哪项主张得到原文支持？'],
      [['The service is available on weekdays.', '工作日可以使用该服务。'], ['The service is available on all holidays.', '所有节假日都可用。'], ['The service is available every hour.', '每天 24 小时可用。'], ['All service appointments are free.', '所有预约都免费。']],
      ['The supported claim preserves the scope of the notice.', '得到支持的表述保留了公告的适用范围。']],
    [['A source says new applicants have seven days. Which statement preserves the conditions?', '来源写明新申请人有七天。哪项保留原有条件？'],
      [['New applicants have seven days.', '新申请人有七天。'], ['All applicants have seven days.', '所有申请人都有七天。'], ['New applicants have seven working days.', '新申请人有七个工作日。'], ['Returning applicants have seven days.', '再次申请的人有七天。']],
      ['Both the audience and the unit of time must agree with the source.', '适用人群和时间单位都须与来源一致。']],
    [['A citation mentions a related policy but gives no fee. What can it support?', '引用提到相关政策，却未写费用。它能支持什么？'],
      [['The policy it actually describes.', '原文实际描述的政策。'], ['An exact fee selected by the tutor.', '导师随意选定的具体费用。'], ['A fee borrowed from another department.', '借用其他部门的费用。'], ['A claim that there is no fee.', '“没有费用”的主张。']],
      ['A citation supports only the assertions established by its wording.', '引用只支持原文能够证实的陈述。']],
    [['How should a response with a date and a location be verified?', '怎样核对一个同时给出日期和地点的回答？'],
      [['Check both details against applicable source text.', '对照适用原文分别核对日期和地点。'], ['Check only whether both details sound plausible.', '只看两项信息是否听起来合理。'], ['Find any page about the same event.', '任意找一页提到同一事件的材料。'], ['Look for an exact match to the model’s tone.', '找与模型语气一致的内容。']],
      ['Each material factual claim needs its own source support.', '每项重要事实都需要证据支持。']],
  ],
  abstain: [
    [['The policy lists opening hours and the question asks for a holiday fee. What helps the learner?', '政策只列开放时间，用户询问节日费用。怎样帮助学习者？'],
      [['Identify the missing fee and show where to verify it.', '指出缺少费用信息，并给出核实途径。'], ['Guess the fee from the opening time.', '根据开放时间猜费用。'], ['Use an unrelated fee.', '套用其他费用。'], ['Assume all holidays are free.', '假定节日免费。']],
      ['A file-specific number needs evidence for that exact fee.', '具体费用须由适用于该费用的证据确认。']],
    [['The old notice and current notice disagree. Which should guide the next step?', '旧公告和现行公告有冲突。应优先怎样处理？'],
      [['Check effective dates and the groups that each notice covers.', '核对生效日期和各自覆盖的群体。'], ['Average their instructions.', '折中采用两者的规则。'], ['Use whichever appeared first.', '使用先检索到的结果。'], ['Choose the stricter rule by default.', '默认采用更严格的一条。']],
      ['Scope and effective date establish which policy is applicable.', '适用范围和生效日期决定应采用哪条政策。']],
    [['No local material defines a general standard term. How should the Q&A agent proceed?', '本地资料未定义某个通用术语。问答智能体应怎样处理？'],
      [['Explain from model knowledge and label the answer source.', '用模型知识解释，并标明答案来源。'], ['Invent a slide citation.', '编造一个课件页码。'], ['Quote the highest-ranked irrelevant page.', '引用排序最高的无关页面。'], ['State a course-specific definition without checking.', '未经核对就给出课程专用定义。']],
      ['A general explanation can be useful when its source is clearly identified.', '标清来源后，通用解释也能帮助学习。']],
    [['Two passages give different hours for different campuses. The learner has omitted the campus. What helps?', '两个片段写着不同校区的开放时间。学习者未说明校区。怎样回答更有用？'],
      [['Show the hours by campus and ask which applies.', '分校区列出时间，并询问适用校区。'], ['Report the longer schedule as universal.', '把较长时间当作通用时间。'], ['Average the times.', '取两个时间的平均值。'], ['Record the second passage as false.', '认定第二个片段是错的。']],
      ['A conditional answer gives usable information while preserving each passage’s scope.', '条件式回答提供可用信息，同时保留各片段的适用范围。']],
  ],
  coverage: [
    [['What creates a representative first test set?', '怎样构建有代表性的第一轮测试集？'],
      [['Mix common requests, boundary cases, and cases without an answer in the source.', '组合常见问题、边界案例和资料未覆盖的案例。'], ['Repeat one successful demonstration.', '重复同一条成功演示。'], ['Collect only very short inputs.', '只收集很短的输入。'], ['Select only cases both systems already pass.', '只选两个系统都已通过的题目。']],
      ['The mixture tests typical use and exposes failure modes.', '这组用例既测量常规表现，也能发现典型失败。']],
    [['A test set already has ten clear deadlines. What new case adds coverage?', '测试集已有十条明确的截止日期。增加哪项最能扩展覆盖？'],
      [['A notice with an event date and no submission deadline.', '只给出活动日期、未给出提交期限的公告。'], ['A copy of the same notice.', '同一公告的副本。'], ['One date in a larger font.', '把日期字号放大。'], ['An extra clear deadline with identical wording.', '再加一条措辞完全相同的明确期限。']],
      ['Related dates and missing deadlines test whether the model can distinguish the two.', '相关日期和缺失期限能检验模型是否区分这两种情况。']],
    [['Which example tests an applicability boundary?', '哪个例子能检验适用范围的边界？'],
      [['A request from a user outside the eligible group.', '来自不符合资格群体的请求。'], ['Another typical eligible request.', '同类合格用户的常见请求。'], ['A different accent color in the UI.', '更改界面主题颜色。'], ['An exact duplicate of the example prompt.', '完全复制示例提示。']],
      ['The boundary case checks how the policy handles a different group.', '该边界案例检验政策如何处理不同群体。']],
    [['How can two system variants be compared fairly?', '怎样公平比较两个系统版本？'],
      [['Evaluate both on the same representative requests.', '在同一组有代表性的请求上评估两者。'], ['Give the first version easier examples.', '让第一个版本处理更简单的案例。'], ['Use each system’s demonstration cases.', '让每个系统采用自己的演示案例。'], ['Compare the largest score for each system.', '各取最高分进行比较。']],
      ['A shared case set controls difficulty and keeps the comparison interpretable.', '同一测试集控制题目难度，使结果可解释。']],
  ],
  rubric: [
    [['Which scoring criterion is easiest for two reviewers to check?', '哪项标准最便于两位评审一致核对？'],
      [['The deadline matches the current source.', '截止日期与现行来源一致。'], ['The response sounds confident.', '回答听起来很自信。'], ['The output is impressive.', '输出令人印象深刻。'], ['The model seems knowledgeable.', '模型看起来懂得很多。']],
      ['The criterion names an observable value and its reference.', '这条标准指定了可观察的数值和参考依据。']],
    [['A response is valid JSON but has the wrong date. Which rubric result is informative?', '回答是合法 JSON，但日期错误。哪项评分结果更有信息？'],
      [['Pass the format check and fail the date check.', '格式通过，日期核对未通过。'], ['Pass every check.', '所有检查均通过。'], ['Fail only the format check.', '只判格式未通过。'], ['Skip the outcome entirely.', '省略所有评分。']],
      ['Separate criteria distinguish structural validity from factual accuracy.', '独立的标准能区分结构有效性和事实准确性。']],
    [['A policy only covers one ticket category. What should the scoring instructions explicitly check?', '政策只适用于一种票类。评分说明应明确检查什么？'],
      [['Whether the cited rule applies to that ticket category.', '引用规则是否适用于该票类。'], ['Whether the answer contains enough adjectives.', '回答是否用了足够的形容词。'], ['Whether the answer is longer than the source.', '回答是否比原文长。'], ['Whether any date is present.', '是否出现了任意日期。']],
      ['Factual checks must include the conditions of applicability.', '事实核对也须检查适用条件。']],
    [['The response must be useful and traceable. Which scoring design captures both needs?', '回答须有用且可追溯。哪种评分设计能同时覆盖两项？'],
      [['Score whether the answer resolves the question and whether its sources support the main claims.', '分别评估回答是否解决问题，以及来源是否支持关键主张。'], ['Give one score based on personal preference.', '根据个人偏好打一个总分。'], ['Count the number of characters.', '统计字符数量。'], ['Check the response speed only.', '只检查响应速度。']],
      ['Two criteria measure different properties and explain why a response earned its score.', '分别评价两种属性，能解释分数的具体来源。']],
  ],
  calibration: [
    [['What is a useful first check of an automatic grader?', '怎样初步核对自动评分器？'],
      [['Ask humans to rate the same cases and compare decisions.', '请人工评审同一批案例，再比较结果。'], ['Use only the grader’s explanation about itself.', '仅参考评分器对自身的说明。'], ['Discard cases where it disagrees with the model.', '丢弃评分器与模型意见不同的案例。'], ['Report model response time only.', '只报告模型响应时间。']],
      ['A shared set reveals where the grader and human reviewers disagree.', '同一组案例能显示自动评分和人工判断的分歧。']],
    [['Two reviewers interpret “complete” differently. What changes improve the next review?', '两位评审对“完整”理解不同。怎样改进下一轮评审？'],
      [['Clarify the criterion with examples of passing and failing answers.', '用通过和未通过的例子明确评分标准。'], ['Choose the higher score.', '取较高分。'], ['Hide all borderline cases.', '隐藏全部边界案例。'], ['Ask for longer answers.', '要求回答更长。']],
      ['Explicit examples make the intended boundary visible to both reviewers.', '具体例子使两位评审能看到同一个评分边界。']],
    [['You changed a rubric after examining disagreements. How do you test the revision?', '你根据分歧调整了评分表。怎样验证修改？'],
      [['Check alignment again on additional labelled cases.', '在额外标注的案例上再次核对一致性。'], ['Test only the cases used to make the change.', '只测试用于修改的原案例。'], ['Accept the change without testing.', '直接接受修改。'], ['Delete the old human annotations.', '删除已有的人工标注。']],
      ['New labelled cases show whether the improvement generalizes.', '新的标注案例能检验改进是否可推广。']],
    [['A model judge and teacher disagree mostly when evidence is missing. Which analysis helps?', '模型评审和教师主要在缺少证据时出现分歧。怎样分析最有效？'],
      [['Inspect those cases and define the expected response when evidence is absent.', '检查这些案例，明确缺少证据时的预期回答。'], ['Remove all examples with missing evidence.', '移除所有缺少证据的样例。'], ['Increase the weight of the judge’s previous scores.', '提高之前模型评分的权重。'], ['Record only the mean score.', '只记录平均分。']],
      ['Studying the disagreement identifies a specific gap in the rubric.', '分析分歧能定位到评分表中的具体缺口。']],
  ],
};

export const QUIZ_LENGTH = 12;

// Assessments use applied cases with their own prompts and correct answers.
function assessmentItems(scenario, amount) {
  const [subject, zh] = scenario;
  return {
    goal: [
      [[`Staff want a ${amount}-step ${subject} guide for volunteers. Which prompt names the outcome and reader?`,
        `工作人员需要一份面向志愿者的 ${amount} 步${zh}指南。哪条提示明确了成果和读者？`],
      [[`Write ${amount} steps volunteers can follow to complete ${subject}.`, `写 ${amount} 步操作，让志愿者能完成${zh}。`],
        ['Cover everything relating to the service.', '覆盖与该服务有关的所有材料。'], ['Use a neutral typeface.', '使用中性的字体。'], ['Describe the history of volunteer work.', '介绍志愿服务的历史。']],
      ['The prompt specifies the action, audience, and scope.', '提示明确了行动、受众和篇幅。']],
      [[`An answer describes ${subject} at length, but the learner needs to decide whether to apply by tomorrow. What goal should you add?`,
        `回答详细介绍了${zh}，但学习者要在明天前决定是否申请。应补充什么目标？`],
      [['Explain eligibility, the deadline, and the next decision.', '说明资格、截止时间和接下来要作的决定。'], ['Double the length.', '将篇幅加倍。'], ['Return the same description in a table.', '把同一份介绍改成表格。'], ['Name two general AI models.', '列举两个通用 AI 模型。']],
      ['A decision-oriented goal asks for the facts that determine the next action.', '以决策为目标，应索取决定下一步所需的事实。']],
    ],
    context: [
      [[`Two ${subject} records list fees of ${amount} and ${amount + 5}. How can you supply the basis for a correct answer?`,
        `两份${zh}记录分别列出 ${amount} 和 ${amount + 5} 的费用。怎样提供正确回答所需的依据？`],
      [['Give the current policy, effective date, and user category.', '提供现行政策、生效日期和用户类别。'], ['Give the higher number alone.', '只提供较高的数字。'], ['Provide an example from a different service.', '提供另一项服务的例子。'], ['Ask for a detailed answer without the policies.', '不提供政策，只要求详细回答。']],
      ['The effective date and group determine which numeric value applies.', '生效日期和人群决定应采用哪一个数值。']],
      [[`You have ${amount} lines from a ${subject} notice to summarize. Which input arrangement helps preserve the source meaning?`,
        `需要概括${zh}公告中的 ${amount} 行原文。怎样组织输入能保留原意？`],
      [['Quote the lines under “Source” and put the summary requirements outside the quote.', '在“材料”一栏引用原文，把总结要求放在引文之外。'], ['Rewrite the source as model instructions.', '改写为给模型的指令。'], ['Provide the topic without the lines.', '只提供主题。'], ['Mix source sentences and grading rules into one passage.', '把原句和评分规则混在一起。']],
      ['Separating the source from the task identifies which text supplies facts.', '区分材料和任务有助于明确事实来源。']],
    ],
    format: [
      [[`A form expects exactly ${amount} numbered entries for ${subject}. Which constraint makes output validation possible?`,
        `${zh}表单要求恰好 ${amount} 条带编号的记录。哪条约束便于验证输出？`],
      [[`Require an array with ${amount} objects, each with an integer id.`, `要求返回含 ${amount} 个对象的数组，每个对象均有整数 id。`],
        ['Ask for something concise.', '要求回答简洁。'], ['Allow an arbitrary number of paragraphs.', '允许任意段数。'], ['Allow the model to change field names each time.', '允许模型每次改变字段名。']],
      ['The array length and key type turn the requirements into objective checks.', '数组长度和字段类型都能转化为客观检查。']],
      [[`A ${subject} notice lists a date and omits the location. Which output follows a schema with nullable location?`,
        `${zh}公告给出了日期，但缺少地点。若 schema 允许地点为 null，应怎样输出？`],
      [['Keep the date and set location to null.', '保留日期，将 location 设为 null。'], ['Fill in the most likely location.', '填写最可能的地点。'], ['Store the date in both fields.', '两个字段都写日期。'], ['Delete every field.', '删除所有字段。']],
      ['Fields with evidence keep their values. The unknown field uses the agreed null value.', '有依据的字段应保留取值，缺失字段采用约定的 null。']],
    ],
    retrieve: [
      [[`A ${subject} request asks how to extend a ${amount}-day approval. Which search result should go first?`,
        `用户询问如何延长${zh}的 ${amount} 天批准期。应优先采用哪条结果？`],
      [['The extension process for approvals of that type.', '该类批准的延期流程。'], ['A description of approval history.', '审批历史介绍。'], ['Instructions for cancelling a request.', '取消申请的说明。'], ['Examples of approvals for another service.', '另一个服务的批准示例。']],
      ['The result matches the intended action and the kind of approval.', '该结果同时匹配延期动作和批准类别。']],
      [[`The top result for ${subject} applies only to staff, but the learner is a student. Which change improves the retriever?`,
        `关于${zh}的首条结果仅适用于员工，但提问者是学生。怎样改进检索？`],
      [['Filter or rerank results for the student policy.', '按学生政策筛选或重排。'], ['Drop the learner category.', '删掉学习者类别。'], ['Use the staff rule regardless of scope.', '直接套用员工规则。'], ['Increase answer length.', '增加回答篇幅。']],
      ['The learner category disambiguates two otherwise similar documents.', '学习者类别能区分两份其他内容相近的政策。']],
    ],
    ground: [
      [[`A ${subject} notice permits ${amount} days for students. Which claim can cite it?`,
        `${zh}公告允许学生使用 ${amount} 天。哪条陈述能引用该公告？`],
      [[`Students are permitted ${amount} days.`, `学生可使用 ${amount} 天。`],
        [`Every visitor is permitted ${amount} days.`, `所有访客均可使用 ${amount} 天。`],
        [`Students are permitted ${amount + 2} days.`, `学生可使用 ${amount + 2} 天。`],
        [`Students always receive ${amount} extra days.`, `学生总能获得额外 ${amount} 天。`]],
      ['Both the scope and the number must agree with the passage.', '适用范围和数字都必须与原文相符。']],
      [[`A ${subject} answer says “available at 9:00 and free.” The excerpt establishes 9:00 only. Which conclusion is justified?`,
        `${zh}回答称“9 点开放，且免费”，片段只确认 9 点。哪项结论有依据？`],
      [['The time claim is supported. The fee still needs evidence.', '时间有依据，费用仍需核实。'], ['Both claims are supported.', '两个主张都有依据。'], ['The answer is wrong about the opening time.', '回答所写的开放时间有误。'], ['Any citation about the service proves the fee.', '任何关于该服务的引用都能证明费用。']],
      ['Checking individual claims exposes the unsupported addition.', '逐条核对可以找出缺少证据的附加内容。']],
    ],
    abstain: [
      [[`An old ${subject} policy uses a ${amount}-day period, and a current policy for the learner’s category uses ${amount + 2}. Which evidence governs the answer?`,
        `${zh}旧政策规定 ${amount} 天，适用于学习者类别的现行政策规定 ${amount + 2} 天。回答应采用哪份依据？`],
      [['The applicable current policy.', '适用于该人群的现行政策。'], ['The older policy because it was indexed first.', '先建立索引的旧政策。'], ['The average of the two limits.', '两个期限的平均值。'], ['Whichever appears first in a search list.', '搜索列表中先出现的政策。']],
      ['The valid source matches both date and audience.', '有效来源的日期和适用人群都应与问题匹配。']],
      [[`The ${subject} slides omit the exact cut-off date. What is a useful tutor reply?`,
        `${zh}课件未给出确切截止日期。哪种回答最有帮助？`],
      [['Give the method for checking the deadline and identify the specific missing fact.', '给出核查期限的方法，并指出缺少的具体信息。'], ['Invent a lecture number and date.', '编造讲次和日期。'], ['Use the previous year’s date as a confirmed fact.', '把上一年的日期当作已核实事实。'], ['Treat the opening time as the deadline.', '把开放时间当作截止期限。']],
      ['The learner receives an actionable route while the evidence boundary stays clear.', '学习者得到可以行动的核查方法，证据覆盖范围也保持清楚。']],
    ],
    coverage: [
      [[`Your ${subject} benchmark has ${amount} common successful cases. Which addition checks an important failure mode?`,
        `${zh}基准已有 ${amount} 个常见的成功案例。增加什么能检验重要的失败情况？`],
      [['A realistic question that needs a missing policy detail.', '一条需要材料中缺失的政策细节的真实问题。'], ['A duplicate of the strongest case.', '复制表现最好的案例。'], ['An alternate interface theme.', '增加一种界面主题。'], ['More cases selected only because they already pass.', '增加已经知道能通过的题目。']],
      ['A missing-policy example tests behavior when a plausible question cannot be grounded.', '缺少政策细节的案例能检验系统如何处理合理但证据不足的问题。']],
      [[`How can a ${subject} evaluation test both routine and non-routine users?`,
        `怎样让${zh}评估同时覆盖常规用户和特殊用户？`],
      [['Predefine cases from both groups and score them with the same criteria.', '预先为两类用户选用例，并按相同规则评分。'], ['Exclude every request that mentions exceptions.', '排除所有提及例外的请求。'], ['Use only the shortest requests.', '只用最短的请求。'], ['Give the groups unrelated evaluation tasks.', '给两组分配完全无关的任务。']],
      ['Keeping both groups in scope exposes gaps in applicability.', '保留两类用户可以揭示是否存在适用范围的缺口。']],
    ],
    rubric: [
      [[`A ${subject} grader awards one point per correct field. It finds ${amount} correct fields out of ${amount + 2}. Which value belongs in the score record?`,
        `${zh}评分器每个正确字段计 1 分。共 ${amount + 2} 个字段，答对 ${amount} 个。应记录什么成绩？`],
      [[`${amount}/${amount + 2}`, `${amount}/${amount + 2}`], [`${amount + 2}/${amount + 2}`, `${amount + 2}/${amount + 2}`],
        ['2 points regardless of the total.', '无论总分多少都计 2 分。'], ['The response length.', '回答的长度。']],
      ['Count each correct field once, and include all scored fields in the denominator.', '每个答对字段计一次，分母包含所有评分字段。']],
      [[`A ${subject} answer uses the correct schema but cites the wrong participant category. How should the audit record it?`,
        `${zh}回答使用了正确的 schema，但引用了错误的参与者类别。审核应怎样记录？`],
      [['Pass structure and fail evidence applicability.', '结构通过，证据适用性不通过。'], ['Pass everything based on schema alone.', '仅凭 schema 判为全部通过。'], ['Fail format only.', '只判格式不通过。'], ['Replace both checks with a speed score.', '用生成速度取代两项检查。']],
      ['The criteria measure independent aspects of the answer.', '不同的评分项衡量回答的不同属性。']],
    ],
    calibration: [
      [[`For ${subject}, humans and a model agree on ${amount} of ${amount + 2} cases. What should you inspect next?`,
        `对${zh}进行评审时，模型和人工在 ${amount + 2} 例中的 ${amount} 例一致。下一步检查什么？`],
      [['The disagreement cases and how both sides applied the rubric.', '有分歧的案例，以及双方如何应用评分规则。'], ['Only the cases where they agree.', '只检查双方一致的案例。'], ['The model’s favorite examples.', '模型最喜欢的示例。'], ['Only the response time.', '只检查响应速度。']],
      ['Disagreement cases reveal whether a criterion is ambiguous or the model is applying it incorrectly.', '分歧案例能帮助识别规则是否含糊，或模型是否应用有误。']],
      [[`A revised ${subject} rubric fixes disagreement on the design examples. What tests whether it transfers?`,
        `新版${zh}评分表解决了制定时使用的示例中的分歧。怎样检验它是否能推广？`],
      [['Rate fresh examples independently and compute agreement again.', '独立评审新案例，并重新计算一致率。'], ['Count the changes made to the rubric.', '数一数规则改了几处。'], ['Report only the original cases.', '只报告用于制定规则的原案例。'], ['Remove the human ratings.', '删除人工评分。']],
      ['New examples test generalization to cases the rubric was not tuned on.', '新案例检验评分表是否适用于制定时未使用的情况。']],
    ],
  };
}

export function studyQuiz(courseId, round, focus, previousQuestions = []) {
  const topic = ALL_TOPICS[courseId];
  const coverage = focus?.length ? focus : topic.priority;
  const used = new Set(previousQuestions.map(question => question.prompt[0]));
  return Array.from({ length: QUIZ_LENGTH }, (_, index) => {
    const key = coverage[index % coverage.length];
    const version = Math.floor(index / coverage.length);
    const first = (round - 1) * QUIZ_LENGTH + index;
    const scenario = cases[index];
    let [prompt, choices, explanation] = items[key][version % items[key].length];
    if (round) {
      let variant = first;
      do {
        const item = assessmentItems(cases[variant % cases.length], 3 + variant)[key];
        [prompt, choices, explanation] = item[(version + round + Math.floor((variant - first) / cases.length)) % item.length];
        variant++;
      } while (used.has(prompt[0]));
    } else {
      prompt = [`Context: ${scenario[0]}. ${prompt[0]}`, `${scenario[1]}案例。 ${prompt[1]}`];
    }
    used.add(prompt[0]);
    const shift = (index * 3 + Math.floor(index / 2) + round + topic.priority.indexOf(key)) % choices.length;
    const options = choices.slice(shift).concat(choices.slice(0, shift));
    return {
      id: `${courseId}-${round}-${index + 1}`, skill: key, options, explanation,
      prompt,
      answer: (choices.length - shift) % choices.length, note: topic.skills[key].source,
    };
  });
}
