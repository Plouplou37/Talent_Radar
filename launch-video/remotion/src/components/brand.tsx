import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { C } from '../theme';
import { clamp } from './core';

/**
 * The TR monogram, redrawn from brand/mark-light.png (348 x 206 units):
 * a T and an R with the halfway line (the gap between them) and the centre
 * circle (a ring cut out of both letters).
 */
export const MARK = {
  w: 348,
  h: 206,
  T: 'M24 6 H174 V200 H84 V51 H9 Z',
  R: 'M183 6 H290 C322 6 345 28 345 58 V88 C345 115 325 138 290 142 L347 201 H281 L222 145 H219 V201 H183 Z M219 51 H267 A22 22 0 0 1 289 73 A22 22 0 0 1 267 95 H219 Z',
  cx: 178.5,
  cy: 103,
  r: 40.5,
  ring: 9,
  lineX: 178.5,
};

/** The monogram as a plain SVG, `width` px wide. */
export const Monogram: React.FC<{
  width: number;
  color?: string;
  /** -1..0..1: how far the T and the R stand apart (0 = assembled). */
  tOffset?: number;
  rOffset?: number;
  lettersOpacity?: number;
  /** The halfway line and the circle, drawn in volt (0..1), on top of the letters' gap. */
  guides?: number;
  guidesOpacity?: number;
  id?: string;
  style?: React.CSSProperties;
}> = ({ width, color = C.logo, tOffset = 0, rOffset = 0, lettersOpacity = 1, guides = 0, guidesOpacity = 0, id = 'mk', style }) => {
  const h = (width * MARK.h) / MARK.w;
  return (
    <svg width={width} height={h} viewBox={`0 0 ${MARK.w} ${MARK.h}`} style={{ overflow: 'visible', ...style }}>
      <defs>
        <mask id={`${id}-ring`} maskUnits="userSpaceOnUse" x={-400} y={-400} width={1200} height={1000}>
          <rect x={-400} y={-400} width={1200} height={1000} fill="white" />
          <circle cx={MARK.cx} cy={MARK.cy} r={MARK.r} fill="none" stroke="black" strokeWidth={MARK.ring} />
        </mask>
      </defs>
      <g mask={`url(#${id}-ring)`} opacity={lettersOpacity}>
        <path d={MARK.T} fill={color} transform={`translate(${tOffset * -200} 0)`} />
        <path d={MARK.R} fill={color} fillRule="evenodd" transform={`translate(${rOffset * 200} 0)`} />
      </g>
      {guidesOpacity > 0 && (
        <g opacity={guidesOpacity} style={{ filter: `drop-shadow(0 0 6px ${C.volt})` }}>
          <line
            x1={MARK.lineX}
            x2={MARK.lineX}
            y1={MARK.cy - (MARK.cy - 2) * guides}
            y2={MARK.cy + (MARK.h - MARK.cy - 2) * guides}
            stroke={C.volt}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <circle
            cx={MARK.cx}
            cy={MARK.cy}
            r={MARK.r}
            fill="none"
            stroke={C.volt}
            strokeWidth={4}
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - guides}
            transform={`rotate(-90 ${MARK.cx} ${MARK.cy})`}
          />
        </g>
      )}
    </svg>
  );
};

