import { ExclamationCircleIcon, KeyIcon } from '@heroicons/react/24/outline';
import { ArrowRightIcon, SparklesIcon } from '@heroicons/react/16/solid';
import { useLayoutEffect, useRef, useState } from 'react';
import { useMeta } from '@/entities/meta';
import { Button } from '@/shared/ui';
import { BRIEF_MAX, BRIEF_MIN, EXAMPLES, filterValues } from '../lib/brief';
import { useAiScout } from '../model/useAiScout';
import { AiScoutLoading } from './AiScoutLoading';
import { AiScoutResult } from './AiScoutResult';

const PLACEHOLDER = 'A fast left-back under 19 who defends well, in the west of France';

// The box grows with the brief, up to this height (then it scrolls).
const MAX_HEIGHT = 168;

/**
 * The AI scout of Discover: a recruiter describes the player they need, the AI
 * turns it into filters, searches every card and explains its picks.
 *
 * @param {Object} props
 * @param {(values: Object) => void} props.onApply - Put the AI's filters in the page's own:
 *   `{sport, position, …}` as address values, the unset ones left out
 * @param {(player: Object) => React.ReactNode} props.cardFooter - What goes under each card
 */
export const AiScoutPanel = ({ onApply, cardFooter, className = '' }) => {
  const { meta } = useMeta();
  const enabled = meta.ai?.enabled === true;
  const { search, result, loading, error, reset } = useAiScout();
  const [brief, setBrief] = useState('');
  const [asked, setAsked] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const box = useRef(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, MAX_HEIGHT)}px`;
  }, [brief]);

  const ready = enabled && !loading && brief.trim().length >= BRIEF_MIN;

  const run = text => {
    const query = text.trim();
    if (!enabled || loading || query.length < BRIEF_MIN) return;
    setAsked(query);
    setCollapsed(false);
    search(query.slice(0, BRIEF_MAX));
  };

  const pick = example => {
    setBrief(example);
    run(example);
  };

  const onKeyDown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      run(brief);
    }
  };

  const apply = () => {
    onApply?.(filterValues(result.filters));
    setCollapsed(true);
  };

  const clear = () => {
    reset();
    setCollapsed(false);
    setBrief('');
    box.current?.focus();
  };

  return (
    <section
      aria-labelledby="ai-scout-title"
      className={`relative overflow-hidden rounded-xl border border-theme-ai-border/70 p-5 sm:p-6 ${className}`}
      style={{
        background:
          'radial-gradient(120% 140% at 0% 0%, rgba(182, 156, 255, 0.13) 0%, transparent 42%), var(--color-surface)',
      }}
    >
      <div className="flex items-start gap-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-theme-ai-border bg-theme-ai-bg">
          <SparklesIcon className="h-[18px] w-[18px] text-theme-ai" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="ai-scout-title" className="text-base font-semibold text-content">
            AI scout
          </h2>
          <p className="mt-0.5 text-sm text-content-secondary">
            Describe the player you need. The AI turns it into filters, searches every card and
            explains its picks. No name ever leaves Talent Radar.
          </p>
        </div>
      </div>

      <form
        className="mt-4"
        onSubmit={event => {
          event.preventDefault();
          run(brief);
        }}
      >
        {enabled ? (
          <div className="rounded-xl border border-border-hover bg-surface-bg transition-[border-color,box-shadow] duration-150 focus-within:border-theme-ai focus-within:shadow-[0_0_0_3px_rgba(182,156,255,0.16)]">
            <label htmlFor="ai-scout-brief" className="sr-only">
              The player you need
            </label>
            <textarea
              id="ai-scout-brief"
              ref={box}
              rows={2}
              value={brief}
              maxLength={BRIEF_MAX}
              onChange={event => setBrief(event.target.value)}
              onKeyDown={onKeyDown}
              readOnly={loading}
              placeholder={PLACEHOLDER}
              className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-[0.9375rem] leading-relaxed text-content outline-none placeholder:text-content-muted"
            />
            <div className="flex items-center justify-between gap-3 px-3 pb-3 pl-4">
              <span className="hidden text-xs text-content-muted sm:inline">
                {brief.length > BRIEF_MAX - 80 ? (
                  <span className="tabular-nums">
                    {brief.length} / {BRIEF_MAX}
                  </span>
                ) : (
                  <>
                    <kbd className="font-sans font-semibold text-content-secondary">Enter</kbd> to
                    search,{' '}
                    <kbd className="font-sans font-semibold text-content-secondary">
                      Shift+Enter
                    </kbd>{' '}
                    for a new line
                  </>
                )}
              </span>
              <Button
                type="submit"
                disabled={!ready}
                loading={loading}
                className="ml-auto max-sm:w-full"
              >
                {loading ? 'Searching' : 'Find players'}
                {!loading && <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />}
              </Button>
            </div>
          </div>
        ) : (
          // Without a key: the same box, on one line, that sends nothing.
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-bg p-1.5 pl-4 opacity-60">
            <label htmlFor="ai-scout-brief" className="sr-only">
              The player you need
            </label>
            <textarea
              id="ai-scout-brief"
              rows={1}
              disabled
              placeholder={PLACEHOLDER}
              className="block min-w-0 flex-1 cursor-not-allowed resize-none truncate bg-transparent py-1.5 text-[0.9375rem] text-content outline-none placeholder:text-content-muted"
            />
            <Button type="submit" size="sm" disabled>
              Find players
            </Button>
          </div>
        )}
      </form>

      {!enabled ? (
        <p className="mt-3 flex items-start gap-2 text-sm text-content-secondary">
          <KeyIcon className="mt-0.5 h-4 w-4 shrink-0 text-theme-ai" aria-hidden="true" />
          <span>
            The AI scout needs an OpenAI API key: set{' '}
            <code className="rounded bg-surface-hover px-1 py-px text-[0.8125rem] text-content">
              OPENAI_API_KEY
            </code>{' '}
            in{' '}
            <code className="rounded bg-surface-hover px-1 py-px text-[0.8125rem] text-content">
              backend/.env
            </code>{' '}
            and restart the backend.
          </span>
        </p>
      ) : loading ? (
        <div className="mt-5">
          <AiScoutLoading />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-5 flex flex-col gap-3 rounded-lg border border-theme-error-border bg-theme-error-bg px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2 text-sm text-content">
            <ExclamationCircleIcon
              className="mt-0.5 h-4 w-4 shrink-0 text-theme-error"
              aria-hidden="true"
            />
            {error}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="shrink-0 self-start sm:self-auto"
            onClick={() => run(asked || brief)}
          >
            Try again
          </Button>
        </div>
      ) : result && collapsed ? (
        <div className="mt-4 flex flex-col gap-2 border-t border-theme-ai-border/30 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-sm text-content-secondary">
            <span className="font-semibold text-theme-ai">Applied to the filters below.</span>{' '}
            {result.summary}
          </p>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" size="sm" onClick={() => setCollapsed(false)}>
              Show the AI picks
            </Button>
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear
            </Button>
          </div>
        </div>
      ) : result ? (
        <div className="mt-5 border-t border-theme-ai-border/30 pt-5">
          <AiScoutResult result={result} onApply={apply} onClear={clear} cardFooter={cardFooter} />
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-content-muted">Try</span>
          {EXAMPLES.map(example => (
            <button
              key={example}
              type="button"
              onClick={() => pick(example)}
              className="rounded-full border border-border-hover px-3 py-1 text-left text-xs font-medium text-content-secondary transition-colors hover:border-theme-ai-border hover:bg-theme-ai-bg hover:text-theme-ai focus:outline-hidden focus-visible:ring-2 focus-visible:ring-theme-ai/50"
            >
              {example}
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
