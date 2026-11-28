import {
  EnvelopeIcon,
  EyeSlashIcon,
  LockClosedIcon,
  PlayCircleIcon,
  UserIcon,
} from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ClubCrest } from '@/entities/club';
import { scoreLine } from '@/entities/match';
import { useMeta } from '@/entities/meta';
import {
  AttributeBars,
  AttributeRadar,
  DeltaChip,
  PlayerCard,
  TierBadge,
  playersApi,
} from '@/entities/player';
import { contactsApi, useRecruiter } from '@/entities/recruiter';
import { useViewer } from '@/entities/viewer';
import { ContactButton } from '@/features/contact-request';
import { ShortlistButton } from '@/features/shortlist-toggle';
import { LockedPanel } from '@/features/upgrade';
import { errorMessage } from '@/shared/api';
import { formatDate, formatNumber, useAsync } from '@/shared/lib';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  PageLoader,
  StatTile,
  pageLayout,
  tableStyles,
} from '@/shared/ui';
import { PlayerHeatMapSection } from '@/widgets/heat-map';
import { RatingHistory } from './RatingHistory';

/** 12.4 + 'km' -> '12.4 km'; 81 + '%' -> '81%'. */
const withUnit = (value, unit) => {
  if (value === null || value === undefined) return '-';
  const text = formatNumber(value);
  if (!unit) return text;
  return unit === '%' ? `${text}%` : `${text} ${unit}`;
};

const Fact = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="eyebrow">{label}</dt>
    <dd className="mt-1 truncate text-sm font-semibold text-content">{children}</dd>
  </div>
);

/** The player's consent to be seen by recruiters, as a switch. A minor is
 *  told who gives it, and how recruiters may reach him. */
