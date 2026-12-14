const learningRules = {
  Diagnose: [
    ['Check the diagnostic choices against the fixed answer key and award one point per correct answer.', '逐题对照固定答案，每道正确答案计 1 分。'],
    ['Group incorrect choices by skill. Prioritize the lowest skill accuracy and use the learner’s goal to break ties.', '按技能汇总错题，优先处理正确率较低的技能。正确率相同时，优先处理学习者选定的目标。'],
  ],
  Plan: [
    ['Start with skills that have mistakes. A perfect diagnostic takes the learner to a challenge. The standard route covers all core skills.', '起始计划优先覆盖有错题的技能。诊断全对时安排进阶挑战，固定路线覆盖全部核心技能。'],
    ['Require the learner to confirm the plan. During remediation the missed skills stay in the plan, and the learner can edit the notes and chosen material.', '学习者确认后才进入讲解。复习轮锁定错题技能，目标备注和课件来源仍可编辑。'],
  ],
  Tutor: [
    ['Use the confirmed plan’s current skill, difficulty, notes, and selected material. Give a worked example or a boundary case for the chosen level.', '结合已确认计划的技能、难度、备注和课件来源，生成实例讲解或进阶边界案例。'],
    ['Start with the assigned slide pages or the matching excerpts from your selected files. Check quote IDs and wording against the excerpts before accepting model citations.', '先使用指定课件页或所选文件的匹配片段。采纳模型引文前，核对编号和原句。'],
    ['Complete the assigned reading or a generated lesson for every planned skill to unlock assessment.', '完成各项技能的课件精读或模型讲解后进入测评。'],
  ],
  Assess: [
    ['Score the new questions against the fixed answer key. Record correct answers and totals by skill.', '使用固定答案批改新题，逐技能记录答对数和题目总数。'],
    ['Build the first assessment from the topic’s core skills. Use the previous round’s missed skills for retests.', '首轮测评覆盖主题核心技能，复测题目针对上一轮答错的技能。'],
  ],
  Reflect: [
    ['Pass when correct answers ÷ total questions is at least 60%. A lower score returns the latest missed skills to Plan.', '答对数 ÷ 总题数达到 60% 即通过。低于 60% 时，将本轮错题技能交回计划。'],
    ['Save the starting point and each round. Carry forward the latest result for each tested skill.', '保存初始能力与每轮成绩，按技能保留最近一次测评结果。'],
  ],
  'Q&A': [
    ['Retrieve up to four candidate passages from the selected material. Use the course guide when a verified answer matches.', '先从选定资料中检索最多 4 个候选片段。命中已核对的参考答案时可直接采用。'],
    ['Check the response fields and match quoted text against the cited passage. When evidence is insufficient, request a model-knowledge answer and label it.', '检查回答字段，再用被引用片段校验引文。证据不足时，生成模型知识回答并标明来源。'],
    ['The source-sharing switch determines whether matching excerpts can be included in external API requests.', '课件分享开关决定匹配片段能否随外部 API 请求发送。'],
  ],
};

const archivedRules = {
  Diagnose: [['Score the original diagnostic against its fixed answer key and record the result by skill.', '按旧版诊断的固定答案评分，记录各技能结果。']],
  Plan: [['Select a lesson from the recorded skill gaps and goal. A fixed route uses the topic’s first core activity.', '根据已记录的技能缺口与目标选课。固定路线采用主题的首项核心活动。']],
  Tutor: [['Load the course note and guiding question associated with the selected lesson.', '载入指定练习对应的课程讲义和引导问题。']],
  Assess: [['Check practice, post-quiz, and follow-up answers against their fixed answer keys.', '对照固定答案核对练习、课后测验和跟进测验。']],
  Reflect: [['Update skill evidence using the latest checks and pass it to Plan for the next recommendation.', '依据最新作答更新各技能记录，并交给计划智能体生成后续建议。']],
};

export function rulesFor(agent, legacy) {
  return (legacy ? archivedRules[agent] : null) ?? learningRules[agent] ?? [];
}
