import {
  ArrowUpTrayIcon,
  ChartBarIcon,
  ExclamationTriangleIcon,
  FilmIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import { useNavigate, useParams } from 'react-router-dom';
import { ClubCrest, clubsApi } from '@/entities/club';
import { PlayerCard } from '@/entities/player';
import { useViewer } from '@/entities/viewer';
import { unwrap } from '@/features/match-upload';
import { LockedPanel, lockOf } from '@/features/upgrade';
import { errorMessage } from '@/shared/api';
import { useAsync } from '@/shared/lib';
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  PageLoader,
  StatTile,
  pageLayout,
} from '@/shared/ui';
import { MatchesTable } from '@/widgets/match-results';

const SectionTitle = ({ children, count }) => (
  <div className="flex items-center gap-3">
    <h2 className="whitespace-nowrap text-xs font-semibold uppercase tracking-[0.06em] text-content-muted">
      {children}
      {count !== undefined && <span className="ml-2 tabular-nums">{count}</span>}
    </h2>
    <span className="h-px flex-1 bg-border" aria-hidden="true" />
  </div>
);

const byOverall = (a, b) => (b.card?.overall ?? -1) - (a.card?.overall ?? -1);

/** A club: its squad as cards, best first, and its matches. */
export const Club = () => {
  const { clubId } = useParams();
  const navigate = useNavigate();
  const { role, isRecruiter, personas } = useViewer();
  const { data, error, loading } = useAsync(
    () => clubsApi.detail(clubId).then(unwrap),
    [clubId, role]
  );

  const lock = lockOf(error);
  if (lock) {
    return (
      <div className={pageLayout.container}>
        <LockedPanel
          kind={lock}
          title={lock === 'other-club' ? 'This club page is for its own members' : undefined}
          text={
            lock === 'upgrade'
              ? 'A club page names its squad and lists its matches. Scout Pro reveals it.'
              : undefined
          }
          backTo={personas?.club_id ? `/clubs/${personas.club_id}` : '/discover'}
          backLabel={personas?.club_id ? 'Go to your club' : 'Back to Discover'}
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className={pageLayout.container}>
        <EmptyState
          icon={ExclamationTriangleIcon}
          title="This club could not be loaded"
          text={errorMessage(error, 'Try again in a moment.')}
          action={
            <Button variant="secondary" onClick={() => navigate('/clubs')}>
              Back to the clubs
            </Button>
          }
        />
      </div>
    );
  }

  if (loading || !data?.club) return <PageLoader />;

  const { club, matches } = data;
  const squad = [...(data.squad || [])].sort(byOverall);
  const own = !isRecruiter && String(personas?.club_id) === String(club.id);

  return (
    <div className={pageLayout.container}>
      <PageHeader
        breadcrumb={[{ label: 'Clubs', href: '/clubs' }, { label: club.name }]}
        title={
          <span className="flex items-center gap-3">
            <ClubCrest club={club} size="md" />
            <span className="min-w-0 truncate">{club.name}</span>
          </span>
        }
        subtitle={`${club.city}, ${club.region}`}
        meta={
          <span>
            {club.sport_name || club.sport} · {club.category} · {club.level} (ratings adjusted x
            {Number(club.level_coef).toFixed(2)})
          </span>
        }
        actions={
          own ? (
            <Button icon={ArrowUpTrayIcon} onClick={() => navigate('/matches/new')}>
              Upload a match
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="Players" value={club.players ?? squad.length} icon={UsersIcon} />
        <StatTile
          label="Average overall"
          value={club.average_overall ?? '-'}
          hint="Across the cards of the squad"
          icon={ChartBarIcon}
        />
        <StatTile label="Matches analysed" value={club.matches ?? 0} icon={FilmIcon} />
      </div>

      <SectionTitle count={squad.length}>Squad</SectionTitle>
      {squad.length ? (
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-6 sm:justify-start">
          {squad.map(player => (
            <div key={player.id} className="flex flex-col items-center gap-2">
              <PlayerCard player={player} size="sm" to={`/players/${player.id}`} />
              {player.visible === false && (
                <Badge variant="neutral" size="sm">
                  Hidden from recruiters
                </Badge>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={UsersIcon}
          title="No card yet"
          text="The cards of a squad are built from its first analysed match."
        />
      )}

      <SectionTitle count={matches?.length}>Matches</SectionTitle>
      <MatchesTable
        matches={matches || []}
        showClub={false}
        empty="This club has not sent a match yet."
      />
    </div>
  );
};
