import { ArrowUpTrayIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { ClubCrest, clubsApi } from '@/entities/club';
import { useViewer } from '@/entities/viewer';
import { MatchUploadForm, unwrap } from '@/features/match-upload';
import { errorMessage } from '@/shared/api';
import { useAsync } from '@/shared/lib';
import { Button, EmptyState, PageHeader, PageLoader, pageLayout } from '@/shared/ui';

const BREADCRUMB = [{ label: 'Matches', href: '/matches' }, { label: 'Upload a match' }];

/**
 * A new match: its footage is sent, analysed, and the page of the match shows
 * the analysis as it runs. For clubs and players; a recruiter sends nothing.
 */
export const MatchNew = () => {
  const navigate = useNavigate();
  const { role, isRecruiter, personas } = useViewer();
  const clubId = personas?.club_id;
  const { data, error, loading } = useAsync(
    () => (clubId && !isRecruiter ? clubsApi.detail(clubId).then(unwrap) : null),
    [clubId, isRecruiter]
  );

  const header = (
    <PageHeader
      breadcrumb={BREADCRUMB}
      title="Upload a match"
      subtitle="Send the footage of a match: every player of the squad gets its statistics and an updated card."
    />
  );

  if (isRecruiter) {
    return (
      <div className={pageLayout.container}>
        {header}
        <EmptyState
          icon={ArrowUpTrayIcon}
          title="Uploading is for clubs and players"
          text="A recruiter reads the cards; the footage comes from the clubs and their players. To send a match, switch to the Club or Player view with the role selector in the bar at the top."
          action={
            <Button variant="secondary" onClick={() => navigate('/matches')}>
              See the matches
            </Button>
          }
        />
      </div>
    );
  }

  if (error || !clubId) {
    return (
      <div className={pageLayout.container}>
        {header}
        <EmptyState
          icon={ExclamationTriangleIcon}
          title="The club could not be loaded"
          text={
            clubId
              ? errorMessage(error, 'Try again in a moment.')
              : 'The demo has no club yet: load the demo data first.'
          }
        />
      </div>
    );
  }

  if (loading || !data?.club) return <PageLoader />;

  const { club } = data;
  const handleDone = (matchId, started) => {
    if (!started) {
      toast.error('The match is saved, but its analysis could not be started. Run it from here.');
    }
    navigate(`/matches/${matchId}`);
  };

  return (
    <div className={pageLayout.container}>
      {header}

      <section className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface px-5 py-4">
        <ClubCrest club={club} size="md" />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{role === 'player' ? 'Your club' : 'Sending as'}</p>
          <p className="mt-0.5 truncate text-base font-semibold text-content">{club.name}</p>
          <p className="text-sm text-content-secondary">
            {club.sport_name || club.sport} · {club.category} · {club.level}
          </p>
        </div>
        <p className="text-sm text-content-muted tabular-nums">
          {club.players} players in the squad
        </p>
      </section>

      <MatchUploadForm
        club={club}
        uploadedBy={role === 'player' ? 'player' : 'club'}
        onDone={handleDone}
      />
    </div>
  );
};
