import { BoltIcon, ChartBarIcon, StarIcon, UsersIcon } from '@heroicons/react/24/outline';
import { formatNumber } from '@/shared/lib';
import { StatTile } from '@/shared/ui';
import { formatRating, playerName, summarise } from '../lib/stats';

/**
 * The figures of an analysed match: players rated, events, highlights, average rating.
 * @param {Object} props
 * @param {Object} props.detail - The match detail: `{players, events}`
 */
export const SummaryTiles = ({ detail }) => {
  const summary = summarise(detail);
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatTile
        label="Players rated"
        value={formatNumber(summary.players)}
        hint="A card updated for each"
        icon={UsersIcon}
      />
      <StatTile
        label="Events"
        value={formatNumber(summary.events)}
        hint="Placed in time and on the field"
        icon={BoltIcon}
      />
      <StatTile
        label="Highlights"
        value={formatNumber(summary.highlights)}
        hint="The moments worth watching"
        icon={StarIcon}
      />
      <StatTile
        label="Average rating"
        value={formatRating(summary.averageRating)}
        hint={
          summary.best
            ? `Best: ${playerName(summary.best.player)}, ${formatRating(summary.best.rating)}`
            : undefined
        }
        icon={ChartBarIcon}
      />
    </div>
  );
};
