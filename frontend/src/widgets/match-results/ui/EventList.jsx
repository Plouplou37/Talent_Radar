import { useEffect, useRef } from 'react';
import { PlayIcon } from '@heroicons/react/24/outline';

/**
 * The events of a match, in the order of play. The selected one is kept in
 * view, inside the list only: the page does not move.
 * @param {Object} props
 * @param {Array} props.events - `{id, minute, label, player_name, highlight}`
 * @param {number|null} props.selectedId
 * @param {Function} props.onSelect - Called with the clicked event
 * @param {boolean} props.playable - The match has footage: a click plays the moment
 */
export const EventList = ({ events, selectedId, onSelect, playable = false }) => {
  const listRef = useRef(null);
  const selectedRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    const row = selectedRef.current;
    if (!list || !row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight;
  }, [selectedId]);

  if (!events.length) {
    return (
      <p className="rounded-xl border border-border bg-surface px-4 py-10 text-center text-sm text-content-muted">
        No event matches these filters.
      </p>
    );
  }

  return (
    <ul
      ref={listRef}
      className="relative max-h-[26rem] overflow-y-auto rounded-xl border border-border bg-surface"
    >
      {events.map(event => {
        const selected = event.id === selectedId;
        return (
          <li
            key={event.id}
            ref={selected ? selectedRef : undefined}
            className="border-b border-border last:border-b-0"
          >
            <button
              type="button"
              onClick={() => onSelect(event)}
              aria-pressed={selected}
              className={`group flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                selected ? 'bg-primary-dark' : 'hover:bg-surface-hover'
              }`}
            >
              <span className="w-10 shrink-0 text-sm font-semibold text-content tabular-nums">
                {event.minute}&apos;
              </span>
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  event.highlight ? 'bg-primary' : 'bg-border-hover'
                }`}
              />
              <span className="min-w-0 flex-1">
                <span
                  className={`text-sm ${event.highlight ? 'font-semibold text-content' : 'text-content'}`}
                >
                  {event.label}
                </span>
                {event.player_name && (
                  <span className="ml-2 text-sm text-content-secondary">{event.player_name}</span>
                )}
              </span>
              {playable && (
                <PlayIcon
                  aria-hidden="true"
                  className={`h-4 w-4 shrink-0 transition-opacity ${
                    selected
                      ? 'text-theme-primary opacity-100'
                      : 'text-content-muted opacity-0 group-hover:opacity-100'
                  }`}
                />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
};
