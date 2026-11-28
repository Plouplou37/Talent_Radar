import { useEffect, useId, useState } from 'react';
import { formatDate } from '@/shared/lib';

// The chart is drawn in pixels at the width of its box, so its text keeps the
// same size on a phone as on a desktop. Taller on a phone, where it is narrow.
const HEIGHT = { narrow: 230, wide: 240 };
const NARROW = 520;
const PAD = { top: 30, right: 20, bottom: 34, left: 36 };
// The first and the last point stay clear of the axis labels.
const INSET = 26;
// The least room a value label needs beside the next one.
const LABEL_ROOM = 30;
// The least room a date needs.
const DATE_ROOM = 64;

/** '2026-11-22' -> '22 Nov'. */
const shortDate = iso => formatDate(iso).replace(/\s\d{4}$/, '');

/** The width of a box, followed as it changes. The ref is a callback: the box may come later. */
const useWidth = () => {
  const [node, setNode] = useState(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!node) return undefined;
    setWidth(node.clientWidth);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, width];
};

/**
 * The overall rating after each analysed match, as a line.
 * @param {Object} props
 * @param {Array<{match_id, date, opponent, overall}>} props.history - Oldest first
 */
export const RatingHistory = ({ history = [] }) => {
  // The id React gives carries colons: left out, for the `url(#...)` of the fill.
  const gradient = `rating-history-${useId().replace(/:/g, '')}`;
  const [boxRef, measured] = useWidth();
  if (history.length === 0) return null;

  const width = measured || 720;
  const height = width < NARROW ? HEIGHT.narrow : HEIGHT.wide;

  const values = history.map(point => point.overall);
  const low = Math.floor(Math.min(...values) - 2);
  const high = Math.ceil(Math.max(...values) + 2);
  const span = Math.max(1, high - low);
  const left = PAD.left + INSET;
  const innerWidth = Math.max(1, width - left - PAD.right - INSET);
  const innerHeight = height - PAD.top - PAD.bottom;

  const x = index =>
    history.length === 1
      ? left + innerWidth / 2
      : left + (innerWidth * index) / (history.length - 1);
  const y = value => PAD.top + innerHeight * (1 - (value - low) / span);

  const points = history.map((point, index) => [x(index), y(point.overall)]);
  const line = points.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  const area = `${points[0][0]},${PAD.top + innerHeight} ${line} ${
    points[points.length - 1][0]
  },${PAD.top + innerHeight}`;

  // Four rules, on whole ratings.
  const step = Math.max(1, Math.ceil(span / 4));
  const rules = [];
  for (let value = Math.ceil(low / step) * step; value <= high; value += step) rules.push(value);

  // With many matches on a narrow chart, one value and one date in a few; the last always.
  const gap = history.length > 1 ? innerWidth / (history.length - 1) : innerWidth;
  const everyValue = Math.max(1, Math.ceil(LABEL_ROOM / gap));
  const everyDate = Math.max(1, Math.ceil(DATE_ROOM / gap));
  const last = history.length - 1;
  const shows = (index, every) => index === last || (index % every === 0 && last - index >= every);

  return (
    <div ref={boxRef} className="w-full">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block max-w-full"
        role="img"
        aria-label={`Overall rating after each match: ${history
          .map(point => Math.round(point.overall))
          .join(', ')}`}
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {rules.map(value => (
          <g key={value}>
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(value)}
              y2={y(value)}
              stroke="var(--color-border)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={y(value) + 4}
              textAnchor="end"
              fontSize="11"
              fill="var(--color-text-muted)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {value}
            </text>
          </g>
        ))}

        {history.length > 1 && <polygon points={area} fill={`url(#${gradient})`} />}
        {history.length > 1 && (
          <polyline
            points={line}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {history.map((point, index) => {
          const [px, py] = points[index];
          const isLast = index === last;
          return (
            <g key={point.match_id}>
              <title>
                {`${formatDate(point.date)} · ${point.opponent} · overall ${point.overall}`}
              </title>
              {/* A wide invisible target, for the tooltip. */}
              <circle cx={px} cy={py} r="16" fill="transparent" />
              <circle
                cx={px}
                cy={py}
                r={isLast ? 5.5 : 4}
                fill={isLast ? 'var(--color-primary)' : 'var(--color-bg)'}
                stroke="var(--color-primary)"
                strokeWidth="2.5"
              />
              {shows(index, everyValue) && (
                <text
                  x={px}
                  y={py - 12}
                  textAnchor="middle"
                  fontSize={isLast ? 14 : 12}
                  fontWeight="700"
                  fill={isLast ? 'var(--color-primary)' : 'var(--color-text)'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {Math.round(point.overall)}
                </text>
              )}
              {shows(index, everyDate) && (
                <text
                  x={px}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--color-text-muted)"
                >
                  {shortDate(point.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
