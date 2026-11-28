import { BuildingOffice2Icon, LockClosedIcon } from '@heroicons/react/24/outline';
import { useNavigate } from 'react-router-dom';
import { useRecruiter } from '@/entities/recruiter';
import { Button } from '@/shared/ui';

// What the API says when a club or a player opens a page of another club.
const OTHER_CLUB = /another club|its own members/i;

/**
 * Why a request was refused, when it is a lock and not a failure:
 * `'upgrade'` (402, part of Scout Pro), `'other-club'` (404, a page of
 * another club for a club or a player), or null.
 */
export const lockOf = error => {
  const status = error?.response?.status;
  if (status === 402) return 'upgrade';
  const detail = error?.response?.data?.detail;
  if (status === 404 && typeof detail === 'string' && OTHER_CLUB.test(detail)) {
    return 'other-club';
  }
  return null;
};

const DEFAULT_TEXT = {
  upgrade: 'Names, clubs, match pages and highlights are revealed with Scout Pro.',
  'other-club':
    'Clubs and players see the pages of their own club. The other clubs appear as anonymous cards in Discover.',
};

/**
 * A page that is not open to this viewer, said as such rather than as an
 * error.
 * @param {Object} props
 * @param {'upgrade'|'other-club'} props.kind - Scout Pro lock, or another club's page
 * @param {React.ReactNode} props.title - Optional title (defaults per kind)
 * @param {React.ReactNode} props.text - Optional line on what is behind the lock
 * @param {string} props.backTo - The other-club panel: where to go instead
 * @param {string} props.backLabel - The label of that link
 */
export const LockedPanel = ({ kind = 'upgrade', title, text, backTo, backLabel }) => {
  const navigate = useNavigate();
  const { openUpgrade } = useRecruiter();
  const upgrade = kind === 'upgrade';
  const Icon = upgrade ? LockClosedIcon : BuildingOffice2Icon;

  return (
    <section className="rounded-xl border border-border bg-surface px-6 py-10 text-center">
      <Icon
        aria-hidden="true"
        className={`mx-auto h-9 w-9 ${upgrade ? 'text-theme-primary' : 'text-content-muted'}`}
      />
      <h2 className="mt-3 text-lg font-semibold text-content">
        {title || (upgrade ? 'Part of Scout Pro' : 'This page belongs to another club')}
      </h2>
      <p className="mx-auto mt-1.5 max-w-prose text-sm text-content-secondary">
        {text || DEFAULT_TEXT[kind]}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {upgrade ? (
          <>
            <Button icon={LockClosedIcon} onClick={openUpgrade}>
              Unlock Scout Pro
            </Button>
            <Button variant="secondary" onClick={() => navigate('/discover')}>
              Browse the cards
            </Button>
          </>
        ) : (
          backTo && (
            <Button variant="secondary" onClick={() => navigate(backTo)}>
              {backLabel || 'Back'}
            </Button>
          )
        )}
      </div>
    </section>
  );
};
