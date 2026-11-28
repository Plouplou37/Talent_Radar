import { CheckIcon } from '@heroicons/react/16/solid';
import { useEffect, useState } from 'react';
import { STEPS } from '../lib/brief';

/**
 * The wait of a search (5 to 20 seconds): a progress line and the three real
 * steps, which advance on a timer since the answer comes in one piece.
 */
export const AiScoutLoading = () => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const began = Date.now();
    const timer = setInterval(() => setElapsed(Date.now() - began), 200);
    return () => clearInterval(timer);
  }, []);

  // Fast at first, then slower and slower: it never reaches the end on its own.
  const progress = 4 + 88 * (1 - Math.exp(-elapsed / 7000));
  const current = STEPS.reduce((reached, step, index) => (elapsed >= step.at ? index : reached), 0);

  return (
    <div role="status" aria-live="polite" className="animate-fade-in">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-theme-ai">{STEPS[current].label}…</span>
        <span className="tabular-nums text-content-muted">{Math.floor(elapsed / 1000)} s</span>
      </div>

      <div className="relative mt-2 h-1 overflow-hidden rounded-full bg-theme-ai-bg">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-theme-ai transition-[width] duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
        <div
          className="absolute inset-y-0 w-10 animate-pulse rounded-full bg-white/60 blur-[3px] transition-[left] duration-300 ease-out"
          style={{ left: `calc(${progress}% - 2.5rem)` }}
        />
      </div>

      <ol className="mt-4 grid gap-2 sm:grid-cols-3 sm:gap-3">
        {STEPS.map((step, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <li
              key={step.label}
              aria-current={active ? 'step' : undefined}
              className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors duration-300 ${
                active
                  ? 'border-theme-ai-border bg-theme-ai-bg'
                  : done
                    ? 'border-theme-ai-border/40 bg-transparent'
                    : 'border-border bg-transparent'
              }`}
            >
              <span
                className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.6875rem] font-bold tabular-nums ${
                  done
                    ? 'bg-theme-ai text-content-inverse'
                    : active
                      ? 'border border-theme-ai text-theme-ai'
                      : 'border border-border-hover text-content-muted'
                }`}
              >
                {done ? (
                  <CheckIcon className="h-3.5 w-3.5" />
                ) : active ? (
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inset-0 animate-ping rounded-full bg-theme-ai opacity-70" />
                    <span className="relative h-2 w-2 rounded-full bg-theme-ai" />
                  </span>
                ) : (
                  index + 1
                )}
              </span>
              <span className="min-w-0">
                <span
                  className={`block text-sm font-semibold ${
                    active ? 'text-content' : done ? 'text-content-secondary' : 'text-content-muted'
                  }`}
                >
                  {step.label}
                </span>
                <span className="block text-xs text-content-muted">{step.hint}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
