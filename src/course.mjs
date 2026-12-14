import * as legacy from './legacy-course.mjs';

export const BUILT_IN_COURSE = {
  code: 'CDS703',
  title: 'Fundamentals of Generative AI',
};

const promptDocs = 'https://developers.openai.com/api/docs/guides/prompt-engineering';
const ragDocs = 'https://learn.microsoft.com/en-us/azure/foundry/concepts/retrieval-augmented-generation';
const evalDocs = 'https://developers.openai.com/api/docs/guides/evaluation-best-practices';

const note = (id, title, source, url, body, keywords) => ({ id, title, source, url, body, keywords });
const q = (id, skill, prompt, options, answer, explanation, note) => ({ id, skill, prompt, options, answer, explanation, note });
const skill = (label, note, source) => ({ label, note, source });
const activity = (label, explanation, hint, note) => ({ label, explanation, hint, note });

const prompts = {
  id: 'prompting',
  title: 'Prompt Design',
  description: 'Turn a vague request into a precise task with the right context and output format.',
  lab: 'Prompt studio',
  color: 'purple',
  priority: ['goal', 'context', 'format'],
  skills: {
    goal: skill('Task intent', 'State the task, audience, and conditions for a useful answer.', 'PD-01'),
    context: skill('Relevant context', 'Supply the input or evidence the model needs for the task.', 'PD-02'),
    format: skill('Output requirements', 'Describe the structure needed by the person or system using the output.', 'PD-03'),
    extension: skill('Prompt robustness', 'Try the same prompt on ambiguous, empty, and unexpected inputs.', 'PD-03'),
  },
  notes: [
    note('PD-01', 'Write an actionable task', 'OpenAI · Prompt engineering', promptDocs,
      'Give the model an explicit goal. Include the audience, the transformation to perform, and important constraints. If the task has exceptions, state how the model should handle them.',
      ['task', 'goal', 'intent', 'instruction', 'audience', 'constraint']),
    note('PD-02', 'Provide the right context', 'OpenAI · Prompt engineering', promptDocs,
      'Provide source text or examples when the model needs information specific to your task. Use clear headings or delimiters to distinguish instructions from the text that the model should process.',
      ['context', 'example', 'source', 'input', 'delimiter', 'evidence']),
    note('PD-03', 'Specify and test the output', 'OpenAI · Model optimization', 'https://developers.openai.com/api/docs/guides/model-optimization',
      'Define what a successful output looks like. Specify key fields or formatting when another system consumes the result. Try representative cases and check whether requirements still hold when the input becomes more difficult.',
      ['format', 'json', 'field', 'output', 'test', 'schema', 'edge case']),
  ],
  pre: [
    q('pd-pre-goal', 'goal', 'Which instruction gives the clearest task for a student-facing email?',
      ['Write something about enrolment.', 'Write a 100-word enrolment reminder for first-year students and state the deadline.', 'Write a useful answer.', 'Use a friendly tone.'], 1,
      'This instruction specifies a deliverable, who will read it, and the information to include.', 'PD-01'),
    q('pd-pre-context', 'context', 'You need a summary of today’s lab announcement. What should you supply?',
      ['The text of the announcement', 'The name of the model', 'The temperature setting only', 'An example about an unrelated course'], 0,
      'The actual announcement supplies the facts required for the summary.', 'PD-02'),
    q('pd-pre-format', 'format', 'A form expects keys named title and deadline. Which instruction will help?',
      ['Write a detailed paragraph.', 'Keep it helpful.', 'Use a strong argument.', 'Return a JSON object with the keys title and deadline.'], 3,
      'The format instruction specifies the object fields needed by the form.', 'PD-03'),
  ],
  post: [
    q('pd-post-goal', 'goal', 'Which instruction would produce the most useful lab handout for beginners?',
      ['Make a nice handout.', 'Talk about everything in the syllabus.', 'Write five steps for first-year students to submit a notebook, with any prerequisite noted.', 'Use markdown wherever possible.'], 2,
      'The goal defines the audience, task, and required procedure.', 'PD-01'),
    q('pd-post-context', 'context', 'You want to draft a reply based on an event’s updated cancellation policy. What belongs in the prompt?',
      ['The policy excerpt and the question to answer', 'Only the event name', 'A list of model capabilities', 'A review of a different event'], 0,
      'The policy provides the conditions that support a correct case-specific answer.', 'PD-02'),
    q('pd-post-format', 'format', 'An automation displays two lines titled Date and Location. Which requirement best fits?',
      ['Include lots of detail.', 'Answer naturally.', 'Use a list of any length.', 'Return exactly two lines labelled Date and Location.'], 3,
      'The required labels and line count make this output more predictable for the automation.', 'PD-03'),
  ],
  practice: {
    goal: q('pd-pr-goal', 'goal', 'Which addition turns “Help with the workshop” into an actionable prompt?',
      ['Use any style.', 'Write a three-bullet preparation checklist for students attending their first AI workshop.', 'Make it interesting.', 'You are an expert.'], 1,
      'The revision describes who the output is for, what to make, and how much detail to include.', 'PD-01'),
    context: q('pd-pr-context', 'context', 'A new prompt is going to extract dates from a course notice. How should the notice be included?',
      ['Place it under a separate heading such as Source notice.', 'Replace the notice with an unrelated example.', 'Provide the notice title only.', 'State that the assistant can recall any notice.'], 0,
      'A clear source section makes the text to process distinct from the instructions.', 'PD-02'),
    format: q('pd-pr-format', 'format', 'A class dashboard parses a deadline field. Which missing-data rule is safest?',
      ['Leave the field out whenever the date feels difficult.', 'Fill it with a plausible future date.', 'Set deadline to null when the source gives no date.', 'Translate the whole notice into a paragraph.'], 2,
      'A defined null value distinguishes absent evidence from an extracted date.', 'PD-03'),
    extension: q('pd-pr-edge', 'format', 'Your extraction prompt works on notices with dates. Which next test would reveal a useful gap?',
      ['Run the same notice many times.', 'Use an empty notice and check the rule for a missing deadline.', 'Only change the title’s font.', 'Add more irrelevant source text to every test.'], 1,
      'An empty notice directly tests the expected behavior when the date is missing.', 'PD-03'),
  },
  followup: {
    goal: q('pd-f-goal', 'goal', 'What turns “summarise this” into a clearer student task?',
      ['Send feedback eventually.', 'Use bullet points if desired.', 'Give new students two key actions they can take this week.', 'Make it sound impressive.'], 2, 'An explicit audience and action-oriented deliverable give the model a target.', 'PD-01'),
    context: q('pd-f-context', 'context', 'How should you supply a grading rubric and an essay in the same prompt?',
      ['Combine them into an unlabeled paragraph.', 'Label the rubric and essay as separate sections.', 'Replace the essay with its file name.', 'Put both in the output instructions.'], 1, 'Separate sections help distinguish the scoring criteria from the work to score.', 'PD-02'),
    format: q('pd-f-format', 'format', 'How could you make a two-field output easy to check?',
      ['Require zero free-text fields.', 'Ask for brevity only.', 'Use an open-ended paragraph.', 'Specify the two field names and which values they accept.'], 3, 'Field names and allowed values make the output checkable.', 'PD-03'),
    extension: q('pd-f-edge', 'format', 'A prompt fills the deadline even when it is absent. Which revision targets the problem?',
      ['Explicitly return null when the notice provides no deadline.', 'Ask for a more enthusiastic tone.', 'Ask for a longer explanation.', 'Remove the entire evidence section.'], 0, 'An explicit exception rule addresses the observed failure.', 'PD-03'),
  },
  lessons: {
    goal: activity('Clarify the goal', 'Compare a vague request with one that specifies the task and audience. Keep the same source text while changing the instruction.', 'What should a new student be able to do after reading the output?', 'PD-01'),
    context: activity('Separate instructions from context', 'Place the source notice in its own part of the prompt. Compare what the model can use before and after the context is included.', 'Which facts in this task must come from the notice?', 'PD-02'),
    format: activity('Make the output checkable', 'Add explicit fields and a rule for missing information. See how each requirement changes the expected answer.', 'How should the model represent a field that the source never mentions?', 'PD-03'),
    extension: activity('Test a prompt on missing data', 'Use the same extraction prompt on a complete notice and a notice without a date. Check what the reader receives in both cases.', 'Which single test would reveal an invented date?', 'PD-03'),
  },
};

