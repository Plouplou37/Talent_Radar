import { useState } from 'react';
import { FIELD, FieldMarkings, fieldPoint } from './FieldMarkings';
import './results.css';

/**
 * The events of a match where they happened. Highlights are larger and in the
 * action colour; the selected one is ringed. Hovering a dot names it.
 * @param {Object} props
 * @param {string} props.sport - Which field to draw
 * @param {Array} props.events - `{id, minute, label, player_name, x, y, highlight}`
 * @param {number|null} props.selectedId
 * @param {Function} props.onSelect - Called with the event of a clicked dot
 */
export const FieldMap = ({ sport, events, selectedId, onSelect }) => {
  const [hovered, setHovered] = useState(null);
  // Highlights and the selected event are drawn last: on top of the others.
  const ordered = [...events].sort(
    (a, b) =>
      Number(a.id === selectedId) - Number(b.id === selectedId) ||
      Number(a.highlight) - Number(b.highlight)
  );
  const tip = hovered ? fieldPoint(hovered.x, hovered.y) : null;

  return (
    <div>
      <div className="field-map">
        <svg viewBox={`0 0 ${FIELD.width} ${FIELD.height}`} role="img" aria-label="Field map">
          <FieldMarkings sport={sport} />
          {ordered.map(event => {
            const point = fieldPoint(event.x, event.y);
            const selected = event.id === selectedId;
            return (
              <g
                key={event.id}
                className={`field-dot ${event.highlight ? 'field-dot--highlight' : ''}`}
                onClick={() => onSelect(event)}
                onMouseEnter={() => setHovered(event)}
                onMouseLeave={() => setHovered(current => (current === event ? null : current))}
              >
                {selected && <circle className="field-dot__ring" cx={point.x} cy={point.y} r="3" />}
                <circle
                  className="field-dot__mark"
                  cx={point.x}
                  cy={point.y}
                  r={event.highlight || selected ? 1.5 : 0.9}
                />
                {/* A larger, invisible target. */}
                <circle cx={point.x} cy={point.y} r="2.4" fill="transparent" />
              </g>
            );
          })}
        </svg>
        {hovered && tip && (
          <div
            className="field-tooltip"
            style={{
              left: `${(tip.x / FIELD.width) * 100}%`,
              top: `${(tip.y / FIELD.height) * 100}%`,
            }}
          >
            <span className="font-semibold tabular-nums">{hovered.minute}&apos;</span>{' '}
            {hovered.label}
            {hovered.player_name && (
              <span className="text-content-secondary"> · {hovered.player_name}</span>
            )}
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-content-muted">
        <span>Direction of attack: left to right</span>
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            Highlight
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full bg-content-secondary opacity-60"
              aria-hidden="true"
            />
            Event
          </span>
        </span>
      </div>
    </div>
  );
};
