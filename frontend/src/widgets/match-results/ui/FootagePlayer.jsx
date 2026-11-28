import { forwardRef, useState } from 'react';
import './results.css';

/**
 * The footage of a match, with its events on a rail underneath: one tick per
 * event, placed where it happens in the video. The ref is the <video>.
 * @param {Object} props
 * @param {string} props.src - The address of the footage
 * @param {number} props.minutes - The length of a match of this sport
 * @param {Array} props.events - `{id, minute, t, label, player_name, highlight}`
 * @param {number|null} props.selectedId
 * @param {Function} props.onSelect - Called with the event of a clicked tick
 * @param {Function} props.onReady - Called once the video knows its length
 */
export const FootagePlayer = forwardRef(function FootagePlayer(
  { src, minutes, events, selectedId, onSelect, onReady },
  ref
) {
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);

  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-border bg-black">
        <video
          ref={ref}
          src={src}
          controls
          playsInline
          preload="metadata"
          className="block aspect-video w-full bg-black"
          onLoadedMetadata={onReady}
          onTimeUpdate={event => {
            const video = event.currentTarget;
            if (video.duration > 0) setProgress(video.currentTime / video.duration);
          }}
          onError={() => setFailed(true)}
        />
      </div>
      {failed && (
        <p className="mt-2 text-xs text-theme-warning">
          This browser cannot play this file. The events stay on the field map and in the list.
        </p>
      )}
      <div className="mt-3">
        <div className="event-rail" role="group" aria-label="Events in the footage">
          <span
            className="event-rail__playhead"
            style={{ left: `${Math.min(100, progress * 100)}%` }}
            aria-hidden="true"
          />
          {events.map(event => (
            <button
              key={event.id}
              type="button"
              title={`${event.minute}' ${event.label}${event.player_name ? ` · ${event.player_name}` : ''}`}
              aria-label={`${event.minute} minutes, ${event.label}${event.player_name ? `, ${event.player_name}` : ''}`}
              aria-pressed={event.id === selectedId}
              onClick={() => onSelect(event)}
              className={`event-tick ${event.highlight ? 'event-tick--highlight' : ''} ${
                event.id === selectedId ? 'event-tick--selected' : ''
              }`}
              style={{ left: `${Math.min(99.5, Math.max(0.5, event.t * 100))}%` }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[0.65rem] text-content-muted tabular-nums">
          <span>0&apos;</span>
          <span>{Math.round(minutes / 2)}&apos;</span>
          <span>{minutes}&apos;</span>
        </div>
      </div>
    </div>
  );
});
