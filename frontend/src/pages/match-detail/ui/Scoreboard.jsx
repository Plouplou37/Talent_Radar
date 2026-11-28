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

// The home side reads towards the score from the left, the away side from the right.
const SIDE = {
  home: 'sm:flex-row-reverse sm:text-right',
  away: 'sm:flex-row sm:text-left',
};

/** One team: the club links to its page; the opponent has its name and initials only. */
const Team = ({ match, own, side }) => {
  const { club } = match;
  const where = side === 'home' ? 'Home' : 'Away';
  const layout = `flex min-w-0 flex-col items-center gap-2 text-center ${SIDE[side]}`;

  if (own) {
    return (
      <Link to={`/clubs/${club.id}`} className={`group ${layout}`}>
        <ClubCrest club={club} size="lg" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-content group-hover:text-theme-primary sm:text-lg">
            {club.name}
          </p>
          <p className="text-xs text-content-muted">
            {club.category} · {where}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <div className={layout}>
      <span
        aria-hidden="true"
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-border-hover bg-surface-bg text-sm font-bold text-content-secondary"
      >
        {initialsOf(match.opponent)}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-content sm:text-lg">{match.opponent}</p>
        <p className="text-xs text-content-muted">{where}</p>
      </div>
    </div>
  );
};

/**
 * The two teams and the score between them, the home team first (on the left),
 * as a scoreline reads. The outcome under the score is the club's.
 * @param {Object} props
 * @param {Object} props.match - The match view
 */
export const Scoreboard = ({ match }) => {
  const played = match.score_for !== null && match.score_for !== undefined;
  const outcome = OUTCOME[outcomeOf(match)];
  const home = match.home ? match.score_for : match.score_against;
  const away = match.home ? match.score_against : match.score_for;

  return (
    <section className="rounded-xl border border-border bg-surface px-5 py-6">
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3 sm:items-center sm:gap-8">
        <Team match={match} own={match.home} side="home" />

        <div className="flex flex-col items-center self-center">
          {played ? (
            <p
              className="text-4xl font-bold leading-none tracking-tight text-content tabular-nums sm:text-6xl"
              aria-label={`${home} - ${away}`}
            >
              {home}
              <span className="mx-2 text-content-muted sm:mx-3">-</span>
              {away}
            </p>
          ) : (
            <p className="text-2xl font-semibold text-content-muted sm:text-3xl">vs</p>
          )}
          {played && outcome && (
            <p className={`mt-2 text-xs font-semibold uppercase tracking-wider ${outcome.tone}`}>
              {outcome.label}
              <span className="sr-only"> for {match.club.name}</span>
            </p>
          )}
        </div>

        <Team match={match} own={!match.home} side="away" />
      </div>
    </section>
  );
};
