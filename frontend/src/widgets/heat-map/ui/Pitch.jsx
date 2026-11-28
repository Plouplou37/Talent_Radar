// The field under a heat map, in a 100 x 64 box: the playing area sits 2
// units inside it (x 2..98, y 2..62). The club attacks from left to right.
export const BOX = { width: 100, height: 64, pad: 2 };

const LINE = {
  fill: 'none',
  stroke: 'rgba(232, 236, 242, 0.26)',
  strokeWidth: 1,
  vectorEffect: 'non-scaling-stroke',
};
const FAINT = { ...LINE, stroke: 'rgba(232, 236, 242, 0.14)' };
const DASHED = { ...LINE, strokeDasharray: '3 3' };
const MARK = { fill: 'rgba(232, 236, 242, 0.32)', stroke: 'none' };

// The marks of the left half of each field; the right half is the same,
// mirrored. Same geometry as the field map of a match.
const HALVES = {
  football: (
    <>
      <rect x="2" y="17" width="14" height="30" style={LINE} />
      <rect x="2" y="25" width="5" height="14" style={LINE} />
      <path d="M16 26.5 A 7 7 0 0 1 16 37.5" style={LINE} />
      <circle cx="11.5" cy="32" r="0.45" style={MARK} />
      <rect x="0.6" y="28.5" width="1.4" height="7" style={LINE} />
    </>
  ),
  basketball: (
    <>
      <rect x="2" y="24" width="17" height="16" style={LINE} />
      <path d="M19 26 A 6 6 0 0 1 19 38" style={LINE} />
      <path d="M19 26 A 6 6 0 0 0 19 38" style={DASHED} />
      <path d="M2 7 H12 A 27 25 0 0 1 12 57 H2" style={LINE} />
      <line x1="5" y1="28.5" x2="5" y2="35.5" style={LINE} />
      <circle cx="6.6" cy="32" r="1.2" style={LINE} />
    </>
  ),
  handball: (
    <>
      <path d="M2 14 Q 21 14 21 32 Q 21 50 2 50" style={LINE} />
      <path d="M2 7 Q 31 7 31 32 Q 31 57 2 57" style={DASHED} />
      <line x1="24" y1="31" x2="24" y2="33" style={LINE} />
      <rect x="0.6" y="28" width="1.4" height="8" style={LINE} />
    </>
  ),
  rugby: (
    <>
      <rect x="2" y="2" width="8" height="60" style={{ fill: 'rgba(232, 236, 242, 0.025)' }} />
      <line x1="10" y1="2" x2="10" y2="62" style={LINE} />
      <line x1="28" y1="2" x2="28" y2="62" style={LINE} />
      <line x1="43" y1="2" x2="43" y2="62" style={DASHED} />
      <line x1="10" y1="6" x2="98" y2="6" style={{ ...FAINT, strokeDasharray: '2 4' }} />
      <line x1="10" y1="58" x2="98" y2="58" style={{ ...FAINT, strokeDasharray: '2 4' }} />
      <path d="M10 29.5 V34.5 M8.4 29.5 H10 M8.4 34.5 H10" style={LINE} />
    </>
  ),
};

const CENTRES = {
  football: (
    <>
      <circle cx="50" cy="32" r="7" style={LINE} />
      <circle cx="50" cy="32" r="0.45" style={MARK} />
    </>
  ),
  basketball: <circle cx="50" cy="32" r="5" style={LINE} />,
  handball: null,
  rugby: null,
};

// Mowing stripes on grass, a plain floor indoors.
const GRASS = { football: 12, rugby: 10 };

/**
 * One layer of the field: the ground (under the heat) or its lines (over it).
 * @param {Object} props
 * @param {string} props.sport - football, basketball, handball or rugby
 * @param {'ground'|'lines'} props.layer
 */
export const Pitch = ({ sport, layer }) => {
  const key = HALVES[sport] ? sport : 'football';
  const inner = { x: BOX.pad, y: BOX.pad, w: BOX.width - 2 * BOX.pad, h: BOX.height - 2 * BOX.pad };

  if (layer === 'ground') {
    const stripes = GRASS[key] || 0;
    return (
      <svg viewBox={`0 0 ${BOX.width} ${BOX.height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id={`heat-ground-${key}`} cx="50%" cy="50%" r="75%">
            <stop offset="0%" stopColor="#141b25" />
            <stop offset="100%" stopColor="#0d1219" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width={BOX.width} height={BOX.height} fill="#0a0d12" />
        <rect
          x={inner.x}
          y={inner.y}
          width={inner.w}
          height={inner.h}
          rx="0.6"
          fill={`url(#heat-ground-${key})`}
        />
        {Array.from({ length: stripes }, (_, i) =>
          i % 2 === 0 ? (
            <rect
              key={i}
              x={inner.x + (i * inner.w) / stripes}
              y={inner.y}
              width={inner.w / stripes}
              height={inner.h}
              fill="rgba(255, 255, 255, 0.018)"
            />
          ) : null
        )}
      </svg>
    );
  }

  return (
    <svg viewBox={`0 0 ${BOX.width} ${BOX.height}`} preserveAspectRatio="none" aria-hidden="true">
      <rect x={inner.x} y={inner.y} width={inner.w} height={inner.h} rx="0.6" style={LINE} />
      <line x1="50" y1={inner.y} x2="50" y2={inner.y + inner.h} style={LINE} />
      {CENTRES[key]}
      <g>{HALVES[key]}</g>
      <g transform={`translate(${BOX.width} 0) scale(-1 1)`}>{HALVES[key]}</g>
    </svg>
  );
};
