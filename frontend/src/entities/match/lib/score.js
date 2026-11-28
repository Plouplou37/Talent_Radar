/** '3 - 1', the club's score first; '-' while the match is not analysed. */
export const scoreLine = match => {
  if (!match || match.score_for === null || match.score_for === undefined) return '-';
  return `${match.score_for} - ${match.score_against ?? 0}`;
};

/** 'win', 'draw' or 'loss' for the club; null while the match is not analysed. */
export const matchResult = match => {
  if (!match || match.score_for === null || match.score_for === undefined) return null;
  if (match.score_for > match.score_against) return 'win';
  if (match.score_for < match.score_against) return 'loss';
  return 'draw';
};
