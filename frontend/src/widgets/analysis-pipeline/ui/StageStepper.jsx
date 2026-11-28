import {
  BoltIcon,
  ChartBarIcon,
  CheckIcon,
  FilmIcon,
  RectangleStackIcon,
  ScaleIcon,
  UsersIcon,
  ViewfinderCircleIcon,
} from '@heroicons/react/24/outline';
import './pipeline.css';

// The stages of the pipeline (backend/app/engine/pipeline.py), each with its sign.
const STAGE_ICONS = {
  ingest: FilmIcon,
  detect: ViewfinderCircleIcon,
  track: UsersIcon,
  events: BoltIcon,
  stats: ChartBarIcon,
  calibrate: ScaleIcon,
  cards: RectangleStackIcon,
};

const Spinner = () => (
  <svg
    className="h-4 w-4 animate-spin"
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path
      className="opacity-90"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
    />
  </svg>
);

const MARKER = {
  pending: 'border-border bg-surface-bg text-content-muted',
  running: 'border-theme-ai-border bg-theme-ai-bg text-theme-ai stage-marker--running',
  done: 'border-theme-ai-border bg-theme-ai-bg text-theme-ai',
};

const LABEL = {
  pending: 'text-content-muted',
  running: 'text-theme-ai',
  done: 'text-content',
};

/**
 * The stages of an analysis, top to bottom: pending, running, done with what
 * the stage found.
 * @param {Object} props
 * @param {Array<{key: string, label: string, status: string, detail: string}>} props.stages
 */
export const StageStepper = ({ stages }) => (
  <ol className="relative">
    {stages.map((stage, index) => {
      const status = MARKER[stage.status] ? stage.status : 'pending';
      const Icon = STAGE_ICONS[stage.key] || BoltIcon;
      const last = index === stages.length - 1;
      return (
        <li
          key={stage.key}
          className="relative flex gap-4 pb-5 last:pb-0"
          aria-current={status === 'running' ? 'step' : undefined}
        >
          {!last && (
            <span
              aria-hidden="true"
              className={`absolute left-[1.0625rem] top-9 bottom-0 w-px transition-colors duration-500 ${
                status === 'done' ? 'bg-theme-ai-border' : 'bg-border'
              }`}
            />
          )}
          <span
            className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-300 ${MARKER[status]}`}
          >
            {status === 'done' && <CheckIcon aria-hidden="true" className="h-4 w-4" />}
            {status === 'running' && <Spinner />}
            {status === 'pending' && <Icon aria-hidden="true" className="h-4 w-4" />}
          </span>
          <div className="min-w-0 flex-1 pt-1.5">
            <p className={`text-sm font-medium transition-colors duration-300 ${LABEL[status]}`}>
              {stage.label}
            </p>
            {status === 'running' && (
              <p className="mt-0.5 text-xs text-theme-ai opacity-80">In progress…</p>
            )}
            {status === 'done' && stage.detail && (
              <p className="stage-detail mt-0.5 text-xs text-content-secondary tabular-nums">
                {stage.detail}
              </p>
            )}
          </div>
        </li>
      );
    })}
  </ol>
);
