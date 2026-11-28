import { EnvelopeIcon } from '@heroicons/react/24/outline';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '@/entities/player';
import { recruiterApi } from '@/entities/recruiter';
import { contactStatus } from '@/features/contact-request';
import { errorMessage } from '@/shared/api';
import { formatDate, useAsync } from '@/shared/lib';
import { Badge, Button, EmptyState, PageHeader, PageLoader, pageLayout } from '@/shared/ui';

const Request = ({ request }) => {
  const { player, contact } = request;
  const status = contactStatus(request.status);
  const place = [player?.position_label, player?.club?.name, player?.age ? `${player.age} y` : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Link to={`/players/${player?.id}`} className="group flex min-w-0 items-center gap-3">
          <Avatar player={player} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-content transition-colors group-hover:text-theme-primary">
              {player?.full_name}
            </p>
            <p className="truncate text-xs text-content-muted">{place}</p>
          </div>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          {player?.card && (
            <span
              title="Overall rating"
              className="rounded-md border border-border bg-surface-bg px-2 py-0.5 text-sm font-bold text-content tabular-nums"
            >
              {player.card.overall}
            </span>
          )}
          <Badge variant={status.variant} dot>
            {status.label}
          </Badge>
        </div>
      </div>

      <blockquote className="mt-4 whitespace-pre-line rounded-lg border border-border bg-surface-bg px-4 py-3 text-sm leading-relaxed text-content-secondary">
        {request.message}
      </blockquote>

      <p className="mt-3 text-xs text-content-muted">
        Sent {formatDate(request.created_at)}
        {request.responded_at ? ` · answered ${formatDate(request.responded_at)}` : ''}
      </p>

      {contact && (
        <div className="mt-4 rounded-lg border border-theme-success-border bg-theme-success-bg px-4 py-3">
          <p className="text-sm font-semibold text-theme-success">
            {player?.first_name || 'The player'} accepted: here is how to reach the club
          </p>
          <p className="mt-1 text-sm text-content">
            {contact.club}
            {' · '}
            <a href={`mailto:${contact.email}`} className="text-link">
              {contact.email}
            </a>
          </p>
        </div>
      )}
      {request.status === 'pending' && (
        <p className="mt-3 text-xs text-content-muted">
          Waiting for the player&apos;s answer. Contact details are shared only if they accept.
        </p>
      )}
    </li>
  );
};

/** What the recruiter asked, and what the players answered. */
export const RecruiterRequests = () => {
  const navigate = useNavigate();
  const { data, error, loading } = useAsync(() => recruiterApi.contacts(), []);
  const requests = data || [];

  let content;
  if (loading) {
    content = <PageLoader />;
  } else if (error) {
    content = (
      <EmptyState
        icon={EnvelopeIcon}
        title="Your requests could not be loaded"
        text={errorMessage(error)}
      />
    );
  } else if (requests.length === 0) {
    content = (
      <div className="rounded-xl border border-border bg-surface">
        <EmptyState
          icon={EnvelopeIcon}
          title="No contact request yet"
          text="Open a player's profile and request contact: the player accepts or declines."
          action={
            <Button variant="secondary" onClick={() => navigate('/discover')}>
              Discover players
            </Button>
          }
        />
      </div>
    );
  } else {
    content = (
      <ul className="space-y-4">
        {requests.map(request => (
          <Request key={request.id} request={request} />
        ))}
      </ul>
    );
  }

  return (
    <div className={pageLayout.container}>
      <PageHeader
        title="Contact requests"
        subtitle="What you asked, and what the players answered."
      />
      {content}
    </div>
  );
};