const grounding = {
  id: 'grounding',
  title: 'Grounding & RAG',
  description: 'Retrieve relevant passages, support claims with evidence, and handle missing information.',
  lab: 'Retrieval lab',
  color: 'mint',
  priority: ['retrieve', 'ground', 'abstain'],
  skills: {
    retrieve: skill('Relevant retrieval', 'Select the passage that directly addresses the user’s question.', 'RG-01'),
    ground: skill('Claim–evidence match', 'Check each factual claim against the source it cites.', 'RG-02'),
    abstain: skill('Insufficient evidence', 'State what the supplied material supports and identify what remains unknown.', 'RG-03'),
    extension: skill('Conflicting evidence', 'Compare the scope and dates of two passages before using either to answer.', 'RG-03'),
  },
  notes: [
    note('RG-01', 'Retrieve before generating', 'Lewis et al. · NeurIPS 2020', 'https://proceedings.neurips.cc/paper_files/paper/2020/hash/6b493230205f780e1bc26945df7481e5-Abstract.html',
      'Retrieval-augmented generation brings external passages into the generation task. The retrieved passage should address the question. A model cannot use a relevant passage it never receives.',
      ['retriev', 'passage', 'query', 'search', 'index', 'document', 'keyword']),
    note('RG-02', 'Check claims against the source', 'Microsoft Learn · RAG and indexes', ragDocs,
      'Grounding data gives a model material to draw on for an answer. Cite the passage that directly supports a claim and check whether its text actually entails the claim. A citation is a pointer for verification.',
      ['ground', 'claim', 'cite', 'citation', 'support', 'evidence']),
    note('RG-03', 'Handle gaps and conflicts', 'Microsoft Learn · RAG evaluation', 'https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/rag/rag-llm-evaluation-phase',
      'Check whether the retrieved context is sufficient for the complete answer. If it leaves a critical fact open, name the missing detail or ask for clarification. When passages conflict, check their scope and dates before selecting one.',
      ['missing', 'insufficient', 'conflict', 'unanswer', 'unknown', 'scope', 'gap', 'current', 'date']),
  ],
  pre: [
    q('rg-pre-retrieve', 'retrieve', 'A student asks whether laptops can be borrowed overnight. Which passage should the system retrieve first?',
      ['The exam schedule', 'The laptop lending policy', 'The campus café menu', 'The library printer guide'], 1,
      'It directly addresses the item and the borrowing period.', 'RG-01'),
    q('rg-pre-ground', 'ground', 'A source says equipment can be returned on weekdays. Which claim does it support?',
      ['Returns are accepted 24/7.', 'Saturday returns are guaranteed.', 'The library accepts returns on weekdays.', 'Any item can be mailed back.'], 2,
      'The claim matches the evidence and adds no hours or exceptions.', 'RG-02'),
    q('rg-pre-abstain', 'abstain', 'The retrieved policy gives opening hours but says nothing about late fees. What should the tutor do?',
      ['State that the retrieved policy does not specify the fee.', 'Guess a typical fee.', 'Say there is never a fee.', 'Repeat the opening hours as the fee.'], 0,
      'The available passage is insufficient to answer the fee question.', 'RG-03'),
  ],
  post: [
    q('rg-post-retrieve', 'retrieve', 'A visitor asks how to renew a book. Which passage is most directly relevant?',
      ['Room booking limits', 'Printer locations', 'Wi-Fi setup', 'Renewal rules and the online account menu'], 3,
      'The renewal rules and account instructions name the actual process.', 'RG-01'),
    q('rg-post-ground', 'ground', 'A notice says that workshops require registration. Which answer is supported?',
      ['Workshop participants need to register.', 'Registering is free for everyone.', 'The workshop is cancelled.', 'Registration is optional on Friday.'], 0,
      'Only the first answer repeats the supported requirement without adding facts.', 'RG-02'),
    q('rg-post-abstain', 'abstain', 'The source describes in-person check-in. It omits the policy for online participants. How should the system answer an online attendee?',
      ['Use the in-person rule for everyone.', 'Tell them no check-in is needed.', 'Explain that the material covers in-person check-in and leaves the online rule open.', 'Cite the source for an online deadline.'], 2,
      'The answer distinguishes the covered case from the unanswered question.', 'RG-03'),
  ],
  practice: {
    retrieve: q('rg-pr-retrieve', 'retrieve', 'Which result best answers “When can I return a borrowed camera?”',
      ['Camera model comparison', 'Weekend photography workshop', 'Equipment desk return hours', 'Printing costs'], 2,
      'The return-hours passage matches the action and the object.', 'RG-01'),
    ground: q('rg-pr-ground', 'ground', 'The source permits students to borrow a camera for one day. Which answer is grounded?',
      ['Anyone can keep a camera for a week.', 'Students can borrow a camera for one day.', 'Laptops are loaned for a day.', 'All camera loans are free.'], 1,
      'The answer preserves the type of equipment, group, and duration in the source.', 'RG-02'),
    abstain: q('rg-pr-abstain', 'abstain', 'A policy describes a weekday service. A student asks about public holiday access. What is the appropriate response?',
      ['Say the service is always open.', 'Assume holidays follow the weekday schedule.', 'Give directions to the desk.', 'Explain the policy does not establish holiday hours and suggest checking the holiday notice.'], 3,
      'The question requires information outside the supplied policy.', 'RG-03'),
    extension: q('rg-pr-conflict', 'abstain', 'An old page says loans are three days. A current notice applies two-day loans to your program. Which evidence should guide an answer?',
      ['The current notice for that program', 'The old page because it appears first', 'A guess between three and two days', 'Neither date nor program matters'], 0,
      'The current notice matches both the requested program and the relevant period.', 'RG-03'),
  },
  followup: {
    retrieve: q('rg-f-retrieve', 'retrieve', 'Which query terms help retrieve the right paragraph for “Can I extend a camera loan?”',
      ['Campus, student, services', 'Library, facilities, everyone', 'Camera loan, extension, renewal', 'Answers, documents, information'], 2, 'The terms describe the object and requested action.', 'RG-01'),
    ground: q('rg-f-ground', 'ground', 'A source lists a $5 fee for damaged book covers. Can you cite it for the fee on lost books?',
      ['Yes, both cases involve books.', 'No, the passage covers damaged covers only.', 'Yes, if the title contains “fees”.', 'Yes, all library fees are the same.'], 1, 'The cited passage must cover the specific claim.', 'RG-02'),
    abstain: q('rg-f-abstain', 'abstain', 'The answer needs a building access code. The sources list building hours only. What should the system say?',
      ['The retrieved sources give hours, and they leave the access code unspecified.', 'The hours double as the access code.', 'Use the first four digits of the opening time.', 'Any code probably works.'], 0, 'State the missing detail instead of fabricating it.', 'RG-03'),
    extension: q('rg-f-conflict', 'abstain', 'Two current passages give different hours for two campuses. The question omits the campus. What should happen first?',
      ['Pick the longer opening time.', 'Average the two schedules.', 'Treat the first result as universal.', 'Ask which campus the learner means.'], 3, 'The campus identifies the scope needed to choose the right passage.', 'RG-03'),
  },
  lessons: {
    retrieve: activity('Find the evidence first', 'Inspect several plausible results for a student question. Select the passage that covers its topic and requested detail.', 'What exact detail in the question should the passage contain?', 'RG-01'),
    ground: activity('Match the claim to the source', 'Compare an answer with its retrieved passage. Check whether the hours, item, and people described in the claim match what the passage says.', 'Which words in the source support the answer’s central claim?', 'RG-02'),
    abstain: activity('Detect an evidence gap', 'Switch the query to a question the corpus does not fully cover. Practise explaining which detail is unavailable and what source would help.', 'What should a tutor say when its material leaves one key fact open?', 'RG-03'),
    extension: activity('Resolve two conflicting passages', 'Compare a current campus procedure with an older notice. Trace which scope and date should determine the answer.', 'Which source should win when the other document is older or covers a different group?', 'RG-03'),
  },
};

