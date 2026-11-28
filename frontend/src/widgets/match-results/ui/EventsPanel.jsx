import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// A widget inside a widget: the heat map is drawn by its own slice, which the
// profile page uses too (and which knows nothing of the match).
import { HeatMap, hasHeat } from '@/widgets/heat-map';
import { EventList } from './EventList';
import { FieldMap } from './FieldMap';
import { FootagePlayer } from './FootagePlayer';

const VIEWS = [
  { key: 'events', label: 'Events' },
  { key: 'heat', label: 'Heat map' },
];

const SCOPES = [
  { key: 'all', label: 'All events' },
  { key: 'highlights', label: 'Highlights' },
];

/**
 * The events of a match, three ways: on the footage, on the field, in a list.
 * Selecting one anywhere selects it everywhere, and plays its moment when the
 * match has footage.
 * @param {Object} props
 * @param {Object} props.match - The match view
 * @param {Array} props.events - The events of the match
 * @param {Array} props.players - The players of the match, each with its `heatmap`
 * @param {string|null} props.videoUrl - The footage, when the match has one
 * @param {number|null} props.initialT - A moment to open on, from 0 to 1 (`?t=`)
 */
export const EventsPanel = ({ match, events, players: rows = [], videoUrl, initialT = null }) => {
  const videoRef = useRef(null);
  // A moment asked for before the video knows its length.
  const pendingSeek = useRef(null);
  const [selectedId, setSelectedId] = useState(null);
  const [scope, setScope] = useState('all');
  const [playerId, setPlayerId] = useState('');
  // With a player chosen: his events on the field, or where he played.
  const [view, setView] = useState('heat');

  const seek = useCallback(t => {
    const video = videoRef.current;
    if (!video) return;
    if (Number.isFinite(video.duration) && video.duration > 0) {
      video.currentTime = Math.max(0, Math.min(video.duration - 0.2, t * video.duration));
      // A browser may refuse to play without a click: the video then waits at the moment.
      video.play().catch(() => {});
    } else {
      pendingSeek.current = t;
    }
  }, []);

  const handleReady = useCallback(() => {
    if (pendingSeek.current === null) return;
    const t = pendingSeek.current;
    pendingSeek.current = null;
    seek(t);
  }, [seek]);

  const select = useCallback(
    event => {
      setSelectedId(event.id);
      seek(event.t);
    },
    [seek]
  );

  // A link to a moment (a highlight of a profile): the closest event is
  // selected, and the footage goes there.
  useEffect(() => {
    if (initialT === null || initialT === undefined) return;
    const closest = events.reduce(
      (best, event) =>
        best === null || Math.abs(event.t - initialT) < Math.abs(best.t - initialT) ? event : best,
      null
    );
    if (closest) setSelectedId(closest.id);
    seek(initialT);
  }, [initialT, events, seek]);

  const players = useMemo(() => {
    const names = new Map();
    events.forEach(event => {
      if (!names.has(event.player_id)) names.set(event.player_id, event.player_name || 'Player');
    });
    // A player with no event still has his heat map.
    rows.forEach(row => {
      const id = row.player?.id;
      if (id != null && !names.has(id) && hasHeat(row.heatmap)) {
        names.set(id, row.player.full_name || 'Player');
      }
    });
    return [...names.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [events, rows]);

  const chosen = useMemo(
    () => (playerId === '' ? null : rows.find(row => String(row.player?.id) === playerId) || null),
    [rows, playerId]
  );
  const chosenName = players.find(player => String(player.id) === playerId)?.name || '';

  const visible = useMemo(
    () =>
      events.filter(
        event =>
          (scope === 'all' || event.highlight) &&
          (playerId === '' || String(event.player_id) === playerId)
      ),
    [events, scope, playerId]
  );

  const filters = (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="group"
        aria-label="Which events"
        className="inline-flex gap-1 rounded-lg border border-border bg-surface-bg p-1"
      >
        {SCOPES.map(option => (
          <button
            key={option.key}
            type="button"
            aria-pressed={scope === option.key}
            onClick={() => setScope(option.key)}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
              scope === option.key
                ? 'bg-surface-hover text-content'
                : 'text-content-secondary hover:text-content'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <select
        aria-label="Player"
        value={playerId}
        onChange={event => setPlayerId(event.target.value)}
        className="form-input min-w-48"
      >
        <option value="">All players</option>
        {players.map(player => (
          <option key={player.id} value={String(player.id)}>
            {player.name}
          </option>
        ))}
      </select>
      <span className="text-sm text-content-muted tabular-nums">
        {visible.length} of {events.length} events
      </span>
    </div>
  );

  const heatShown = Boolean(chosen) && view === 'heat';
  const map = (
    <div className="flex flex-col gap-3">
      {chosen && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="What the field shows"
            className="inline-flex gap-1 rounded-lg border border-border bg-surface-bg p-1"
          >
            {VIEWS.map(option => (
              <button
                key={option.key}
                type="button"
                aria-pressed={view === option.key}
                onClick={() => setView(option.key)}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
                  view === option.key
                    ? 'bg-surface-hover text-content'
                    : 'text-content-secondary hover:text-content'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {heatShown && (
            <span className="text-sm text-content-secondary">
              {chosenName}
              <span className="text-content-muted">, {chosen.minutes} minutes</span>
            </span>
          )}
        </div>
      )}
      {heatShown ? (
        <HeatMap
          sport={match.sport}
          grid={chosen.heatmap}
          caption="Where the player was during this match: a position in every sampled frame (simulated in this demo)."
        />
      ) : (
        <FieldMap sport={match.sport} events={visible} selectedId={selectedId} onSelect={select} />
      )}
    </div>
  );
  const list = (
    <EventList
      events={visible}
      selectedId={selectedId}
      onSelect={select}
      playable={Boolean(videoUrl)}
    />
  );

  if (!videoUrl) {
    return (
      <div className="flex flex-col gap-5">
        {filters}
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            {map}
            <p className="mt-3 text-xs text-content-muted">
              This match was analysed on sample footage: its events are placed on the field, with no
              video to play.
            </p>
          </div>
          {list}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {filters}
      <div className="grid gap-6 lg:grid-cols-2">
        <FootagePlayer
          ref={videoRef}
          src={videoUrl}
          minutes={match.minutes}
          events={visible}
          selectedId={selectedId}
          onSelect={select}
          onReady={handleReady}
        />
        {map}
      </div>
      {list}
    </div>
  );
};
