import { useMemo, useState } from 'react';
import { formatDate } from '@/shared/lib';
import { Card, EngineBadge } from '@/shared/ui';
import { zoneShares } from '../lib/density';
import { HeatMap } from './HeatMap';

const SHORT_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** '2026-11-22' -> '22 Nov', whatever the time zone of the browser. */
const shortDate = iso => {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!day) return iso || '';
  return SHORT_DATE.format(new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])));
};

// How the length of the field splits, per sport: thirds, or the two halves of
// a court.
const LENGTH = {
  basketball: ['Back court', 'Front court'],
  default: ['Own third', 'Middle third', 'Final third'],
};
const WIDTH = ['Left', 'Centre', 'Right'];
const BARS = ['rgba(38, 205, 180, 0.75)', 'rgba(150, 232, 98, 0.8)', 'rgba(200, 245, 66, 0.95)'];

const halves = grid => {
  const cols = grid[0]?.length || 0;
  let back = 0;
  let front = 0;
  grid.forEach(row =>
    row.forEach((cell, c) => {
      if (c < cols / 2) back += cell;
      else front += cell;
    })
  );
  const total = back + front || 1;
  return [Math.round((100 * back) / total), Math.round((100 * front) / total)];
};

const Split = ({ title, labels, values }) => (
  <div>
    <div className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-content-muted">
      {title}
    </div>
    <div className="heat-split__bar" aria-hidden="true">
      {values.map((value, i) => (
        <span
          key={labels[i]}
          style={{ width: `${value}%`, background: BARS[values.length === 2 ? i + 1 : i] }}
        />
      ))}
    </div>
    <dl className={`mt-2 grid gap-2 ${values.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      {values.map((value, i) => (
        <div key={labels[i]}>
          <dt className="text-xs text-content-muted">{labels[i]}</dt>
          <dd className="text-base font-semibold tabular-nums text-content">{value}%</dd>
        </div>
      ))}
    </dl>
  </div>
);

/**
 * The heat map of a profile: the season, or one match at a time.
 * @param {Object} props
 * @param {Object} props.profile - `GET /api/players/{id}`: `{player, heatmaps, matches, season}`
 * @param {Object|string} props.sport - The sport (entities/meta) or its key
 */
export const PlayerHeatMapSection = ({ profile, sport }) => {
  const heat = profile?.heatmaps;
  const [selected, setSelected] = useState('season');
  const sportKey = (typeof sport === 'string' ? sport : sport?.key) || profile?.player?.sport;
  const name = profile?.player?.first_name || 'the player';
  const matchList = heat?.matches || [];
  const current = matchList.find(m => String(m.match_id) === selected) || null;
  const grid = current ? current.grid : heat?.season;
  const shares = useMemo(
    () => (grid ? zoneShares(grid, heat?.cols || 20, heat?.rows || 12) : null),
    [grid, heat?.cols, heat?.rows]
  );
  if (!heat) return null;

  const logRow = current
    ? (profile.matches || []).find(m => m.match_id === current.match_id)
    : null;
  const analysed = profile.season?.matches ?? matchList.length;
  const caption = current
    ? `${formatDate(current.date)} ${logRow && !logRow.home ? 'at' : 'vs'} ${current.opponent}${
        logRow ? `, ${logRow.minutes} minutes played` : ''
      }.`
    : shares
      ? `The season: ${analysed} analysed ${analysed === 1 ? 'match' : 'matches'} together.`
      : 'No analysed match yet.';
  const lengthLabels = LENGTH[sportKey] || LENGTH.default;
  const lengthValues = shares && (sportKey === 'basketball' ? halves(grid) : shares.length);

  return (
    <Card title="Heat map" description={`Where ${name} plays, from the analysed matches`}>
      {matchList.length > 0 && (
        <div role="group" aria-label="Which matches" className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="heat-chip"
            aria-pressed={selected === 'season'}
            onClick={() => setSelected('season')}
          >
            Season
          </button>
          {matchList.map(match => (
            <button
              key={match.match_id}
              type="button"
              className="heat-chip"
              aria-pressed={selected === String(match.match_id)}
              onClick={() => setSelected(String(match.match_id))}
            >
              <span className="tabular-nums text-content-muted">{shortDate(match.date)}</span>
              vs {match.opponent}
            </button>
          ))}
        </div>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,46rem)_minmax(12rem,1fr)]">
        <HeatMap sport={sportKey} grid={grid} cols={heat.cols} rows={heat.rows} caption={caption} />
        <div className="flex flex-col gap-5">
          {shares ? (
            <>
              <Split title="Along the field" labels={lengthLabels} values={lengthValues} />
              <Split title="Across the field" labels={WIDTH} values={shares.width} />
            </>
          ) : (
            <p className="text-sm text-content-muted">
              The map fills in with the first analysed match.
            </p>
          )}
          <div className="flex flex-col items-start gap-2 border-t border-border pt-4">
            <EngineBadge />
            <p className="text-xs leading-relaxed text-content-muted">
              Simulated in this demo: drawn from the role of the player, not read from the footage.
              An engine that tracks the players fills the same map.
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
};