const evaluation = {
  id: 'evaluation',
  title: 'Model Evaluation',
  description: 'Build representative cases, write a grading rubric, and verify scoring with people.',
  lab: 'Rubric lab',
  color: 'blue',
  priority: ['coverage', 'rubric', 'calibration'],
  skills: {
    coverage: skill('Test case coverage', 'Include common requests, boundaries, and cases where evidence is absent.', 'EV-01'),
    rubric: skill('Scoring criteria', 'Use checkable criteria tied to the task and apply them consistently.', 'EV-02'),
    calibration: skill('Human calibration', 'Check automated scores against a sample of human judgments.', 'EV-03'),
    extension: skill('Fair comparisons', 'Keep the test cases and criteria stable when comparing two system versions.', 'EV-01'),
  },
  notes: [
    note('EV-01', 'Choose representative cases', 'OpenAI · Evaluation best practices', evalDocs,
      'Create tests that reflect the requests the system will see. Cover normal inputs, ambiguous or edge cases, and cases the system should decline. Compare system variants using the same cases and scoring method.',
      ['case', 'test', 'sample', 'coverage', 'comparison', 'baseline', 'representative', 'boundary']),
    note('EV-02', 'Write a checkable rubric', 'OpenAI · Evaluation best practices', evalDocs,
      'Score responses on concrete criteria that match the task, such as required fields or factual support. Use an appropriate check for each criterion. Keep the instructions consistent across model variants.',
      ['criteria', 'criterion', 'rubric', 'score', 'scoring', 'accuracy', 'format', 'pass']),
    note('EV-03', 'Calibrate against human judgments', 'OpenAI · Evaluation best practices', evalDocs,
      'Compare automatic scores with human judgments on a sample. Examine disagreements, especially on difficult cases. Clarify ambiguous categories and check the revised rubric on additional examples.',
      ['human', 'calibrat', 'judge', 'judgment', 'agreement', 'disagreement', 'review']),
  ],
  pre: [
    q('ev-pre-cases', 'coverage', 'Which dataset gives a better first test of a campus FAQ assistant?',
      ['One example repeated 30 times', 'A mix of normal questions, ambiguous requests, and questions the sources cannot answer', 'Only the questions it answered well in a demo', 'A set of unrelated arithmetic problems'], 1,
      'The mix covers ordinary use and situations likely to expose failure.', 'EV-01'),
    q('ev-pre-rubric', 'rubric', 'Which rubric item can two reviewers apply most consistently?',
      ['The answer’s deadline matches the source.', 'The answer feels nice.', 'The style is impressive.', 'The model seems smart.'], 0,
      'A deadline match is concrete and can be checked against supplied evidence.', 'EV-02'),
    q('ev-pre-calibrate', 'calibration', 'What is a useful first check of an automated grader?',
      ['Treat every score as reliable.', 'Remove the cases where it disagrees with the model.', 'Compare the grader’s ratings with human ratings on the same examples.', 'Switch to a longer response format.'], 2,
      'Scoring the same sample with both methods reveals where the automated grader differs.', 'EV-03'),
  ],
  post: [
    q('ev-post-cases', 'coverage', 'You evaluate a tool that extracts course deadlines. Which example adds boundary coverage?',
      ['A copy of the same course notice', 'A second copy with extra spacing', 'Another clearly stated deadline', 'A notice that lists a date for an event but no submission deadline'], 3,
      'It tests whether the model can distinguish related dates from a missing deadline.', 'EV-01'),
    q('ev-post-rubric', 'rubric', 'Which is a concrete criterion for a model that produces a short JSON record?',
      ['The record contains the required name and date fields.', 'The response is engaging.', 'The output has personality.', 'The model is convincing.'], 0,
      'Presence of specified fields is objective and directly relevant to the task.', 'EV-02'),
    q('ev-post-calibrate', 'calibration', 'An automated judge marks grounded refusals wrong, but teachers mark them correct. What should the team do?',
      ['Remove all refusals from the evaluation.', 'Review the disagreements and add a precise criterion for insufficient evidence.', 'Include the automated grades without review.', 'Change all grades to correct.'], 1,
      'The two sets of grades expose an ambiguous or missing expectation in the rubric.', 'EV-03'),
  ],
  practice: {
    coverage: q('ev-pr-cases', 'coverage', 'A helpdesk dataset includes 20 straightforward password-reset requests. What would increase useful coverage?',
      ['20 exact duplicates', 'Questions with incomplete identity details or unsupported account types', '20 more copies marked difficult', 'Queries about a different industry'], 1,
      'Plausible boundary cases test decisions the system needs to get right.', 'EV-01'),
    rubric: q('ev-pr-rubric', 'rubric', 'Which check should a travel FAQ reviewer apply to a quoted cancellation date?',
      ['Count the adjectives.', 'Measure the number of lines.', 'Verify the date against the cited policy for that ticket type.', 'Check whether the response sounds confident.'], 2,
      'The check verifies both factual content and applicable scope.', 'EV-02'),
    calibration: q('ev-pr-calibrate', 'calibration', 'Two reviewers disagree on a borderline item. How should you use that information?',
      ['Discuss the conflicting interpretations and revise the rubric with an example.', 'Select the larger score automatically.', 'Hide the item from every future review.', 'Ask for a longer answer.'], 0,
      'The disagreement is evidence about how well-defined the rubric is.', 'EV-03'),
    extension: q('ev-pr-fair', 'coverage', 'Version A was tested on routine questions and B on difficult questions. What would support a fair comparison?',
      ['Choose the higher score.', 'Ask each team to pick the examples it likes.', 'Report the scores as directly comparable.', 'Run both versions on the same representative cases and apply the same rubric.'], 3,
      'Holding the evaluation cases and scoring rules constant makes differences interpretable.', 'EV-01'),
  },
  followup: {
    coverage: q('ev-f-cases', 'coverage', 'A tutor must answer only from notes. Which test checks that requirement?',
      ['A question whose answer is absent from the notes', 'Two copies of a question with an explicit answer', 'A longer prompt with the same answer', 'A different colour in the interface'], 0, 'This case directly tests the tutor’s response when support is missing.', 'EV-01'),
    rubric: q('ev-f-rubric', 'rubric', 'A submission response is properly formatted but gives the wrong deadline. What should the rubric record?',
      ['Pass every criterion.', 'Fail only the format check.', 'Pass format and fail the factual deadline check.', 'Ignore both checks.'], 2, 'Distinct criteria reveal both the strength and the error.', 'EV-02'),
    calibration: q('ev-f-calibrate', 'calibration', 'You revised a rubric using examples where the judge disagreed with humans. What should you do next?',
      ['Check agreement on additional labelled examples.', 'Report only the revised examples.', 'Assume the issue is resolved in production.', 'Discard the human scores.'], 0, 'Additional cases help check whether the improvement transfers.', 'EV-03'),
    extension: q('ev-f-fair', 'coverage', 'You want to test one change in a prompt. Which design isolates it better?',
      ['Change the model, dataset, and prompt.', 'Choose a different rubric for each prompt.', 'Use the same model, examples, and scoring for both prompts.', 'Score the new prompt only.'], 2, 'Common conditions make the prompt change the factor under comparison.', 'EV-01'),
  },
  lessons: {
    coverage: activity('Build a representative test set', 'Choose typical, boundary, and missing-information cases for the same assistant. See which failure classes an easy-only test set misses.', 'Which kind of case should you add to learn something new about the assistant?', 'EV-01'),
    rubric: activity('Score against an explicit rubric', 'Apply format, factual support, and completeness checks to two answers. Inspect how a narrow rubric can miss a real error.', 'How could two reviewers independently check that an answer is supported?', 'EV-02'),
    calibration: activity('Resolve a grading disagreement', 'Compare an automatic rating with a human review. Decide what evidence or rubric change would make the next review clearer.', 'What does the disagreement reveal about the rubric?', 'EV-03'),
    extension: activity('Compare two systems fairly', 'Score two model responses using the same case and criterion set, then test both with a boundary example.', 'Which inputs and settings need to match before you compare the scores?', 'EV-01'),
  },
};

