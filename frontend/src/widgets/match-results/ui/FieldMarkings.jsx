// The drawing of a field, in a 100 x 64 box: the playing area sits 2 units
// inside it. The club attacks from left to right.
export const FIELD = { width: 100, height: 64, pad: 2 };

/** An event's position (0..100 along the length and across the width) in the box. */
export const fieldPoint = (x, y) => ({
  x: FIELD.pad + (x / 100) * (FIELD.width - 2 * FIELD.pad),
  y: FIELD.pad + (y / 100) * (FIELD.height - 2 * FIELD.pad),
});

const LINE = {
  fill: 'none',
  stroke: 'var(--color-border-hover, #364252)',
  strokeWidth: 1.2,
  vectorEffect: 'non-scaling-stroke',
};
const DASHED = { ...LINE, strokeDasharray: '4 4' };
const MARK = { fill: 'var(--color-border-hover, #364252)', stroke: 'none' };

// The marks of the left half of each field; the right half is the same, mirrored.
const HALVES = {
  football: (
    <>
      <rect x="2" y="17" width="14" height="30" style={LINE} />
      <rect x="2" y="25" width="5" height="14" style={LINE} />
      <path d="M16 26.5 A 7 7 0 0 1 16 37.5" style={LINE} />
      <circle cx="11.5" cy="32" r="0.5" style={MARK} />
      <rect x="0.7" y="28.5" width="1.3" height="7" style={LINE} />
    </>
  ),
  basketball: (
    <>
      <rect x="2" y="24" width="17" height="16" style={LINE} />
      <path d="M19 26 A 6 6 0 0 1 19 38" style={LINE} />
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
      <rect x="0.7" y="28" width="1.3" height="8" style={LINE} />
    </>
  ),
  rugby: (
    <>
      <line x1="10" y1="2" x2="10" y2="62" style={LINE} />
      <line x1="28" y1="2" x2="28" y2="62" style={LINE} />
      <line x1="43" y1="2" x2="43" y2="62" style={DASHED} />
      <path d="M10 29.5 V34.5 M8.4 29.5 H10 M8.4 34.5 H10" style={LINE} />
    </>
  ),
};

const CENTRES = {
  football: (
    <>
      <circle cx="50" cy="32" r="7" style={LINE} />
      <circle cx="50" cy="32" r="0.5" style={MARK} />
    </>
  ),
  basketball: <circle cx="50" cy="32" r="5" style={LINE} />,
  handball: null,
  rugby: null,
};

/**
 * The lines of a field, to draw inside an <svg viewBox="0 0 100 64">.
 * @param {Object} props
 * @param {string} props.sport - football, basketball, handball or rugby
 */
export const FieldMarkings = ({ sport }) => {
  const key = HALVES[sport] ? sport : 'football';
  return (
    <g>
      <rect
        x="0"
        y="0"
        width={FIELD.width}
        height={FIELD.height}
        style={{ fill: 'var(--color-bg, #0b0e13)' }}
      />
      <rect
        x={FIELD.pad}
        y={FIELD.pad}
        width={FIELD.width - 2 * FIELD.pad}
        height={FIELD.height - 2 * FIELD.pad}
        rx="0.6"
        style={{ ...LINE, fill: 'var(--color-surface, #131821)' }}
      />
      <line x1="50" y1={FIELD.pad} x2="50" y2={FIELD.height - FIELD.pad} style={LINE} />
      {CENTRES[key]}
      <g>{HALVES[key]}</g>
      <g transform={`translate(${FIELD.width} 0) scale(-1 1)`}>{HALVES[key]}</g>
    </g>
  );
};

/**
 * A field on its own, with nothing on it: what a match without footage shows
 * while it is analysed.
 */
export const FieldSketch = ({ sport, className = '' }) => (
  <svg
    viewBox={`0 0 ${FIELD.width} ${FIELD.height}`}
    className={className}
    role="img"
    aria-label="Drawing of the field"
  >
    <FieldMarkings sport={sport} />
  </svg>
);
