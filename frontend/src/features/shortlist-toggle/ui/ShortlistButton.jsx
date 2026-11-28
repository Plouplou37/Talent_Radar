import { StarIcon as StarOutline } from '@heroicons/react/24/outline';
import { StarIcon as StarSolid } from '@heroicons/react/24/solid';
import { useState } from 'react';
import { useRecruiter } from '@/entities/recruiter';
import { useViewer } from '@/entities/viewer';

const SIZES = {
  sm: { button: 'h-7 px-2.5 text-xs gap-1', icon: 'h-3.5 w-3.5' },
  md: { button: 'h-10 px-4 text-sm gap-2', icon: 'h-4 w-4' },
};

/**
 * Add a player to the recruiter's shortlist, or take them off it. Shows for
 * the recruiter only.
 * @param {Object} props
 * @param {number} props.playerId
 * @param {'sm'|'md'} props.size
 */
export const ShortlistButton = ({ playerId, size = 'md', className = '' }) => {
  const { isRecruiter } = useViewer();
  const { inShortlist, toggleShortlist } = useRecruiter();
  const [busy, setBusy] = useState(false);

  if (!isRecruiter) return null;

  const listed = inShortlist(playerId);
  const s = SIZES[size] || SIZES.md;
  const Icon = listed ? StarSolid : StarOutline;

  const toggle = async event => {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    setBusy(true);
    await toggleShortlist(playerId);
    setBusy(false);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={listed}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg border font-semibold transition duration-150 ease-out motion-safe:active:scale-[0.97] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent-blue/60 disabled:opacity-60 ${
        listed
          ? 'border-accent-gold/50 bg-accent-gold/10 text-accent-gold hover:bg-accent-gold/15'
          : 'border-border-hover text-content-secondary hover:border-content-muted hover:bg-surface-hover hover:text-content'
      } ${s.button} ${className}`}
    >
      <Icon className={`${s.icon} shrink-0`} />
      {listed ? 'Shortlisted' : 'Shortlist'}
    </button>
  );
};
