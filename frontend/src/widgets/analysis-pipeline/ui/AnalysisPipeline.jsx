import { EngineBadge, LoadingSpinner, ProgressBar } from '@/shared/ui';
import { formatElapsed, useElapsed } from '../lib/useElapsed';
import { ScanFrame } from './ScanFrame';
import { StageStepper } from './StageStepper';

/**
 * A match being analysed: the stages as they run, and what is being read.
 * @param {Object} props
 * @param {Object} props.match - The match view
 * @param {Object|null} props.run - Its run: `{stages, progress, simulated}`
 * @param {string|null} props.videoUrl - The footage, when the match has one
 * @param {React.ReactNode} props.fallback - Shown under the scan without footage
 */
export const AnalysisPipeline = ({ match, run, videoUrl, fallback }) => {
  const elapsed = useElapsed();
  const stages = run?.stages || [];
  const running = stages.find(stage => stage.status === 'running');
  const done = stages.filter(stage => stage.status === 'done').length;
  const finishing = stages.length > 0 && done === stages.length;

  let headline = 'Starting the analysis';
  if (running) headline = running.label;
  else if (finishing) headline = 'Publishing the results';

  return (
    <div className="grid gap-6 lg:grid-cols-5 animate-fade-in">
      <section
        aria-live="polite"
        className="lg:col-span-3 rounded-xl border border-theme-ai-border bg-surface"
      >
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <p className="eyebrow">Analysis in progress</p>
            <h2 className="mt-1 text-lg font-semibold text-content">{headline}</h2>
          </div>
          <EngineBadge />
        </header>

        <div className="px-5 pt-4">
          <div className="mb-2 flex items-center justify-between text-xs text-content-muted tabular-nums">
            <span>
              {stages.length
                ? `Stage ${Math.min(done + 1, stages.length)} of ${stages.length}`
                : 'Queued'}
            </span>
            <span>{formatElapsed(elapsed)}</span>
          </div>
          <ProgressBar value={run?.progress ?? 0} />
        </div>

        <div className="p-5">
          {stages.length ? (
            <StageStepper stages={stages} />
          ) : (
            <LoadingSpinner label="Starting the analysis" />
          )}
        </div>
      </section>

      <aside className="lg:col-span-2 flex flex-col gap-3">
        <ScanFrame label={videoUrl ? 'Reading the footage' : 'Sample footage'}>
          {videoUrl ? <video src={videoUrl} muted autoPlay loop playsInline /> : fallback}
        </ScanFrame>
        <div className="rounded-xl border border-border bg-surface px-4 py-3">
          <p className="text-sm font-medium text-content">
            {match.club?.name} vs {match.opponent}
          </p>
          <p className="mt-1 text-xs text-content-secondary">
            Every player of the squad gets the statistics of this match, a rating adjusted to the
            level of the league, and an updated card.
          </p>
          {run?.simulated && (
            <p className="mt-2 text-xs text-theme-ai">
              Demo: the engine is simulated. The stages are the ones of the real pipeline; the
              figures are drawn, not read from the video.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
};
