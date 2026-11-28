import { LockClosedIcon } from '@heroicons/react/24/outline';
import { useRecruiter } from '@/entities/recruiter';
import { Button } from '@/shared/ui';

/**
 * The notice of a recruiter on the free plan: what is hidden, and the way to
 * Scout Pro. Shows nothing once the package is paid.
 */
export const UpgradeBanner = ({ className = '' }) => {
  const { isPro, openUpgrade } = useRecruiter();
  if (isPro) return null;
  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border border-border bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="flex items-start gap-3">
        <LockClosedIcon className="mt-0.5 h-5 w-5 shrink-0 text-theme-primary" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-content">You are browsing anonymous profiles</p>
          <p className="mt-0.5 text-sm text-content-secondary">
            Cards, ratings and statistics are free. Scout Pro reveals the name and the club behind
            each card, and opens contact requests.
          </p>
        </div>
      </div>
      <Button className="shrink-0" onClick={openUpgrade}>
        Unlock Scout Pro
      </Button>
    </div>
  );
};
