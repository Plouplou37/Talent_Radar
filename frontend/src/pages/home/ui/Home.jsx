import {
  ArrowRightIcon,
  ArrowUpTrayIcon,
  BoltIcon,
  IdentificationIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TrophyIcon,
  UserGroupIcon,
  VideoCameraIcon,
} from '@heroicons/react/24/outline';
import { Link, useNavigate } from 'react-router-dom';
import { ClubCrest } from '@/entities/club';
import { MatchStatusBadge, scoreLine } from '@/entities/match';
import { PlayerCard, playersApi } from '@/entities/player';
import { useRecruiter } from '@/entities/recruiter';
import { useViewer } from '@/entities/viewer';
import { api } from '@/shared/api';
import { BRAND } from '@/shared/config';
import { formatDate, formatNumber, useAsync, useCountUp } from '@/shared/lib';
import {
  Button,
  Card,
  EmptyState,
  EngineBadge,
  LoadingSpinner,
  pageLayout,
  panel,
  sectionHeader,
} from '@/shared/ui';
import { PartnersSection } from '@/widgets/partners';
import { RadarScene } from '@/widgets/radar-scene';

const Counter = ({ value }) => formatNumber(useCountUp(value ?? 0, { from: 0, duration: 1100 }));

const SectionTitle = ({ title, action }) => (
  <div className={sectionHeader.wrapper}>
    <h2 className={sectionHeader.title}>{title}</h2>
    <div className={sectionHeader.hairline} />
    {action}
  </div>
);

// The figures of the platform: a short label, and what it counts underneath.
const FIGURES = [
  { key: 'players', label: 'Players', hint: 'Rated on a card', icon: UserGroupIcon },
  { key: 'clubs', label: 'Clubs', hint: 'On the platform', icon: ShieldCheckIcon },
  { key: 'matches', label: 'Matches', hint: 'Analysed', icon: VideoCameraIcon },
  {
    key: 'events',
    label: 'Events',
    hint: 'Extracted by the engine',
    icon: BoltIcon,
    iconClass: 'text-theme-ai',
  },
  { key: 'sports', label: 'Sports', hint: 'Each with its attributes', icon: TrophyIcon },
];

/** A figure tile whose label and hint wrap rather than cut. */
const Figure = ({ label, hint, value, icon: Icon, iconClass = 'text-content-muted' }) => (
  <div
    className={`${panel.base} flex items-start gap-3 px-4 py-3.5 last:col-span-2 sm:gap-4 sm:px-5 sm:py-4 md:last:col-span-1`}
  >
    <Icon aria-hidden="true" className={`mt-0.5 h-5 w-5 shrink-0 sm:h-6 sm:w-6 ${iconClass}`} />
    <dl className="min-w-0 flex-1">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-tight text-content tabular-nums">
        {value}
      </dd>
      <dd className="mt-0.5 text-xs leading-snug text-content-muted">{hint}</dd>
    </dl>
  </div>
);

// Every rail of cards: the same card, the same columns, from the left.
const RAIL =
  'grid grid-cols-[repeat(auto-fill,168px)] justify-start gap-4 max-[379px]:justify-center';

const STEPS = [
  {
    icon: ArrowUpTrayIcon,
    title: 'Upload the match',
    text: 'A club or a player sends the footage of a match, filmed from the stands or by the camera of the club.',
    tone: 'text-theme-primary',
  },
  {
    icon: SparklesIcon,
    title: 'The engine reads it',
    text: 'Players are found and followed, events are recognised, and each rating is adjusted to the level of the league.',
    tone: 'text-theme-ai',
  },
  {
    icon: IdentificationIcon,
    title: 'The card updates',
    text: 'Every player of the match gets a card that moves with each new match, and that recruiters can find.',
    tone: 'text-accent-gold',
  },
];

