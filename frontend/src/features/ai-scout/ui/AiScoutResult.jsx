import { AdjustmentsHorizontalIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { ExclamationTriangleIcon, SparklesIcon } from '@heroicons/react/16/solid';
import { PlayerCard } from '@/entities/player';
import { Badge, Button } from '@/shared/ui';

/** The AI's pick of rank `rank`: its card, and why it was picked. */
const Pick = ({ player, rank, footer }) => (
  <li className="relative flex w-[232px] max-w-[calc(100vw-5rem)] shrink-0 snap-start flex-col gap-2.5">
    <span
      className="absolute -top-2.5 left-1/2 z-[5] -translate-x-1/2 rounded-full border border-theme-ai-border bg-[#1b1729] px-2.5 py-0.5 text-xs font-bold tabular-nums text-theme-ai shadow-[0_4px_14px_-6px_rgba(0,0,0,0.9)]"
      title={`Rank ${rank} of the AI scout`}
    >
      #{rank}
    </span>
    <PlayerCard player={player} size="md" footer={footer} />
    {player.ai_reason && (
      <p className="flex flex-1 gap-2 rounded-lg border border-theme-ai-border/60 bg-theme-ai-bg px-3 py-2.5 text-xs leading-relaxed text-content-secondary">
        <SparklesIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-theme-ai" aria-hidden="true" />
        <span>{player.ai_reason}</span>
      </p>
    )}
  </li>
);

/**
 * What the AI scout found: its reading of the brief, the filters it chose,
 * what it had to loosen, then the ranked players. `cardFooter(player)`: what
 * goes under each card (the page's shortlist button).
 */
export const AiScoutResult = ({ result, onApply, onClear, cardFooter }) => {
  const players = result.players || [];
  const applied = result.applied || [];
  const relaxed = result.relaxed || [];

  return (
    <div className="animate-fade-in space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-3">
          {result.summary && (
            <blockquote className="border-l-2 border-theme-ai pl-3.5 text-base font-medium leading-snug text-content">
              “{result.summary}”
            </blockquote>
          )}

          {applied.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-content-muted">Read as</span>
              {applied.map(filter => (
                <Badge key={filter.key} variant="ai" size="md">
                  {filter.label}
                </Badge>
              ))}
            </div>
          )}

          {relaxed.map(sentence => (
            <p key={sentence} className="flex items-start gap-1.5 text-xs text-theme-warning">
              <ExclamationTriangleIcon className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {sentence}
            </p>
          ))}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={AdjustmentsHorizontalIcon}
            onClick={onApply}
            title="Put these filters in the search below, to refine them by hand"
          >
            Apply as filters
          </Button>
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
        </div>
      </div>

      {players.length > 0 ? (
        <div>
          <p className="eyebrow">
            {players.length === 1 ? 'The best fit' : `The ${players.length} best fits, ranked`}
          </p>
          <ol className="-mx-5 mt-1 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-3 pt-4 sm:-mx-6 sm:scroll-px-6 sm:px-6">
            {players.map((player, index) => (
              <Pick
                key={player.id}
                player={player}
                rank={index + 1}
                footer={cardFooter?.(player)}
              />
            ))}
          </ol>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-lg border border-border bg-surface-bg px-4 py-3.5">
          <UserGroupIcon className="h-5 w-5 shrink-0 text-content-muted" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-content">No card matches this brief yet</p>
            <p className="mt-0.5 text-sm text-content-muted">
              Ask for a little less, or apply these filters and loosen them by hand.
            </p>
          </div>
        </div>
      )}

      {result.model && <p className="text-xs text-content-muted">Model: {result.model}</p>}
    </div>
  );
};
