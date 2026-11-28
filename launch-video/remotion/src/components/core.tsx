import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, EASE, FONT, headline } from '../theme';

/** Who we render for: 16:9 or 9:16. */
export const useLayout = () => {
  const { width, height } = useVideoConfig();
  const v = height > width;
  return { W: width, H: height, v };
};

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 0 -> 1 over [start, start + dur] with the house curve. */
export const ease = (frame: number, start: number, dur: number, easing = EASE) =>
  interpolate(frame, [start, start + dur], [0, 1], { ...clamp, easing });

/** A spring that starts at `start` (frames). */
export const useSpring = (start: number, config: Partial<{ damping: number; stiffness: number; mass: number }> = {}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - start, fps, config: { damping: 14, stiffness: 160, mass: 0.9, ...config } });
};

export const Background: React.FC<{ glow?: string; children?: React.ReactNode }> = ({ glow, children }) => (
  <AbsoluteFill style={{ background: C.bg }}>
    {glow && <AbsoluteFill style={{ background: glow }} />}
    <AbsoluteFill
      style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.55) 100%)' }}
    />
    {children}
  </AbsoluteFill>
);

type WordsProps = {
  lines: (string | React.ReactNode)[][] | string[];
  start: number;
  /** Frame (local) when the words leave; omit to keep them. */
  end?: number;
  size: number;
  stagger?: number;
  color?: string;
  weight?: number;
  align?: 'left' | 'center';
  /** Words to colour in volt. */
  accent?: string[];
  accentColor?: string;
  style?: React.CSSProperties;
  lineGap?: number;
};

/**
 * A headline whose words rise into place one by one (spring, a little overshoot,
 * a blur that clears like motion blur), and leave upwards.
 */
export const Words: React.FC<WordsProps> = ({
  lines,
  start,
  end,
  size,
  stagger = 3,
  color = C.text,
  weight = 700,
  align = 'left',
  accent = [],
  accentColor = C.volt,
  style,
  lineGap = 0.08,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rows: string[][] = (lines as unknown[]).map(l => (typeof l === 'string' ? l.split(' ') : (l as string[])));
  let i = 0;
  return (
    <div style={{ ...headline(size), fontWeight: weight, color, textAlign: align, ...style }}>
      {rows.map((row, r) => (
        <div
          key={r}
          style={{
            display: 'flex',
            flexWrap: 'nowrap',
            justifyContent: align === 'center' ? 'center' : 'flex-start',
            gap: `0 ${size * 0.26}px`,
            marginTop: r ? size * lineGap : 0,
            // room for the overshoot and the descenders, without clipping them
            padding: `${size * 0.06}px 0 ${size * 0.1}px`,
            overflow: 'hidden',
            marginBottom: -size * 0.1,
          }}
        >
          {row.map(w => {
            const k = i++;
            const t0 = start + k * stagger;
            const p = spring({ frame: frame - t0, fps, config: { damping: 13, stiffness: 170, mass: 0.8 } });
            const out = end === undefined ? 0 : interpolate(frame, [end + k * 1.5, end + k * 1.5 + 10], [0, 1], { ...clamp, easing: EASE });
            const y = (1 - p) * size * 1.05 - out * size * 0.9;
            const blur = Math.max(0, (1 - p) * 10) + out * 8;
            const opacity = Math.min(1, p * 1.6) * (1 - out);
            const clean = w.replace(/[.,]/g, '');
            return (
              <span
                key={k}
                style={{
                  display: 'inline-block',
                  transform: `translateY(${y}px)`,
                  filter: blur > 0.3 ? `blur(${blur}px)` : undefined,
                  opacity,
                  color: accent.includes(clean) ? accentColor : undefined,
                  whiteSpace: 'nowrap',
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** A small line of text that slides in (labels, "Built with OpenAI"). */
export const Label: React.FC<{
  children: React.ReactNode;
  start: number;
  end?: number;
  size: number;
  color?: string;
  style?: React.CSSProperties;
  weight?: number;
}> = ({ children, start, end, size, color = C.muted, style, weight = 600 }) => {
  const frame = useCurrentFrame();
  const p = ease(frame, start, 16);
  const out = end === undefined ? 0 : ease(frame, end, 10);
  return (
    <div
      style={{
        fontFamily: FONT,
        fontSize: size,
        fontWeight: weight,
        letterSpacing: '-0.01em',
        color,
        opacity: p * (1 - out),
        transform: `translateY(${(1 - p) * 18 - out * 10}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** "Built with OpenAI": a pill with a wordmark set in Inter (no official logo). */
export const PartnerPill: React.FC<{ prefix: string; name: string; size: number; color?: string }> = ({
  prefix,
  name,
  size,
  color = C.text,
}) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: size * 0.45,
      padding: `${size * 0.42}px ${size * 0.8}px`,
      borderRadius: 999,
      border: `1px solid ${C.borderHi}`,
      background: 'rgba(19,24,33,0.85)',
      fontFamily: FONT,
      fontSize: size,
      whiteSpace: 'nowrap',
    }}
  >
    <span style={{ color: C.muted, fontWeight: 500 }}>{prefix}</span>
    <span style={{ color, fontWeight: 700, letterSpacing: '-0.02em' }}>{name}</span>
  </span>
);

/** A volt light leak: a soft flare that crosses the frame at a cut. */
export const LightLeak: React.FC<{ at: number; dur?: number; from?: 'left' | 'right' | 'center'; color?: string }> = ({
  at,
  dur = 18,
  from = 'left',
  color = C.volt,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  if (frame < at - 2 || frame > at + dur + 2) return null;
  const p = interpolate(frame, [at, at + dur], [0, 1], clamp);
  const a = Math.sin(p * Math.PI);
  const x = from === 'center' ? 50 : from === 'left' ? interpolate(p, [0, 1], [-10, 110]) : interpolate(p, [0, 1], [110, -10]);
  const r = Math.max(width, height);
  return (
    <AbsoluteFill style={{ mixBlendMode: 'screen', pointerEvents: 'none', opacity: a * 0.55 }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(${r * 0.5}px ${r * 0.38}px at ${x}% 50%, ${color}99 0%, ${color}33 35%, transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(${r * 0.22}px ${r * 0.9}px at ${x + 6}% 40%, rgba(255,255,255,0.22) 0%, transparent 55%)`,
          transform: 'rotate(-12deg) scale(1.3)',
        }}
      />
    </AbsoluteFill>
  );
};

/** A directional blur (SVG filter), for whip pans. */
export const MotionBlurDefs: React.FC<{ id: string; x: number; y: number }> = ({ id, x, y }) => (
  <svg width={0} height={0} style={{ position: 'absolute' }}>
    <defs>
      <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation={`${Math.max(0, x)} ${Math.max(0, y)}`} />
      </filter>
    </defs>
  </svg>
);
