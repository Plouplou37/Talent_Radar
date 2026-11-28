// The length of a brief the API accepts.
export const BRIEF_MIN = 3;
export const BRIEF_MAX = 500;

// Briefs a recruiter can start from: a click fills the box and runs it.
export const EXAMPLES = [
  'A tall pivot for handball who scores a lot',
  'A young striker with a big potential',
  'A rugby openside flanker who never stops tackling',
];

// The real steps of a search, in order. Only their timing is guessed: the
// answer comes in one piece, after 5 to 20 seconds.
export const STEPS = [
  { label: 'Reading your brief', hint: 'The model turns your words into filters', at: 0 },
  { label: 'Searching every card', hint: 'The filters run against every rated card', at: 3500 },
  { label: 'Ranking the best fits', hint: 'The model explains each pick', at: 8000 },
];

// The filters of Discover the AI may set, as the address keeps them.
export const FILTER_KEYS = [
  'sport',
  'position',
  'profile',
  'attrs',
  'region',
  'max_age',
  'min_overall',
  'sort',
];

/** The AI's filters as address values: nulls and empty values dropped. */
export const filterValues = filters =>
  Object.fromEntries(
    FILTER_KEYS.map(key => [key, filters?.[key]])
      .filter(([, value]) => value !== null && value !== undefined && value !== '')
      .map(([key, value]) => [key, String(value)])
  );
