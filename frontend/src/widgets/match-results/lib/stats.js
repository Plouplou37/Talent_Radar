/** A statistic as it reads: '71.4%', '9.8 km', '3'. */
export const formatStat = (value, stat) => {
  if (value === null || value === undefined) return '-';
  const shown = Number.isInteger(value) ? String(value) : Number(value).toFixed(1);
  if (!stat?.unit) return shown;
  return stat.unit === '%' ? `${shown}%` : `${shown} ${stat.unit}`;
};

/** A rating out of 10, always with its decimal: 7 -> '7.0'. */
export const formatRating = value =>
  value === null || value === undefined ? '-' : Number(value).toFixed(1);

/** '+2', '-1', '0'. */
export const formatDelta = value => (value > 0 ? `+${value}` : String(value));

/** '3 - 1', or null while the match has no score. */
export const formatScore = match =>
  match.score_for === null || match.score_for === undefined
    ? null
    : `${match.score_for} - ${match.score_against}`;

/** won, drawn or lost; null while the match has no score. */
export const outcomeOf = match => {
  if (match.score_for === null || match.score_for === undefined) return null;
  if (match.score_for > match.score_against) return 'won';
  if (match.score_for < match.score_against) return 'lost';
  return 'drawn';
};

/** The name to show for a player: a recruiter without the package reads a code. */
export const playerName = player => player?.full_name || player?.code || 'Player';

// The tiers of a card (backend/app/engine/ratings.py).
const TIERS = [
  ['elite', 80],
  ['standout', 70],
  ['contender', 60],
];

export const tierOf = overall => {
  const found = TIERS.find(([, floor]) => overall >= floor);
  return found ? found[0] : 'prospect';
};

/** The figures of a match: players rated, events, highlights, average rating, best player. */
export const summarise = detail => {
  const players = detail.players || [];
  const events = detail.events || [];
  const best = players.reduce(
    (top, row) => (top === null || row.rating > top.rating ? row : top),
    null
  );
  return {
    players: players.length,
    events: events.length,
    highlights: events.filter(event => event.highlight).length,
    averageRating: players.length
      ? players.reduce((sum, row) => sum + row.rating, 0) / players.length
      : null,
    best,
  };
};
