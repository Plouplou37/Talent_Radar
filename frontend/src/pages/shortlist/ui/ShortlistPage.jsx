import { StarIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlayerCard } from '@/entities/player';
import { recruiterApi, useRecruiter } from '@/entities/recruiter';
import { useViewer } from '@/entities/viewer';
import { UpgradeBanner } from '@/features/upgrade';
import { errorMessage } from '@/shared/api';
import { useAsync } from '@/shared/lib';
import { Button, EmptyState, PageHeader, PageLoader, pageLayout } from '@/shared/ui';
import { Comparison } from './Comparison';

const Framed = ({ children }) => (
  <div className="rounded-xl border border-border bg-surface">{children}</div>
);

// What sits under a card of the shortlist: pick it for the comparison, or drop it.
const CardControls = ({ picked, removing, onPick, onRemove }) => (
  <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-content-secondary">
      <input type="checkbox" checked={picked} onChange={onPick} />
      Compare
    </label>
    <button
      type="button"
      onClick={onRemove}
      disabled={removing}
      className="text-xs font-medium text-content-muted transition-colors hover:text-theme-error disabled:opacity-50"
    >
      Remove
    </button>
  </div>
);

const RecruiterShortlist = () => {
  const navigate = useNavigate();
  const { account, toggleShortlist } = useRecruiter();
  // Up to two players, in the order they were picked.
  const [picked, setPicked] = useState([]);
  const [removing, setRemoving] = useState(null);

  // Asked again when the plan changes: paid, the cards come back with their names.
  const plan = account?.plan;
  const { data, error, loading, reload } = useAsync(() => recruiterApi.shortlist(), [plan], {
    keep: true,
  });
  const players = data || [];
  const compared = picked.map(id => players.find(player => player.id === id)).filter(Boolean);

  const togglePick = id =>
    setPicked(current =>
      current.includes(id) ? current.filter(other => other !== id) : [...current, id].slice(-2)
    );

  const remove = async id => {
    setRemoving(id);
    try {
      await toggleShortlist(id);
      setPicked(current => current.filter(other => other !== id));
      await reload();
    } finally {
      setRemoving(null);
    }
  };

  let content;
  if (loading && !data) {
    content = <PageLoader />;
  } else if (error && !data) {
    content = (
      <Framed>
        <EmptyState
          icon={StarIcon}
          title="Your shortlist could not be loaded"
          text={errorMessage(error)}
        />
      </Framed>
    );
  } else if (players.length === 0) {
    content = (
      <Framed>
        <EmptyState
          icon={StarIcon}
          title="Your shortlist is empty"
          text="Add players from Discover: they stay here, with their card up to date."
          action={<Button onClick={() => navigate('/discover')}>Discover players</Button>}
        />
      </Framed>
    );
  } else {
    content = (
      <>
        {compared.length === 2 && (
          <Comparison first={compared[0]} second={compared[1]} onClear={() => setPicked([])} />
        )}
        {compared.length === 1 && (
          <p className="text-sm text-content-muted">
            {compared[0].full_name} is picked: tick a second player to compare them.
          </p>
        )}
        <div className="flex flex-wrap gap-5">
          {players.map(player => (
            <PlayerCard
              key={player.id}
              player={player}
              size="md"
              footer={
                <CardControls
                  picked={picked.includes(player.id)}
                  removing={removing === player.id}
                  onPick={() => togglePick(player.id)}
                  onRemove={() => remove(player.id)}
                />
              }
            />
          ))}
        </div>
      </>
    );
  }

  const count = players.length;
  return (
    <div className={pageLayout.container}>
      <PageHeader
        title="Shortlist"
        subtitle={
          count > 0
            ? `${count} ${count === 1 ? 'player' : 'players'} you follow. Tick two to compare them.`
            : 'The players you follow.'
        }
      />
      <UpgradeBanner />
      {content}
    </div>
  );
};

/** The recruiter's shortlist, and the comparison of two of its players. */
const ShortlistPage = () => {
  const { isRecruiter, setRole } = useViewer();
  if (isRecruiter) return <RecruiterShortlist />;
  return (
    <div className={pageLayout.container}>
      <PageHeader title="Shortlist" />
      <Framed>
        <EmptyState
          icon={StarIcon}
          title="The shortlist is the recruiter's view"
          text="Recruiters keep here the players they follow. Switch to the Recruiter view to open it."
          action={
            <Button variant="secondary" onClick={() => setRole('recruiter')}>
              View as a recruiter
            </Button>
          }
        />
      </Framed>
    </div>
  );
};

export default ShortlistPage;
