export const SKILLS = {
  sorted: { label: 'Sorted inputs', note: 'Start with an array sorted in ascending order.' },
  eliminate: { label: 'Eliminating half', note: 'Use the comparison at the midpoint to decide which values can be ruled out.' },
  bounds: { label: 'Bounds and stopping', note: 'Update the inclusive search bounds until the interval is empty or the target is found.' },
  extension: { label: 'Missing-target challenge', note: 'Trace a complete search when the target falls between two array entries.' },
};

export const NOTES = [
  {
    id: 'BS-01',
    source: 'MIT OpenCourseWare · 6.100L',
    title: 'Why binary search needs order',
    url: 'https://ocw.mit.edu/courses/6-100l-introduction-to-cs-and-programming-using-python-fall-2022/pages/lecture-6-bisection-search/',
    body: 'Binary search can rule out a block of candidates because the values are sorted. A comparison is informative about other values on the same side. Unsorted input breaks that reasoning. Repeatedly shrinking the range gives logarithmic search time.',
  },
  {
    id: 'BS-02',
    source: 'University of Toronto · CSC110',
    title: 'The midpoint and the search range',
    url: 'https://www.cs.toronto.edu/~david/course-notes/csc110-111/18-sorting/01-sorting-intro.html',
    body: 'In an ascending array, every value at or to the left of mid is at most a[mid]. Every value at or to the right is at least a[mid]. With inclusive bounds, set lo = mid + 1 when target > a[mid], or hi = mid − 1 when target < a[mid]. A match ends the search.',
    convention: 'The source uses an exclusive right endpoint. LearnLoop uses an inclusive right endpoint.',
  },
  {
    id: 'BS-03',
    source: 'Cornell University · CS 2110',
    title: 'Termination and missing targets',
    url: 'https://courses.cis.cornell.edu/courses/cs2110/2026fa/lectures/lec05/',
    body: 'Each unsuccessful comparison must shrink the candidate range. In LearnLoop’s inclusive-bound variant, lo > hi means the range is empty. Return −1 when the target is absent. An empty array starts with hi = −1.',
    convention: 'The linked lecture covers the related insertion-point variant.',
  },
];

const question = (id, skill, prompt, options, answer, explanation, note) =>
  ({ id, skill, prompt, options, answer, explanation, note });

export const PRE = [
  question('pre-sort', 'sorted', 'Which array supports binary search as written?',
    ['[2, 9, 4, 12]', '[2, 4, 9, 12]', '[12, 9, 4, 2]', 'Any array with four values'], 1,
    'This implementation assumes an ascending array. Then a comparison safely rules out the values on one side.', 'BS-01'),
  question('pre-side', 'eliminate', 'In [3, 7, 11, 18, 24], the midpoint value is 11. Which values can you discard when looking for 18?',
    ['[18, 24]', '[11, 18, 24]', '[3, 7, 11]', 'Only [11]'], 2,
    'Since 18 > 11 and the array is sorted, every value through index 2 is too small.', 'BS-02'),
  question('pre-stop', 'bounds', 'With inclusive bounds, when can you conclude that a target is absent?',
    ['When lo is greater than hi', 'When lo first equals hi', 'When the target is smaller than the midpoint', 'After the first comparison'], 0,
    'If lo > hi, the candidate interval is empty. When lo = hi, one candidate remains.', 'BS-03'),
];

export const POST = [
  question('post-sort', 'sorted', 'Why could binary search miss the value 17 in [5, 17, 9, 22, 30]?',
    ['The array contains five values', 'The first value is too small', '17 appears before a smaller value', 'Binary search skips all odd values'], 2,
    'The array is unsorted. After comparing 17 with 9, the usual update removes a range that actually contains 17.', 'BS-01'),
  question('post-side', 'eliminate', 'In [4, 8, 12, 19, 27], you compare target 8 with midpoint value 12. What is the next inclusive range?',
    ['Indices 0 through 1', 'Indices 0 through 2', 'Indices 2 through 4', 'Indices 3 through 4'], 0,
    '8 < 12, so update hi to mid − 1 = 1. The remaining indices are 0 and 1.', 'BS-02'),
  question('post-stop', 'bounds', 'Only index 2 remains. It holds 20 and you are looking for 21. What happens after the comparison?',
    ['Return index 2', 'Set hi to 2 and compare again', 'Restart from the full array', 'Set lo to 3 and report that 21 is absent'], 3,
    '21 > 20 sets lo to 3. Since hi is still 2, the range is empty.', 'BS-03'),
];

