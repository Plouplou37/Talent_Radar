import { useLocation, useNavigate } from 'react-router-dom';
import { ROLES, useViewer } from '@/entities/viewer';

// The pages every role has: the switch leaves the viewer there. Any other
// page belongs to one role, and the switch goes back to the home page.
const sharedPage = path => path === '/' || path === '/discover' || path.startsWith('/players/');

/**
 * Who is looking: Recruiter, Club or Player. The demo has no sign-in; this
 * switch stands for it.
 */
export const RoleSwitch = ({ className = '' }) => {
  const { role, setRole } = useViewer();
  const navigate = useNavigate();
  const location = useLocation();

  const pick = next => {
    if (next === role) return;
    setRole(next);
    if (!sharedPage(location.pathname)) navigate('/');
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="eyebrow hidden whitespace-nowrap 2xl:inline">Viewing as</span>
      <div
        role="radiogroup"
        aria-label="Viewing as"
        className="inline-flex gap-0.5 rounded-lg border border-border bg-surface-bg p-0.5"
      >
        {ROLES.map(option => {
          const active = option.key === role;
          return (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => pick(option.key)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent-blue/60 ${
                active
                  ? 'bg-primary text-content-inverse'
                  : 'text-content-secondary hover:bg-surface-hover hover:text-content'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