/** A football pitch in lines (105 x 68), drawn progressively (0..1). */
export const PitchLines: React.FC<{
  width: number;
  height: number;
  progress: number;
  color?: string;
  stroke?: number;
  style?: React.CSSProperties;
  /** Hide the halfway line and the centre circle (they live elsewhere). */
  noCentre?: boolean;
  vertical?: boolean;
}> = ({ width, height, progress, color = 'rgba(232,236,242,0.10)', stroke = 2, style, noCentre, vertical }) => {
  // pitch units: 105 x 68 (or rotated)
  const L = 105;
  const Wd = 68;
  const vb = vertical ? `0 0 ${Wd} ${L}` : `0 0 ${L} ${Wd}`;
  const sw = (stroke * (vertical ? Wd : L)) / width;
  const p = (k: number) => Math.max(0, Math.min(1, progress * 1.6 - k * 0.12));
  const P = (d: string, k: number, extra: React.SVGProps<SVGPathElement> = {}) => (
    <path d={d} fill="none" stroke={color} strokeWidth={sw} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p(k)} {...extra} />
  );
  const g = (
    <>
      {P(`M0 0 H${L} V${Wd} H0 Z`, 0)}
      {!noCentre && P(`M${L / 2} 0 V${Wd}`, 1)}
      {!noCentre && P(`M${L / 2} ${Wd / 2 - 9.15} a9.15 9.15 0 1 1 0 18.3 a9.15 9.15 0 1 1 0 -18.3`, 2)}
      {P(`M0 ${Wd / 2 - 20.16} H16.5 V${Wd / 2 + 20.16} H0`, 3)}
      {P(`M${L} ${Wd / 2 - 20.16} H${L - 16.5} V${Wd / 2 + 20.16} H${L}`, 3)}
      {P(`M0 ${Wd / 2 - 9.16} H5.5 V${Wd / 2 + 9.16} H0`, 4)}
      {P(`M${L} ${Wd / 2 - 9.16} H${L - 5.5} V${Wd / 2 + 9.16} H${L}`, 4)}
      {P(`M16.5 ${Wd / 2 - 7.3} A9.15 9.15 0 0 1 16.5 ${Wd / 2 + 7.3}`, 5)}
      {P(`M${L - 16.5} ${Wd / 2 - 7.3} A9.15 9.15 0 0 0 ${L - 16.5} ${Wd / 2 + 7.3}`, 5)}
    </>
  );
  return (
    <svg width={width} height={height} viewBox={vb} preserveAspectRatio="none" style={{ overflow: 'visible', ...style }}>
      {vertical ? <g transform={`translate(${Wd} 0) rotate(90)`}>{g}</g> : g}
    </svg>
  );
};

/**
 * The radar of the home page: a dark disc with pitch lines and rings, a volt beam
 * sweeping round, blips that light up as it passes.
 */
