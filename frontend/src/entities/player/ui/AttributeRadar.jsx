import { useMeta } from '@/entities/meta';
import { resolveSport } from '../lib/tiers';

// Ratings rarely go under 30: the centre of the radar stands for 20, so that
// two players do not draw the same shape.
const FLOOR = 20;
const CEILING = 100;
const RINGS = [40, 60, 80, 100];

/**
 * The attributes of a card as a radar.
 * @param {Object} props
 * @param {string|Object} props.sport - The key of the sport, or its description
 * @param {Object} props.attributes - Attribute key -> rating out of 100
 * @param {Object} props.compare - A second set, drawn underneath (an earlier card, another player)
 * @param {number} props.size - Width and height, in pixels
 */
export const AttributeRadar = ({ sport, attributes = {}, compare, size = 280, className = '' }) => {
  const { sportOf } = useMeta();
  const description = resolveSport(sport, sportOf);
  const axes = description?.attributes || [];
  if (axes.length < 3) return null;

  const pad = 44;
  const center = size / 2;
  const radius = size / 2 - pad;
  const angle = index => (Math.PI * 2 * index) / axes.length - Math.PI / 2;
  const point = (index, value) => {
    const share = Math.max(0, Math.min(1, (value - FLOOR) / (CEILING - FLOOR)));
    return [
      center + Math.cos(angle(index)) * radius * share,
      center + Math.sin(angle(index)) * radius * share,
    ];
  };
  const polygon = values =>
    axes
      .map((axis, index) => point(index, values?.[axis.key] ?? FLOOR))
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      className={`max-w-full h-auto ${className}`}
      role="img"
      aria-label={`Attributes: ${axes
        .map(axis => `${axis.label} ${attributes?.[axis.key] ?? '-'}`)
        .join(', ')}`}
    >
      {RINGS.map(ring => (
        <polygon
          key={ring}
          points={polygon(Object.fromEntries(axes.map(axis => [axis.key, ring])))}
          fill="none"
          stroke="var(--color-border)"
          strokeWidth={ring === 100 ? 1.25 : 1}
        />
      ))}
      {axes.map((axis, index) => {
        const [x, y] = point(index, CEILING);
        return (
          <line
            key={axis.key}
            x1={center}
            y1={center}
            x2={x}
            y2={y}
            stroke="var(--color-border)"
            strokeWidth="1"
          />
        );
      })}

      {compare && (
        <polygon
          points={polygon(compare)}
          fill="color-mix(in srgb, var(--color-text-muted) 12%, transparent)"
          stroke="var(--color-text-muted)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          strokeLinejoin="round"
        />
      )}
      <polygon
        points={polygon(attributes)}
        fill="color-mix(in srgb, var(--color-primary) 18%, transparent)"
        stroke="var(--color-primary)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {axes.map((axis, index) => {
        const [x, y] = point(index, attributes?.[axis.key] ?? FLOOR);
        return <circle key={axis.key} cx={x} cy={y} r="3" fill="var(--color-primary)" />;
      })}

      {axes.map((axis, index) => {
        const reach = radius + 16;
        const x = center + Math.cos(angle(index)) * reach;
        const y = center + Math.sin(angle(index)) * reach;
        const cos = Math.cos(angle(index));
        const anchor = Math.abs(cos) < 0.3 ? 'middle' : cos > 0 ? 'start' : 'end';
        return (
          <g key={axis.key}>
            <title>{axis.label}</title>
            <text
              x={x}
              y={y - 2}
              textAnchor={anchor}
              fontSize="10"
              fontWeight="600"
              letterSpacing="0.08em"
              fill="var(--color-text-muted)"
            >
              {axis.abbr}
            </text>
            <text
              x={x}
              y={y + 12}
              textAnchor={anchor}
              fontSize="13"
              fontWeight="700"
              fill="var(--color-text)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {attributes?.[axis.key] ?? '-'}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
