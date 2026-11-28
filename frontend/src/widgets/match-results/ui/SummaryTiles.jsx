import { BoltIcon, ChartBarIcon, StarIcon, UsersIcon } from '@heroicons/react/24/outline';
import { formatNumber } from '@/shared/lib';
import { panel } from '@/shared/ui';
import { formatRating, playerName, summarise } from '../lib/stats';

/** A figure whose label and hint wrap rather than cut, two side by side on a phone. */
const Tile = ({ label, value, hint, icon: Icon }) => (
  <div className={`${panel.base} flex items-start gap-3 px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4`}>
    <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-content-muted sm:h-6 sm:w-6" />
    <dl className="min-w-0 flex-1">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-tight text-content tabular-nums">
        {value}
      </dd>
      {hint && <dd className="mt-0.5 text-xs leading-snug text-content-muted">{hint}</dd>}
    </dl>
  </div>
);

/**
 * The figures of an analysed match: players rated, events, highlights, average rating.
 * @param {Object} props
 * @param {Object} props.detail - The match detail: `{players, events}`
 */
export const SummaryTiles = ({ detail }) => {
  const summary = summarise(detail);
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Tile
        label="Players rated"
        value={formatNumber(summary.players)}
        hint="A card updated for each"
        icon={UsersIcon}
      />
      <Tile
        label="Events"
        value={formatNumber(summary.events)}
        hint="Placed in time and on the field"
        icon={BoltIcon}
      />
      <Tile
        label="Highlights"
        value={formatNumber(summary.highlights)}
        hint="The moments worth watching"
        icon={StarIcon}
      />
      <Tile
        label="Average rating"
        value={formatRating(summary.averageRating)}
        hint={
          summary.best
            ? `Out of 10. Best: ${playerName(summary.best.player)}, ${formatRating(summary.best.rating)}`
            : 'Out of 10'
        }
        icon={ChartBarIcon}
      />
    </div>
  );
};