export const RadarDisc: React.FC<{
  size: number;
  /** Degrees per frame. */
  speed?: number;
  startAngle?: number;
  appear?: number;
  style?: React.CSSProperties;
  blips?: boolean;
}> = ({ size, speed = 3, startAngle = 0, appear = 1, style, blips = true }) => {
  const frame = useCurrentFrame();
  const angle = (startAngle + frame * speed) % 360;
  const B = [
    { a: 40, r: 0.62 },
    { a: 115, r: 0.38 },
    { a: 200, r: 0.7 },
    { a: 285, r: 0.5 },
    { a: 330, r: 0.25 },
  ];
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        opacity: appear,
        transform: `scale(${interpolate(appear, [0, 1], [0.9, 1], clamp)})`,
        background: `radial-gradient(circle at 50% 50%, #121a14 0%, #0d1310 45%, ${C.bg} 72%)`,
        boxShadow: `inset 0 0 0 1px rgba(200,245,66,0.18), 0 0 120px -20px rgba(200,245,66,0.18)`,
        ...style,
      }}
    >
      {/* rings and cross */}
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0 }}>
        {[0.25, 0.5, 0.75].map(k => (
          <circle key={k} cx={50} cy={50} r={50 * k} fill="none" stroke="rgba(200,245,66,0.12)" strokeWidth={0.25} />
        ))}
        <line x1={50} x2={50} y1={0} y2={100} stroke="rgba(200,245,66,0.10)" strokeWidth={0.25} />
        {/* the pitch inside */}
        <g transform="translate(20 28) scale(0.5714)" opacity={0.55}>
          <rect x={0} y={0} width={105} height={76} fill="none" stroke="rgba(232,236,242,0.25)" strokeWidth={0.5} />
          <line x1={52.5} x2={52.5} y1={0} y2={76} stroke="rgba(232,236,242,0.25)" strokeWidth={0.5} />
          <circle cx={52.5} cy={38} r={10} fill="none" stroke="rgba(232,236,242,0.25)" strokeWidth={0.5} />
          <rect x={0} y={18} width={16.5} height={40} fill="none" stroke="rgba(232,236,242,0.2)" strokeWidth={0.5} />
          <rect x={88.5} y={18} width={16.5} height={40} fill="none" stroke="rgba(232,236,242,0.2)" strokeWidth={0.5} />
        </g>
      </svg>
      {/* the beam */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `conic-gradient(from ${angle}deg at 50% 50%, rgba(200,245,66,0.55) 0deg, rgba(200,245,66,0.18) 18deg, rgba(200,245,66,0.04) 70deg, transparent 110deg, transparent 360deg)`,
          transform: 'scaleX(-1)',
          mixBlendMode: 'screen',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: size / 2,
          height: 2,
          transformOrigin: '0 50%',
          transform: `rotate(${-90 - angle}deg)`,
          background: `linear-gradient(90deg, ${C.volt}, ${C.volt}00)`,
          boxShadow: `0 0 12px 2px ${C.volt}88`,
          opacity: 0.0,
        }}
      />
      {blips &&
        B.map((b, i) => {
          // the beam passes at angle (clockwise from the top, mirrored)
          const beam = (360 - angle + 90) % 360; // screen angle of the beam's leading edge
          const since = (beam - b.a + 360) % 360;
          const glow = Math.max(0, 1 - since / 200);
          const rad = (b.a * Math.PI) / 180;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: size / 2 + Math.cos(rad) * b.r * size * 0.5 - 5,
                top: size / 2 - Math.sin(rad) * b.r * size * 0.5 - 5,
                width: 10,
                height: 10,
                borderRadius: 99,
                background: C.volt,
                opacity: 0.15 + glow * 0.85,
                boxShadow: `0 0 ${8 + glow * 18}px ${2 + glow * 6}px ${C.volt}${glow > 0.3 ? 'aa' : '44'}`,
                transform: `scale(${0.7 + glow * 0.6})`,
              }}
            />
          );
        })}
    </div>
  );
};

/* ── Icons (stroke, heroicons-like, drawn here) ── */

export const LockIcon: React.FC<{ size: number; open?: number; color?: string }> = ({ size, open = 0, color = C.text }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ overflow: 'visible' }}>
    <g transform={`translate(${open * 6} ${-open * 3}) rotate(${-open * 28} 16.5 10)`}>
      <path d="M7.5 10.5V7.5a4.5 4.5 0 0 1 9 0v3" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </g>
    <rect x={4.5} y={10.5} width={15} height={10.5} rx={2.2} fill={color} />
    <circle cx={12} cy={15.2} r={1.5} fill={C.bg} />
    <rect x={11.3} y={15.5} width={1.4} height={2.8} rx={0.7} fill={C.bg} />
  </svg>
);

export const CheckIcon: React.FC<{ size: number; progress?: number; color?: string; stroke?: number }> = ({
  size,
  progress = 1,
  color = C.bg,
  stroke = 3,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path
      d="M5 12.5l4.5 4.5L19 7.5"
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      pathLength={1}
      strokeDasharray="1 1"
      strokeDashoffset={1 - progress}
    />
  </svg>
);

/** The AI sparkle (the app's "sparkles" icon). */
export const Sparkle: React.FC<{ size: number; color?: string }> = ({ size, color = C.ai }) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path d="M10 3l1.9 5.1L17 10l-5.1 1.9L10 17l-1.9-5.1L3 10l5.1-1.9z" fill={color} />
    <path d="M18 14l.9 2.1L21 17l-2.1.9L18 20l-.9-2.1L15 17l2.1-.9z" fill={color} opacity={0.85} />
    <path d="M18 2.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill={color} opacity={0.7} />
  </svg>
);