export const PRACTICE = {
  sorted: question('practice-sort', 'sorted', 'Which property lets you use the midpoint comparison to discard a whole group of values?',
    ['Every value is positive', 'The array is sorted in ascending order', 'The array length is even', 'The values are equally spaced'], 1,
    'Ascending order guarantees that values to the left of the midpoint cannot be larger than it.', 'BS-01'),
  eliminate: question('practice-side', 'eliminate', 'In [2, 6, 10, 14, 20, 23, 28], the midpoint value is 14. Which range can still contain 23?',
    ['[2, 6, 10]', '[2, 6, 10, 14]', '[20, 23, 28]', '[14, 20, 23, 28]'], 2,
    '23 > 14, so advance lo past the midpoint. The first remaining value is 20.', 'BS-02'),
  bounds: question('practice-bounds', 'bounds', 'Target 9 and value 11 are compared at the last candidate, index 1. Before this comparison lo = hi = 1. What are the new bounds?',
    ['lo = 0, hi = 1', 'lo = 1, hi = 0', 'lo = 1, hi = 1', 'lo = 2, hi = 2'], 1,
    '9 < 11 sets hi to mid − 1 = 0. With lo = 1, the range is empty.', 'BS-03'),
  extension: question('practice-absent', 'bounds', 'Trace a search for 13 in [3, 8, 12, 16, 23]. What are (lo, hi) when the search stops?',
    ['(2, 2)', '(3, 3)', '(4, 3)', '(3, 2)'], 3,
    'The midpoint 12 leaves [16, 23]. Comparing to 16 then sets hi to 2 while lo remains 3.', 'BS-03'),
};

export const FOLLOW_UP = {
  sorted: question('follow-sort', 'sorted', 'In [2, 8, 5, 11, 16], the midpoint contains 5. Why is searching only to the right for 8 unsafe?',
    ['8 is already on the left of 5', 'The array length is odd', 'The target must be greater than 16', 'The midpoint has no index'], 0,
    'Because the values are unsorted, items to the left can be greater than the midpoint value.', 'BS-01'),
  eliminate: question('follow-side', 'eliminate', 'Target 6 is smaller than midpoint 12 at index 3. Which bound must change?',
    ['Set lo to 4', 'Set hi to 3', 'Set lo to 3', 'Set hi to 2'], 3,
    'A smaller target can only be to the left. Exclude the midpoint by setting hi to mid − 1.', 'BS-02'),
  bounds: question('follow-bounds', 'bounds', 'What are the initial inclusive bounds of an empty array?',
    ['lo = 0, hi = 0', 'lo = 0, hi = −1', 'lo = −1, hi = 0', 'lo = 1, hi = 1'], 1,
    'lo starts at 0 and hi at length − 1. The empty interval immediately satisfies lo > hi.', 'BS-03'),
  extension: question('follow-absent', 'bounds', 'Search for 17 in [4, 8, 12, 16, 20, 24, 28]. What is the last value you compare with 17?',
    ['12', '16', '20', '24'], 2,
    'The first comparison is 16, then 24. This leaves index 4, where 20 makes hi fall below lo.', 'BS-03'),
};

export const LESSONS = {
  sorted: {
    label: 'Check the input',
    explanation: 'First check that every value is in ascending order. This is what makes an entire side safe to discard after a single comparison.',
    hint: 'Look at the values that occur before the midpoint. What can you say about each of them?',
    note: 'BS-01',
  },
  eliminate: {
    label: 'Guided walkthrough',
    explanation: 'Follow one comparison at a time. If the target is greater than the midpoint value, the midpoint and everything to its left are too small.',
    hint: 'Which values can we safely ignore after seeing the midpoint?',
    note: 'BS-02',
  },
  bounds: {
    label: 'Trace the bounds',
    explanation: 'Keep track of the first and last remaining indices. When the lower bound passes the upper bound, every candidate has been ruled out.',
    hint: 'How many candidates remain when lo and hi are equal?',
    note: 'BS-03',
  },
  extension: {
    label: 'Edge-case challenge',
    explanation: 'Follow a search for an absent value. Record each comparison and explain how the final bounds show the search is finished.',
    hint: 'What happens if the target is missing from the array?',
    note: 'BS-03',
  },
};

export const WORKFLOW = [
  { name: 'Diagnose', description: 'Identify skill gaps', detail: 'Maps the diagnostic answers to three skills using a fixed answer rubric.' },
  { name: 'Plan', description: 'Choose the next activity', detail: 'Uses the skill evidence to assign a targeted practice activity or an edge-case challenge.' },
  { name: 'Tutor', description: 'Explain and guide', detail: 'Selects course notes and can generate a hint from the shared learner state and curated source excerpts.' },
  { name: 'Assess', description: 'Check understanding', detail: 'Grades practice and post-quiz answers against the same skill rubric.' },
  { name: 'Reflect', description: 'Update the learning profile', detail: 'Updates the next focus from recent answers and preserves the evidence from earlier attempts.' },
];

export function modeLabel(mode) {
  return mode === 'baseline' ? 'Single-LLM tutor' : 'Adaptive tutor';
}

export function traceBinarySearch(values, target) {
  let lo = 0;
  let hi = values.length - 1;
  const steps = [];
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    const value = values[mid];
    const comparison = Math.sign(target - value);
    steps.push({ lo, hi, mid, value, comparison });
    if (comparison === 0) return steps;
    if (comparison > 0) lo = mid + 1;
    else hi = mid - 1;
  }
  return [...steps, { lo, hi, mid: null, value: null, comparison: null }];
}