const archived = {
  id: 'binary', title: 'Binary Search', description: 'Archived introductory programming topic.', color: 'purple',
  lab: 'Binary search trace', priority: ['eliminate', 'sorted', 'bounds'],
  skills: legacy.SKILLS, notes: legacy.NOTES, pre: legacy.PRE, post: legacy.POST,
  practice: legacy.PRACTICE, followup: legacy.FOLLOW_UP, lessons: legacy.LESSONS,
};

export const TOPICS = [prompts, grounding, evaluation];
export const DEFAULT_TOPIC = prompts.id;
export const ALL_TOPICS = Object.fromEntries([...TOPICS, archived].map(topic => [topic.id, topic]));
export const ALL_NOTES = Object.values(ALL_TOPICS).flatMap(topic => topic.notes);

export function courseFor(record) {
  const id = record?.courseId ?? 'binary';
  return Object.hasOwn(ALL_TOPICS, id) ? ALL_TOPICS[id] : undefined;
}

export const WORKFLOW = [
  { name: 'Diagnose', description: 'Identify gaps', detail: 'Checks diagnostic answers against skill-specific rubrics and records exactly which concepts need practice.', tool: 'Quiz rubric' },
  { name: 'Plan', description: 'Choose a path', detail: 'Routes the next activity using skill evidence and the learner’s goal. It offers a challenge when the prerequisite checks pass.', tool: 'Activity selection' },
  { name: 'Tutor', description: 'Teach with evidence', detail: 'Retrieves relevant course excerpts. With the local model active, it uses the selected lesson and learner evidence to generate coaching.', tool: 'Course notes and local model' },
  { name: 'Assess', description: 'Check new answers', detail: 'Scores practice, post-quiz, and follow-up answers with a stable rubric and passes the evidence to Reflect.', tool: 'Quiz rubric' },
  { name: 'Reflect', description: 'Update the learner profile', detail: 'Updates skill evidence from the latest attempt. It passes new findings back to Plan so the next task can target the remaining gap.', tool: 'Learner profile' },
];

export const ASK_AGENT = {
  name: 'Q&A',
  description: 'Answer questions during practice',
  detail: 'Searches the selected course files, checks whether passages support the answer, and uses model knowledge when the source does not cover the question.',
  tool: 'Course retrieval and model knowledge',
};

export function modeLabel(mode) {
  return mode === 'baseline' ? 'Standard tutor' : 'Adaptive tutor';
}
