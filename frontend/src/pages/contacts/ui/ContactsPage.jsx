import { EnvelopeIcon } from '@heroicons/react/24/outline';
import { useViewer } from '@/entities/viewer';
import { EmptyState, PageHeader, pageLayout } from '@/shared/ui';
import { PlayerInbox } from './PlayerInbox';
import { RecruiterRequests } from './RecruiterRequests';

/** Contact requests, by who is looking: sent (recruiter) or received (player). */
const ContactsPage = () => {
  const { isRecruiter, isPlayer } = useViewer();
  if (isRecruiter) return <RecruiterRequests />;
  if (isPlayer) return <PlayerInbox />;
  return (
    <div className={pageLayout.container}>
      <PageHeader title="Contact requests" />
      <div className="rounded-xl border border-border bg-surface">
        <EmptyState
          icon={EnvelopeIcon}
          title="Requests are addressed to players"
          text="A recruiter asks, the player accepts or declines. Switch to the Player or the Recruiter view to follow them."
        />
      </div>
    </div>
  );
};

export default ContactsPage;
