import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '@/entities/player';
import { tableStyles } from '@/shared/ui';
import { formatDelta, formatRating, formatStat, playerName } from '../lib/stats';

const deltaTone = delta => {
  if (delta > 0) return 'text-theme-success';
  if (delta < 0) return 'text-theme-error';
  return 'text-content-muted';
};

/**
 * The players of a match, best rating first: minutes, rating, the headline
 * statistics of the sport, and the card before and after.
 * @param {Object} props
 * @param {Array} props.rows - The players of the match detail
 * @param {Object} props.sport - The sport, for the statistics to show
 * @param {Object} props.club - The club, for the level its ratings are adjusted to
 */
export const PlayersTable = ({ rows, sport, club }) => {
  const navigate = useNavigate();
  const headline = (sport?.stats || []).filter(stat => stat.headline);
  const sorted = [...rows].sort((a, b) => b.rating - a.rating);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-content-secondary">
        Ratings are adjusted to the level of the league: {club.level}, x
        {Number(club.level_coef).toFixed(2)}
      </p>
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className={tableStyles.wrapper}>
          <table className={`${tableStyles.table} ${tableStyles.inPanel}`}>
            <thead className={tableStyles.thead}>
              <tr>
                <th className={tableStyles.th}>Player</th>
                {/* On a phone the minutes go under the name: the match rating stays in view. */}
                <th className={`${tableStyles.thRight} hidden sm:table-cell`}>Minutes</th>
                <th className={tableStyles.thRight}>
                  Match rating
                  <span className="ml-1 font-normal text-content-muted">/10</span>
                </th>
                {headline.map(stat => (
                  <th key={stat.key} className={tableStyles.thRight}>
                    {stat.label}
                  </th>
                ))}
                <th className={tableStyles.thRight}>
                  Card overall
                  <span className="ml-1 font-normal text-content-muted">/100</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(row => {
                const { player } = row;
                const adjusted = formatRating(row.rating);
                const raw = formatRating(row.raw_rating);
                return (
                  <tr
                    key={player.id}
                    className={`${tableStyles.row} cursor-pointer`}
                    onClick={() => navigate(`/players/${player.id}`)}
                  >
                    <td className={tableStyles.td}>
                      <div className="flex items-center gap-3">
                        <Avatar player={player} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={`/players/${player.id}`}
                            onClick={event => event.stopPropagation()}
                            className="block truncate font-medium text-content hover:text-theme-primary"
                          >
                            {playerName(player)}
                          </Link>
                          <span className="text-xs text-content-muted">
                            {player.position_label || player.position}
                            <span className="whitespace-nowrap sm:hidden">
                              {' '}
                              · {row.minutes}&apos;
                            </span>
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className={`${tableStyles.tdRight} hidden sm:table-cell`}>
                      {row.minutes}&apos;
                    </td>
                    <td className={`${tableStyles.tdRight} tabular-nums whitespace-nowrap`}>
                      {raw !== adjusted && (
                        <span className="mr-2 hidden text-xs text-content-muted sm:inline">
                          raw {raw}
                        </span>
                      )}
                      <span className="font-semibold text-content">{adjusted}</span>
                    </td>
                    {headline.map(stat => (
                      <td key={stat.key} className={`${tableStyles.tdRight} tabular-nums`}>
                        {formatStat(row.stats?.[stat.key], stat)}
                      </td>
                    ))}
                    <td className={`${tableStyles.tdRight} tabular-nums whitespace-nowrap`}>
                      {row.overall_before === null || row.overall_before === undefined ? (
                        <span className="text-content-muted">new</span>
                      ) : (
                        <span className="text-content-secondary">{row.overall_before}</span>
                      )}
                      <span className="mx-1.5 text-content-muted" aria-hidden="true">
                        &rarr;
                      </span>
                      <span className="font-semibold text-content">{row.overall_after}</span>
                      {row.delta !== null && row.delta !== undefined && (
                        <span className={`ml-2 text-xs font-semibold ${deltaTone(row.delta)}`}>
                          {formatDelta(row.delta)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!sorted.length && (
                <tr>
                  <td colSpan={4 + headline.length} className={tableStyles.empty}>
                    No player was rated in this match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