const Home = () => {
  const navigate = useNavigate();
  const { isRecruiter, isClub, personas, viewerParam } = useViewer();
  const { isPro } = useRecruiter();

  const overview = useAsync(
    () => api.get('/overview', { params: { viewer: viewerParam } }).then(response => response.data),
    [viewerParam, isPro]
  );
  // The club and the player look at their own card; the recruiter at the best one.
  const own = useAsync(
    () =>
      isRecruiter || !personas.player_id
        ? Promise.resolve(null)
        : playersApi
            .profile(personas.player_id, { viewer: viewerParam })
            .then(profile => profile.player),
    [isRecruiter, personas.player_id, viewerParam]
  );

  const data = overview.data;
  const counts = data?.counts || {};
  const featured = isRecruiter ? data?.top?.[0] : own.data;
  const featuredLabel = isRecruiter
    ? 'Top-rated player right now'
    : isClub
      ? 'The rising card of your squad'
      : 'Your card';

  return (
    <div className={pageLayout.container}>
      {/* Hero: the pitch, and a card */}
      <section className="hero-glow relative isolate overflow-hidden rounded-2xl border border-border px-6 py-10 sm:px-10 lg:py-12">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <p className="eyebrow">Amateur sport, measured</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] tracking-tight text-content sm:text-5xl lg:text-6xl">
              {BRAND.tagline}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-content-secondary sm:text-lg">
              Amateur clubs and players upload their match footage. The engine turns it into a card
              that moves with every match. Recruiters find the players nobody was watching.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {isRecruiter ? (
                <>
                  <Button size="lg" icon={ArrowRightIcon} onClick={() => navigate('/discover')}>
                    Discover players
                  </Button>
                  <Button size="lg" variant="secondary" onClick={() => navigate('/pricing')}>
                    See pricing
                  </Button>
                </>
              ) : (
                <>
                  <Button size="lg" icon={ArrowUpTrayIcon} onClick={() => navigate('/matches/new')}>
                    Upload a match
                  </Button>
                  <Button
                    size="lg"
                    variant="secondary"
                    onClick={() =>
                      navigate(
                        isClub ? `/clubs/${personas.club_id}` : `/players/${personas.player_id}`
                      )
                    }
                  >
                    {isClub ? 'Open my club' : 'Open my card'}
                  </Button>
                </>
              )}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-content-muted">
              <EngineBadge />
              <span>The figures of this demo are drawn, not read from the footage.</span>
            </div>
          </div>

          <div className="relative flex flex-col items-center gap-3 lg:pr-4">
            {/* The talent radar, behind the card */}
            <RadarScene className="absolute left-1/2 top-[47%] -z-10 hidden h-[700px] w-[900px] -translate-x-[54%] -translate-y-1/2 sm:block" />
            {featured ? (
              <div key={featured.id} className="animate-rise-in">
                <PlayerCard player={featured} size="lg" animateFrom={50} />
              </div>
            ) : (
              <div className="flex h-[26rem] w-[300px] max-w-full items-center justify-center rounded-[22px] border border-border bg-surface-bg">
                {overview.loading || own.loading ? (
                  <LoadingSpinner />
                ) : (
                  <span className="text-sm text-content-muted">No card yet</span>
                )}
              </div>
            )}
            <p className="eyebrow">{featuredLabel}</p>
          </div>
        </div>
      </section>

      {/* The figures: two by two on a phone, the last across */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
        {FIGURES.map(figure => (
          <Figure key={figure.key} {...figure} value={<Counter value={counts[figure.key]} />} />
        ))}
      </section>

      {/* How it works */}
      <section className="space-y-4">
        <SectionTitle title="How it works" />
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="relative rounded-xl border border-border bg-surface p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-bg">
                  <step.icon className={`h-5 w-5 ${step.tone}`} />
                </span>
                <span className="eyebrow">Step {index + 1}</span>
              </div>
              <h3 className="mt-3 text-base font-semibold text-content">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-content-secondary">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Rising fast */}
      {data?.rising?.length > 0 && (
        <section className="space-y-4">
          <SectionTitle
            title="Rising fast"
            action={
              <Link to="/discover?sort=rising" className="text-link whitespace-nowrap text-xs">
                See all
              </Link>
            }
          />
          <div className={RAIL}>
            {data.rising.map(player => (
              <PlayerCard key={player.id} player={player} size="sm" />
            ))}
          </div>
        </section>
      )}

      {/* Top rated */}
      {data?.top?.length > 0 && (
        <section className="space-y-4">
          <SectionTitle
            title="Top rated"
            action={
              <Link to="/discover" className="text-link whitespace-nowrap text-xs">
                See all
              </Link>
            }
          />
          <div className={RAIL}>
            {data.top.slice(0, 6).map(player => (
              <PlayerCard key={player.id} player={player} size="sm" />
            ))}
          </div>
        </section>
      )}

      {/* Recent matches: the clubs' and the players' own business */}
      {!isRecruiter && (
        <section className="space-y-4">
          <SectionTitle
            title="Recently analysed"
            action={
              <Link to="/matches" className="text-link whitespace-nowrap text-xs">
                All matches
              </Link>
            }
          />
          <Card noPadding>
            {data?.recent_matches?.length > 0 ? (
              <ul className="divide-y divide-border">
                {data.recent_matches.map(match => (
                  <li key={match.id}>
                    <Link
                      to={`/matches/${match.id}`}
                      className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-surface-hover"
                    >
                      <ClubCrest club={match.club} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-content">
                          {match.club.name}{' '}
                          <span className="font-normal text-content-muted">
                            {match.home ? 'vs' : 'at'}
                          </span>{' '}
                          {match.opponent}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-content-muted">
                          {match.sport_name} · {match.competition} · {formatDate(match.date)}
                        </p>
                      </div>
                      <span className="text-base font-bold tabular-nums text-content">
                        {scoreLine(match)}
                      </span>
                      <span className="hidden w-24 text-right text-xs tabular-nums text-content-muted sm:block">
                        {formatNumber(match.events)} events
                      </span>
                      <MatchStatusBadge status={match.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : overview.loading ? (
              <div className="flex justify-center py-10">
                <LoadingSpinner />
              </div>
            ) : (
              <EmptyState
                icon={VideoCameraIcon}
                title="No match analysed yet"
                text="Upload the footage of a match to see its players rated."
              />
            )}
          </Card>
        </section>
      )}
      {/* The partners of the hackathon */}
      <section className="space-y-4">
        <SectionTitle title="Hackathon partners" />
        <PartnersSection />
      </section>
    </div>
  );
};

export default Home;
