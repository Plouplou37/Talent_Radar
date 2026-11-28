import { ArrowUpTrayIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { useNavigate } from 'react-router-dom';
import { matchesApi } from '@/entities/match';
import { useViewer } from '@/entities/viewer';
import { unwrap } from '@/features/match-upload';
import { LockedPanel, lockOf } from '@/features/upgrade';
import { errorMessage } from '@/shared/api';
import { useAsync } from '@/shared/lib';
import { Button, EmptyState, PageHeader, PageLoader, pageLayout } from '@/shared/ui';
import { MatchesTable } from '@/widgets/match-results';

/**
 * The matches: those of the club for a club or a player, all of them for a
 * recruiter.
 */
export const Matches = () => {
  const navigate = useNavigate();
  const { isRecruiter, personas } = useViewer();
  const clubId = personas?.club_id;
  // A club or a player waits for its club to be known before asking.
  const ready = isRecruiter || Boolean(clubId);
  const { data, error, loading } = useAsync(
    () => (ready ? matchesApi.list(isRecruiter ? {} : { club_id: clubId }).then(unwrap) : null),
    [ready, isRecruiter, clubId]
  );

  const upload = !isRecruiter && (
    <Button icon={ArrowUpTrayIcon} onClick={() => navigate('/matches/new')}>
      Upload a match
    </Button>
  );

  const header = (
    <PageHeader
      title="Matches"
      subtitle={
        isRecruiter
          ? 'Every match analysed on the platform, most recent first.'
          : 'The matches of your club, most recent first. Each one updates the cards of the squad.'
      }
      actions={upload || undefined}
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
              ? 'Match pages name the players and their club. Scout Pro opens every analysed match, with its footage and highlights.'
              : undefined
          }
          backTo={clubId ? `/clubs/${clubId}` : undefined}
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
          title="The matches could not be loaded"
          text={errorMessage(error, 'Try again in a moment.')}
        />
      </div>
    );
  }

  if (!ready) {
    return (
      <div className={pageLayout.container}>
        {header}
        <EmptyState
          icon={ExclamationTriangleIcon}
          title="No club to show"
          text="The demo has no club yet: load the demo data first."
        />
      </div>
    );
  }

  if (loading || !data) return <PageLoader />;

  return (
    <div className={pageLayout.container}>
      {header}
      {data.length ? (
        <MatchesTable matches={data} showClub={isRecruiter} />
      ) : (
        <EmptyState
          icon={ArrowUpTrayIcon}
          title="No match yet"
          text={
            isRecruiter
              ? 'No club has sent a match yet.'
              : 'Send the footage of a match: the cards of the squad are built from it.'
          }
          action={upload || undefined}
        />
      )}
    </div>
  );
};
