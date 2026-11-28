import { useMemo, useState } from 'react';
import { BuildingOffice2Icon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { Link } from 'react-router-dom';
import { ClubCrest, clubsApi } from '@/entities/club';
import { useViewer } from '@/entities/viewer';
import { unwrap } from '@/features/match-upload';
import { LockedPanel, lockOf } from '@/features/upgrade';
import { errorMessage } from '@/shared/api';
import { useAsync } from '@/shared/lib';
import { EmptyState, PageHeader, PageLoader, pageLayout } from '@/shared/ui';

const Figure = ({ label, value }) => (
  <div>
    <dt className="eyebrow">{label}</dt>
    <dd className="mt-0.5 text-lg font-semibold text-content tabular-nums">{value ?? '-'}</dd>
  </div>
);

const ClubTile = ({ club }) => (
  <Link
    to={`/clubs/${club.id}`}
    className="group flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 transition-colors duration-150 hover:border-border-hover hover:bg-surface-hover"
  >
    <div className="flex items-center gap-3">
      <ClubCrest club={club} size="md" />
      <div className="min-w-0">
        <p className="truncate text-base font-semibold text-content group-hover:text-theme-primary">
          {club.name}
        </p>
        <p className="truncate text-sm text-content-secondary">
          {club.city} · {club.region}
        </p>
      </div>
    </div>
    <p className="text-sm text-content-secondary">
      <span className="font-medium text-content">{club.sport_name || club.sport}</span> ·{' '}
      {club.category}
      <br />
      <span className="text-content-muted">
        {club.level}, x{Number(club.level_coef).toFixed(2)}
      </span>
    </p>
    <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-border pt-4">
      <Figure label="Players" value={club.players} />
      <Figure label="Avg overall" value={club.average_overall} />
      <Figure label="Matches" value={club.matches} />
    </dl>
  </Link>
);

/** The clubs on the platform, one tile each, filtered by sport. */
export const Clubs = () => {
  const { role, isRecruiter, personas } = useViewer();
  // Asked again when the role changes: each role reads its own list.
  const { data, error, loading } = useAsync(() => clubsApi.list().then(unwrap), [role]);
  const [sport, setSport] = useState('');

  const sports = useMemo(() => {
    const names = new Map();
    (data || []).forEach(club => names.set(club.sport, club.sport_name || club.sport));
    return [...names.entries()].map(([key, name]) => ({ key, name }));
  }, [data]);

  const header = (
    <PageHeader
      title="Clubs"
      subtitle={
        isRecruiter
          ? 'The amateur clubs whose matches build the cards. Each league has a level, and the ratings are adjusted to it.'
          : 'Your club on Talent Radar. Club pages are for their own members; the other clubs appear as anonymous cards.'
      }
    />
  );

  const lock = lockOf(error);
  if (lock) {
    return (
      <div className={pageLayout.container}>
        {header}
        <LockedPanel
          kind={lock}
          text={
            lock === 'upgrade'
              ? 'Club pages name the clubs and their squads. Scout Pro reveals them, with every match they sent.'
              : undefined
          }
          backTo={personas?.club_id ? `/clubs/${personas.club_id}` : undefined}
          backLabel="Go to your club"
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className={pageLayout.container}>
        {header}
        <EmptyState
          icon={ExclamationTriangleIcon}
          title="The clubs could not be loaded"
          text={errorMessage(error, 'Try again in a moment.')}
        />
      </div>
    );
  }

  if (loading || !data) return <PageLoader />;

  const shown = sport ? data.filter(club => club.sport === sport) : data;
  const chip = (key, label) => (
    <button
      key={key || 'all'}
      type="button"
      aria-pressed={sport === key}
      onClick={() => setSport(key)}
      className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
        sport === key
          ? 'bg-surface-hover text-content'
          : 'text-content-secondary hover:text-content'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className={pageLayout.container}>
      {header}
      {sports.length > 1 && (
        <div
          role="group"
          aria-label="Sport"
          className="inline-flex flex-wrap gap-1 rounded-lg border border-border bg-surface-bg p-1"
        >
          {chip('', 'All sports')}
          {sports.map(option => chip(option.key, option.name))}
        </div>
      )}
      {shown.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map(club => (
            <ClubTile key={club.id} club={club} />
          ))}
        </div>
      ) : (
        <EmptyState icon={BuildingOffice2Icon} title="No club yet" />
      )}
    </div>
  );
};
