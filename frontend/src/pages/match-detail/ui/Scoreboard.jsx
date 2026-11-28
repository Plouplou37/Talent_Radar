import { Link } from 'react-router-dom';
import { ClubCrest } from '@/entities/club';
import { outcomeOf } from '@/widgets/match-results';

const OUTCOME = {
  won: { label: 'Won', tone: 'text-theme-success' },
  drawn: { label: 'Drawn', tone: 'text-content-secondary' },
  lost: { label: 'Lost', tone: 'text-theme-error' },
};

const initialsOf = name =>
  (name || '')
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 3)
    .map(word => word[0].toUpperCase())
    .join('');

/**
 * The two teams and the score between them. The opponent has no page of its
 * own: its name and initials only.
 * @param {Object} props
 * @param {Object} props.match - The match view
 */
export const Scoreboard = ({ match }) => {
  const { club } = match;
  const played = match.score_for !== null && match.score_for !== undefined;
  const outcome = OUTCOME[outcomeOf(match)];

  return (
    <section className="rounded-xl border border-border bg-surface px-5 py-6">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8">
        <Link
          to={`/clubs/${club.id}`}
          className="group flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row-reverse sm:text-right"
        >
          <ClubCrest club={club} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-content group-hover:text-theme-primary sm:text-lg">
              {club.name}
            </p>
            <p className="text-xs text-content-muted">
              {club.category} · {match.home ? 'Home' : 'Away'}
            </p>
          </div>
        </Link>

        <div className="flex flex-col items-center">
          {played ? (
            <p className="text-4xl font-bold leading-none tracking-tight text-content tabular-nums sm:text-6xl">
              {match.score_for}
              <span className="mx-2 text-content-muted sm:mx-3">-</span>
              {match.score_against}
            </p>
          ) : (
            <p className="text-2xl font-semibold text-content-muted sm:text-3xl">vs</p>
          )}
          {played && outcome && (
            <p className={`mt-2 text-xs font-semibold uppercase tracking-wider ${outcome.tone}`}>
              {outcome.label}
            </p>
          )}
        </div>

        <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-border-hover bg-surface-bg text-sm font-bold text-content-secondary"
          >
            {initialsOf(match.opponent)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-content sm:text-lg">
              {match.opponent}
            </p>
            <p className="text-xs text-content-muted">{match.home ? 'Away' : 'Home'}</p>
          </div>
        </div>
      </div>
    </section>
  );
};
