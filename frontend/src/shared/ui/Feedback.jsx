import { emptyState } from './styles';

/** A bar filled to `value` percent (0-100). */
export const ProgressBar = ({ value = 0, className = '' }) => {
  const percent = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`h-1.5 w-full overflow-hidden rounded-full bg-surface-hover ${className}`}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
};

/**
 * What a list shows when it has nothing to show.
 * @param {Object} props
 * @param {React.ComponentType} props.icon - Optional heroicon
 * @param {React.ReactNode} props.title - What is missing
 * @param {React.ReactNode} props.text - Optional line under the title
 * @param {React.ReactNode} props.action - Optional button
 */
export const EmptyState = ({ icon: Icon, title, text, action }) => (
  <div className={emptyState.wrapper}>
    {Icon && <Icon className={emptyState.icon} />}
    <p className={emptyState.title}>{title}</p>
    {text && <p className={emptyState.text}>{text}</p>}
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

/** A spinner, with an optional label next to it. */
export const LoadingSpinner = ({ label, className = '' }) => (
  <span
    role="status"
    className={`inline-flex items-center gap-2 text-sm text-content-secondary ${className}`}
  >
    <svg
      className="h-4 w-4 animate-spin text-theme-primary"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
    {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
  </span>
);

/** The spinner of a page that is loading. */
export const PageLoader = ({ label = 'Loading' }) => (
  <div className="flex min-h-[40vh] items-center justify-center">
    <LoadingSpinner label={label} />
  </div>
);
