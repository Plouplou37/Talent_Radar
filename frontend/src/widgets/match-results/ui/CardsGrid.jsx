import { PlayerCard } from '@/entities/player';
import { Badge } from '@/shared/ui';
import { formatDelta, formatRating, tierOf } from '../lib/stats';
import './results.css';

/** The card as this match left it: the overall of the match, not today's. */
const cardOfMatch = row => {
  const { player } = row;
  if (!player.card) return player;
  return {
    ...player,
    card: {
      ...player.card,
      overall: row.overall_after,
      tier: tierOf(row.overall_after),
      delta: row.delta ?? 0,
    },
  };
};

const byChange = (a, b) => (b.delta ?? 0) - (a.delta ?? 0) || b.rating - a.rating;

/**
 * The cards a match updated, the biggest rises first. Each card counts up from
 * the rating it had before the match; under it, what moved and the rating of
 * the match.
 * @param {Object} props
 * @param {Array} props.rows - The players of the match detail
 * @param {Object} props.sport - The sport, for the names of the attributes
 */
export const CardsGrid = ({ rows, sport }) => {
  const abbreviations = Object.fromEntries(
    (sport?.attributes || []).map(attribute => [attribute.key, attribute.abbr])
  );
  const sorted = [...rows].sort(byChange);

  if (!sorted.length) {
    return (
      <p className="rounded-xl border border-border bg-surface px-4 py-10 text-center text-sm text-content-muted">
        This match updated no card.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap justify-center gap-x-6 gap-y-8 sm:justify-start">
      {sorted.map((row, index) => {
        const changes = Object.entries(row.attribute_delta || {}).filter(([, change]) => change);
        const fresh = row.overall_before === null || row.overall_before === undefined;
        return (
          <div
            key={row.player.id}
            className="card-reveal flex flex-col items-center gap-3"
            style={{ animationDelay: `${Math.min(index, 14) * 55}ms` }}
          >
            <PlayerCard
              player={cardOfMatch(row)}
              size="md"
              to={`/players/${row.player.id}`}
              animateFrom={row.overall_before ?? undefined}
              deltaOverride={row.delta ?? 0}
            />
            <div className="flex max-w-56 flex-col items-center gap-2">
              <div className="flex flex-wrap justify-center gap-1">
                {fresh && (
                  <Badge variant="brand" size="sm">
                    New card
                  </Badge>
                )}
                {changes.map(([key, change]) => (
                  <Badge key={key} variant={change > 0 ? 'success' : 'error'} size="sm">
                    {abbreviations[key] || key.toUpperCase()} {formatDelta(change)}
                  </Badge>
                ))}
                {!fresh && !changes.length && (
                  <span className="text-xs text-content-muted">No attribute moved</span>
                )}
              </div>
              <p className="text-xs text-content-secondary tabular-nums">
                Match rating{' '}
                <span className="font-semibold text-content">{formatRating(row.rating)}</span>
                <span className="text-content-muted"> · {row.minutes}&apos; played</span>
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
