import { FilmIcon } from '@heroicons/react/24/outline';
import { Link, useNavigate } from 'react-router-dom';
import { ClubCrest } from '@/entities/club';
import { MatchStatusBadge } from '@/entities/match';
import { formatDate, formatNumber } from '@/shared/lib';
import { tableStyles } from '@/shared/ui';
import { formatScore, outcomeOf } from '../lib/stats';

const OUTCOME_DOT = {
  won: 'bg-theme-success',
  drawn: 'bg-content-muted',
  lost: 'bg-theme-error',
};

/**
 * A list of matches, most recent first as the API gives them. A row opens the match.
 * The match reads from the club's side: "vs X" at home, "at X" away, its score too.
 * @param {Object} props
 * @param {Array} props.matches - Match views (with `events`, their count)
 * @param {boolean} props.showClub - A column for the club (lists across clubs)
 * @param {string} props.empty - What to say when there is none
 */
export const MatchesTable = ({ matches, showClub = true, empty = 'No match yet.' }) => {
  const navigate = useNavigate();

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className={tableStyles.wrapper}>
        <table className={`${tableStyles.table} ${tableStyles.inPanel}`}>
          <thead className={tableStyles.thead}>
            <tr>
              <th className={tableStyles.th}>Date</th>
              {showClub && <th className={tableStyles.th}>Club</th>}
              <th className={tableStyles.th}>Match</th>
              <th className={tableStyles.thCenter}>Score</th>
              <th className={tableStyles.th}>Status</th>
              <th className={tableStyles.thRight}>Events</th>
              <th className={tableStyles.th}>Footage</th>
            </tr>
          </thead>
          <tbody>
            {matches.map(match => {
              const score = formatScore(match);
              const outcome = outcomeOf(match);
              return (
                <tr
                  key={match.id}
                  className={`${tableStyles.row} cursor-pointer`}
                  onClick={() => navigate(`/matches/${match.id}`)}
                >
                  <td className={`${tableStyles.td} whitespace-nowrap tabular-nums`}>
                    {formatDate(match.date)}
                  </td>
                  {showClub && (
                    <td className={tableStyles.td}>
                      <div className="flex items-center gap-2.5">
                        <ClubCrest club={match.club} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-content">{match.club.name}</p>
                          <p className="text-xs text-content-muted">{match.sport_name}</p>
                        </div>
                      </div>
                    </td>
                  )}
                  <td className={tableStyles.td}>
                    <Link
                      to={`/matches/${match.id}`}
                      onClick={event => event.stopPropagation()}
                      className="font-medium text-content hover:text-theme-primary"
                    >
                      {match.home ? 'vs' : 'at'} {match.opponent}
                    </Link>
                    <p className="text-xs text-content-muted">{match.competition}</p>
                  </td>
                  <td className={`${tableStyles.tdCenter} whitespace-nowrap`}>
                    {score ? (
                      <span className="inline-flex items-center gap-2 font-semibold text-content tabular-nums">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${OUTCOME_DOT[outcome] || ''}`}
                          title={outcome || undefined}
                          aria-hidden="true"
                        />
                        {score}
                      </span>
                    ) : (
                      <span className="text-content-muted">-</span>
                    )}
                  </td>
                  <td className={tableStyles.td}>
                    <MatchStatusBadge status={match.status} />
                  </td>
                  <td className={`${tableStyles.tdRight} tabular-nums`}>
                    {match.events ? formatNumber(match.events) : '-'}
                  </td>
                  <td className={tableStyles.td}>
                    {match.has_video ? (
                      <span
                        className="inline-flex max-w-48 items-center gap-1.5 text-sm text-content-secondary"
                        title={match.video_name || undefined}
                      >
                        <FilmIcon
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-theme-primary"
                        />
                        <span className="truncate">{match.video_name || 'Footage'}</span>
                      </span>
                    ) : (
                      <span className="whitespace-nowrap text-sm text-content-muted">
                        Sample footage
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {!matches.length && (
              <tr>
                <td colSpan={showClub ? 7 : 6} className={tableStyles.empty}>
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
