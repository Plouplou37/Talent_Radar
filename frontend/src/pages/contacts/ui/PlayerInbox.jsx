import { InboxIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { contactsApi } from '@/entities/recruiter';
import { useViewer } from '@/entities/viewer';
import { contactStatus } from '@/features/contact-request';
import { errorMessage } from '@/shared/api';
import { formatDate, useAsync } from '@/shared/lib';
import { Badge, Button, EmptyState, PageHeader, PageLoader, pageLayout } from '@/shared/ui';

const initials = name =>
  (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('');

const Request = ({ request, answering, onRespond }) => {
  const pending = request.status === 'pending';
  const status = contactStatus(request.status);
  const busy = answering === request.id;

  return (
    <li className="rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-hover text-xs font-semibold text-content"
          >
            {initials(request.recruiter?.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-content">{request.recruiter?.name}</p>
            <p className="truncate text-xs text-content-muted">{request.recruiter?.organisation}</p>
          </div>
        </div>
        <Badge variant={status.variant} dot>
          {status.label}
        </Badge>
      </div>

      <blockquote className="mt-4 whitespace-pre-line rounded-lg border border-border bg-surface-bg px-4 py-3 text-sm leading-relaxed text-content-secondary">
        {request.message}
      </blockquote>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-content-muted">
          Received {formatDate(request.created_at)}
          {request.responded_at ? ` · answered ${formatDate(request.responded_at)}` : ''}
        </p>
        {pending && (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => onRespond(request.id, false)}
            >
              Decline
            </Button>
            <Button size="sm" loading={busy} onClick={() => onRespond(request.id, true)}>
              Accept
            </Button>
          </div>
        )}
      </div>
      {request.status === 'accepted' && (
        <p className="mt-3 text-xs text-theme-success">
          Your club&apos;s contact is shared with this recruiter.
        </p>
      )}
    </li>
  );
};

const Section = ({ title, requests, answering, onRespond }) =>
  requests.length === 0 ? null : (
    <section className="space-y-3">
      <h2 className="eyebrow">{title}</h2>
      <ul className="space-y-4">
        {requests.map(request => (
          <Request key={request.id} request={request} answering={answering} onRespond={onRespond} />
        ))}
      </ul>
    </section>
  );

/** The requests a player received: nothing is shared until one is accepted. */
export const PlayerInbox = () => {
  const { personas } = useViewer();
  const playerId = personas?.player_id;
  const [answering, setAnswering] = useState(null);

  const { data, error, loading, reload } = useAsync(
    () => (playerId ? contactsApi.forPlayer(playerId) : Promise.resolve([])),
    [playerId]
  );
  const requests = data || [];
  const pending = requests.filter(request => request.status === 'pending');
  const answered = requests.filter(request => request.status !== 'pending');

  const respond = async (id, accept) => {
    setAnswering(id);
    try {
      await contactsApi.respond(id, accept);
      toast.success(
        accept ? "Request accepted: your club's contact is shared" : 'Request declined'
      );
      await reload();
    } catch (failure) {
      toast.error(errorMessage(failure, 'Your answer could not be saved.'));
    } finally {
      setAnswering(null);
    }
  };

  let content;
  if (loading) {
    content = <PageLoader />;
  } else if (error) {
    content = (
      <EmptyState
        icon={InboxIcon}
        title="Your requests could not be loaded"
        text={errorMessage(error)}
      />
    );
  } else if (requests.length === 0) {
    content = (
      <div className="rounded-xl border border-border bg-surface">
        <EmptyState
          icon={InboxIcon}
          title="No request yet"
          text="When a recruiter wants to get in touch, the request shows here. You decide."
        />
      </div>
    );
  } else {
    content = (
      <div className="space-y-8">
        <Section
          title="Waiting for your answer"
          requests={pending}
          answering={answering}
          onRespond={respond}
        />
        <Section title="Answered" requests={answered} answering={answering} onRespond={respond} />
      </div>
    );
  }

  return (
    <div className={pageLayout.container}>
      <PageHeader title="Requests from recruiters" subtitle="Nothing is shared until you accept." />
      {content}
    </div>
  );
};