const ConsentSwitch = ({ visible, saving, onToggle, age }) => (
  <Card>
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-content">Visible to recruiters</p>
        <p className="mt-1 text-sm text-content-secondary">
          {visible
            ? 'Recruiters can find your card. They read your name only with a paid package, and reach you only if you accept their request.'
            : 'Your profile is hidden: only you and your club can see it.'}
        </p>
        {age < 15 && (
          <p className="mt-2 text-sm font-medium text-content">
            Under 15: a parent or guardian gives this consent.
          </p>
        )}
        {age < 18 && (
          <p className="mt-2 text-xs text-content-muted">
            Recruiters only ever contact you through Talent Radar; nothing is shared until you
            accept.
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={visible}
        aria-label="Visible to recruiters"
        disabled={saving}
        onClick={onToggle}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors duration-200 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent-blue/60 disabled:opacity-60 ${
          visible ? 'bg-primary' : 'bg-border-hover'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface-bg transition-transform duration-200 ${
            visible ? 'translate-x-5' : ''
          }`}
        />
      </button>
    </div>
  </Card>
);

/** The requests waiting for the player's answer, read on his own profile. */
const usePendingRequests = playerId => {
  const [pending, setPending] = useState(0);
  useEffect(() => {
    if (!playerId) {
      setPending(0);
      return undefined;
    }
    let live = true;
    contactsApi
      .forPlayer(playerId)
      .then(requests => live && setPending(requests.filter(r => r.status === 'pending').length))
      .catch(() => live && setPending(0));
    return () => {
      live = false;
    };
  }, [playerId]);
  return pending;
};

const Player = () => {
  const { playerId } = useParams();
  const navigate = useNavigate();
  const { sportOf } = useMeta();
  const { isRecruiter, isPlayer, personas, viewerParam } = useViewer();
  const { isPro } = useRecruiter();
  const [saving, setSaving] = useState(false);
  const own = isPlayer && Number(playerId) === personas.player_id;
  const pendingRequests = usePendingRequests(own ? personas.player_id : null);

  const {
    data: profile,
    error,
    loading,
    reload,
  } = useAsync(
    () => playersApi.profile(playerId, { viewer: viewerParam }),
    [playerId, viewerParam, isPro]
  );

  if (error) {
    const missing = error?.response?.status === 404;
    return (
      <div className={pageLayout.container}>
        <Card>
          <EmptyState
            icon={UserIcon}
            title={missing ? 'This profile cannot be shown' : 'The profile could not be loaded'}
            text={
              missing
                ? 'The player does not exist, or does not show their profile to recruiters.'
                : errorMessage(error)
            }
            action={
              <Button variant="secondary" onClick={() => navigate('/discover')}>
                Back to the players
              </Button>
            }
          />
        </Card>
      </div>
    );
  }
  if (loading || !profile) return <PageLoader label="Loading the profile" />;

  const { player, history, season, matches, highlights, rank, locked } = profile;
  const sport = sportOf(player.sport);
  const club = player.club;
  const card = player.card;
  const stats = sport?.stats || [];
  const headline = stats.filter(stat => stat.headline);
  const others = stats.filter(stat => !stat.headline);
  const logStats = headline.slice(0, 4);
  // What the card looked like after the first match, under today's shape.
  const firstAttributes = history.length > 1 ? history[0].attributes : null;

  const toggleVisible = async () => {
    setSaving(true);
    try {
      await playersApi.setVisibility(player.id, !player.visible);
      await reload();
      toast.success(
        player.visible ? 'Your profile is now hidden' : 'Your profile is now visible to recruiters'
      );
    } catch (failure) {
      toast.error(errorMessage(failure, 'The setting could not be saved'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={pageLayout.container}>
      <PageHeader
        breadcrumb={[
          { label: isRecruiter ? 'Discover' : 'Players', href: '/discover' },
          { label: player.full_name },
        ]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {player.full_name}
            {card && <TierBadge tier={card.tier} />}
            {card?.profile && <Badge variant="brand">{card.profile.label}</Badge>}
            {player.anonymous && (
              <Badge variant="neutral" icon={LockClosedIcon}>
                Identity hidden
              </Badge>
            )}
            {!player.visible && (
              <Badge variant="warning" icon={EyeSlashIcon}>
                Hidden from recruiters
              </Badge>
            )}
          </span>
        }
        subtitle={`${player.position_label} · ${player.sport_name}`}
        actions={
          <>
            {isRecruiter && <ShortlistButton playerId={player.id} />}
            {isRecruiter && (
              <ContactButton player={player} contact={profile.contact} onChange={reload} />
            )}
          </>
        }
      />

      {own && pendingRequests > 0 && (
        <Link
          to="/contacts"
          className="mb-6 flex items-center gap-3 rounded-xl border border-border-hover bg-surface px-4 py-3 text-sm text-content transition-colors hover:bg-surface-hover"
        >
          <EnvelopeIcon className="h-5 w-5 shrink-0 text-theme-primary" />
          <span>
            {pendingRequests === 1
              ? 'A recruiter wants to get in touch'
              : `${pendingRequests} recruiters want to get in touch`}{' '}
            — <span className="font-semibold text-link">see Requests</span>
          </span>
        </Link>
      )}

      <div className="grid gap-6 lg:grid-cols-[300px_1fr] lg:items-start">
        {/* The card */}
        <div className="flex flex-col items-center gap-4 lg:sticky lg:top-[calc(var(--navbar-height)+1.5rem)]">
          <PlayerCard player={player} size="lg" to={null} />
          {own && (
            <ConsentSwitch
              visible={player.visible}
              saving={saving}
              onToggle={toggleVisible}
              age={player.age}
            />
          )}
        </div>

        <div className="min-w-0 space-y-6">
          {/* Who */}
          <Card>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 xl:grid-cols-6">
              <Fact label="Club">
                {club.id ? (
                  <Link
                    to={`/clubs/${club.id}`}
                    className="text-link inline-flex items-center gap-2"
                  >
                    <ClubCrest club={club} size="xs" />
                    <span className="truncate">{club.name}</span>
                  </Link>
                ) : (
                  <span className="text-content-secondary">{club.name}</span>
                )}
              </Fact>
              <Fact label="Team">{club.category}</Fact>
              <Fact label="Age">
                {player.age}{' '}
                <span className="font-normal text-content-muted">({player.birth_year})</span>
              </Fact>
              <Fact label="Height">{player.height_cm} cm</Fact>
              <Fact label="Strong side">{player.side}</Fact>
              <Fact label={`Rank in ${player.sport_name}`}>
                {rank ? (
                  <>
                    #{rank.position}{' '}
                    <span className="font-normal text-content-muted">of {rank.total}</span>
                  </>
                ) : (
                  '-'
                )}
              </Fact>
            </dl>
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <Badge variant="ai" size="lg">
                {club.level} · x{Number(club.level_coef).toFixed(2)} level adjustment
              </Badge>
              <span className="text-xs text-content-muted">
                {club.region}. A great match in a weaker league counts for less: every rating is
                brought to one scale.
              </span>
            </div>
          </Card>

          {/* The card, over time */}
          <Card
            title="Rating history"
            description={
              card
                ? `Overall after each of the ${card.matches} analysed ${card.matches === 1 ? 'match' : 'matches'}. A card moves towards what each new match shows, a step at a time.`
                : undefined
            }
          >
            {history.length > 0 ? (
              <RatingHistory history={history} />
            ) : (
              <EmptyState
                title="Not rated yet"
                text="The card starts with the first analysed match."
              />
            )}
          </Card>

          {/* The attributes */}
          {card && (
            <Card
              title="Attributes"
              description={
                firstAttributes ? 'Today, and (dashed) after the first analysed match.' : undefined
              }
            >
              <div className="grid items-center gap-6 md:grid-cols-[auto_1fr]">
                <div className="flex justify-center">
                  <AttributeRadar
                    sport={sport}
                    attributes={card.attributes}
                    compare={firstAttributes}
                    size={300}
                  />
                </div>
                <AttributeBars sport={sport} attributes={card.attributes} />
              </div>
            </Card>
          )}

          {/* Where the player plays */}
          {season?.matches > 0 && <PlayerHeatMapSection profile={profile} sport={sport} />}

          {/* The season */}
          {season?.matches > 0 && (
            <section className="space-y-4">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                <StatTile label="Matches analysed" value={season.matches} />
                <StatTile label="Minutes played" value={formatNumber(season.minutes)} />
                <StatTile
                  label="Avg match rating"
                  value={season.average_rating ?? '-'}
                  hint="out of 10"
                />
                {headline.map(stat => (
                  <StatTile
                    key={stat.key}
                    label={stat.label}
                    value={withUnit(season.totals?.[stat.key], stat.unit)}
                    hint={
                      stat.agg === 'avg'
                        ? 'per match'
                        : stat.agg === 'max'
                          ? 'best match'
                          : 'season total'
                    }
                  />
                ))}
              </div>
              {others.length > 0 && (
                <Card title="Season statistics" noPadding>
                  <div className={tableStyles.wrapper}>
                    <table className={`${tableStyles.table} ${tableStyles.inPanel}`}>
                      <tbody>
                        {others.map(stat => (
                          <tr key={stat.key} className={tableStyles.row}>
                            <td className={`${tableStyles.td} text-content-secondary`}>
                              {stat.label}
                              {stat.agg === 'avg' && (
                                <span className="text-content-muted"> (per match)</span>
                              )}
                              {stat.agg === 'max' && (
                                <span className="text-content-muted"> (best match)</span>
                              )}
                            </td>
                            <td className={`${tableStyles.tdRight} font-semibold`}>
                              {withUnit(season.totals?.[stat.key], stat.unit)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </section>
          )}

          {locked && profile.lock === 'other_club' && (
            <LockedPanel
              kind="other-club"
              title="A player of another club"
              text="You read the other clubs' players as recruiters do: the card and its figures, without a name, a club, the match log or the highlights."
              backTo={isPlayer ? `/players/${personas.player_id}` : `/clubs/${personas.club_id}`}
              backLabel={isPlayer ? 'Back to my card' : 'Back to my club'}
            />
          )}
          {locked && profile.lock !== 'other_club' && (
            <LockedPanel
              title="Identity, match history and highlights are part of Scout Pro"
              text="The card, its attributes and the season totals are free to read. Scout Pro tells you who this player is, shows each match, and lets you ask to get in touch."
            />
          )}
          {!locked && (
            <>
              {/* Match by match */}
              <Card title="Match log" noPadding>
                {matches.length > 0 ? (
                  <div className={tableStyles.wrapper}>
                    <table className={`${tableStyles.table} ${tableStyles.inPanel}`}>
                      <thead className={tableStyles.thead}>
                        <tr>
                          <th className={tableStyles.th}>Date</th>
                          <th className={tableStyles.th}>Opponent</th>
                          <th className={tableStyles.thCenter}>Score</th>
                          <th className={tableStyles.thRight}>Min</th>
                          <th className={tableStyles.thRight}>Rating</th>
                          {logStats.map(stat => (
                            <th key={stat.key} className={tableStyles.thRight}>
                              {stat.label}
                            </th>
                          ))}
                          <th className={tableStyles.thRight}>Overall</th>
                        </tr>
                      </thead>
                      <tbody>
                        {matches.map(row => (
                          <tr
                            key={row.match_id}
                            className={`${tableStyles.row} cursor-pointer`}
                            onClick={() => navigate(`/matches/${row.match_id}`)}
                          >
                            <td
                              className={`${tableStyles.td} whitespace-nowrap text-content-secondary`}
                            >
                              {formatDate(row.date)}
                            </td>
                            <td className={tableStyles.td}>
                              <Link
                                to={`/matches/${row.match_id}`}
                                className="font-semibold hover:underline"
                                onClick={event => event.stopPropagation()}
                              >
                                <span className="font-normal text-content-muted">
                                  {row.home ? 'vs' : 'at'}
                                </span>{' '}
                                {row.opponent}
                              </Link>
                            </td>
                            <td className={`${tableStyles.tdCenter} tabular-nums`}>
                              {scoreLine(row)}
                            </td>
                            <td className={tableStyles.tdRight}>{row.minutes}'</td>
                            <td className={`${tableStyles.tdRight} font-semibold`}>
                              {Number(row.rating).toFixed(1)}
                            </td>
                            {logStats.map(stat => (
                              <td key={stat.key} className={tableStyles.tdRight}>
                                {withUnit(row.stats?.[stat.key], stat.unit)}
                              </td>
                            ))}
                            <td className={tableStyles.tdRight}>
                              <span className="inline-flex items-center justify-end gap-2">
                                <DeltaChip delta={row.delta} size="sm" />
                                <span className="font-bold">{row.overall_after}</span>
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState title="No match analysed yet" />
                )}
              </Card>

              {/* Highlights */}
              <Card
                title="Highlights"
                description="Each one opens the match at that moment of the footage."
                noPadding
              >
                {highlights.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {highlights.map(highlight => (
                      <li key={highlight.id}>
                        <Link
                          to={`/matches/${highlight.match_id}?t=${highlight.t}`}
                          className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-hover"
                        >
                          <PlayCircleIcon
                            className={`h-5 w-5 shrink-0 ${
                              highlight.has_video ? 'text-theme-primary' : 'text-content-muted'
                            }`}
                          />
                          <span className="w-10 shrink-0 text-sm font-bold tabular-nums text-content">
                            {highlight.minute}'
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-content">
                            {highlight.label}
                          </span>
                          <span className="hidden truncate text-xs text-content-muted sm:block">
                            {highlight.home ? 'vs' : 'at'} {highlight.opponent} ·{' '}
                            {formatDate(highlight.date)}
                          </span>
                          {!highlight.has_video && (
                            <Badge variant="neutral" size="sm">
                              No footage
                            </Badge>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="No highlight yet" />
                )}
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Player;
