import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { MARK, Monogram, PitchLines } from '../components/brand';
import { clamp, ease, useLayout, Words } from '../components/core';
import { C, EASE, EASE_INOUT, FONT } from '../theme';
import { OPENING as O, SCENES } from '../timeline';

type L = ReturnType<typeof useLayout>;

/** Where everything sits: the pitch of the cold open, the logo lock-up. */
const geometry = (L: L) => {
  const { W, H, v } = L;
  // the pitch (landscape on 16:9, portrait on 9:16)
  const pw = v ? 900 : 1400;
  const ph = v ? (900 * 105) / 68 : (1400 * 68) / 105;
  const pitch = { x: (W - pw) / 2, y: (H - ph) / 2, w: pw, h: ph };
  const unit = v ? pw / 68 : pw / 105; // px per metre
  const pitchCircle = { x: W / 2, y: H / 2, r: 9.15 * unit };
  const pitchLine = v
    ? { x1: pitch.x, y1: H / 2, x2: pitch.x + pw, y2: H / 2 }
    : { x1: W / 2, y1: pitch.y, x2: W / 2, y2: pitch.y + ph };
  // the logo lock-up
  const monoW = v ? 600 : 500;
  const k = monoW / MARK.w;
  const monoH = MARK.h * k;
  const word = v ? 120 : 108;
  const tag = v ? 50 : 42;
  const stack = monoH + word * 0.55 + word + tag * 0.7 + tag;
  const top = (H - stack) / 2 - (v ? 60 : 10);
  const mono = { x: W / 2 - MARK.cx * k, y: top, w: monoW, h: monoH, k };
  const ring = { x: mono.x + MARK.cx * k, y: mono.y + MARK.cy * k, r: MARK.r * k, sw: MARK.ring * k };
  const line = { x1: ring.x, y1: mono.y + 6 * k, x2: ring.x, y2: mono.y + 200 * k, sw: 9 * k };
  return { pitch, pitchCircle, pitchLine, mono, ring, line, word, tag, wordTop: top + monoH + word * 0.55, unit };
};

/** The centre of the circle the home page opens through. */
export const irisCentre = (L: L) => {
  const g = geometry(L);
  return { x: g.ring.x, y: g.ring.y, r: g.ring.r - g.ring.sw / 2 };
};

export const Opening: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const L = useLayout();
  const { W, H, v } = L;
  const g = geometry(L);

  // ── the pitch ──
  const draw = interpolate(frame, [0, 105], [0, 1], { ...clamp, easing: EASE_INOUT });
  const pitchOut = ease(frame, O.morph - 25, 30);

  // ── the morph: pitch centre -> monogram guides ──
  const m = interpolate(frame, [O.morph - 4, O.morph + 22], [0, 1], { ...clamp, easing: EASE });
  const guidesOut = ease(frame, O.sweep + 14, 14);
  const lerp = (a: number, b: number) => a + (b - a) * m;
  const circle = {
    x: lerp(g.pitchCircle.x, g.ring.x),
    y: lerp(g.pitchCircle.y, g.ring.y),
    r: lerp(g.pitchCircle.r, g.ring.r),
    sw: lerp(2, g.ring.sw),
  };
  const line = {
    x1: lerp(g.pitchLine.x1, g.line.x1),
    y1: lerp(g.pitchLine.y1, g.line.y1),
    x2: lerp(g.pitchLine.x2, g.line.x2),
    y2: lerp(g.pitchLine.y2, g.line.y2),
    sw: lerp(2, g.line.sw),
  };
  const guideColor = m < 0.02 ? 'rgba(232,236,242,0.16)' : C.volt;
  const guideAlpha = interpolate(m, [0, 0.25], [1, 1], clamp) * (1 - guidesOut);

  // ── the letters ──
  const tIn = spring({ frame: frame - O.letters, fps, config: { damping: 15, stiffness: 120, mass: 0.9 } });
  const rIn = spring({ frame: frame - O.letters - 3, fps, config: { damping: 15, stiffness: 120, mass: 0.9 } });

  // ── the sweep ──
  const sw = interpolate(frame, [O.sweep, O.sweep + 26], [0, 1], clamp);
  const sweepAlpha = Math.sin(Math.min(1, sw) * Math.PI);
  const pulse = interpolate(frame, [O.sweep + 4, O.sweep + 34], [0, 1], { ...clamp, easing: EASE });

  // ── the fly-through: the camera dives into the centre circle ──
  const dive = interpolate(frame, [O.iris, SCENES.home.from + 14], [0, 1], { ...clamp, easing: (t: number) => t * t * t });
  const settle = interpolate(frame, [O.tagline, O.iris], [0, 1], clamp);
  const camScale = (1 + settle * 0.035) * (1 + dive * 5);

  // ── the words ──
  const wipe = interpolate(frame, [O.wipe, O.wipe + 12], [0, 1], { ...clamp, easing: EASE_INOUT });
  const big = v ? 124 : 156;
  const nobodyIn = ease(frame, O.nobody, 18);
  const nobodyOut = ease(frame, O.morph, 14);

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* a warmth that grows from black to the app's background */}
      <AbsoluteFill style={{ background: C.bg, opacity: interpolate(frame, [O.nobody, O.morph + 10], [0, 1], clamp) }} />
      <AbsoluteFill
        style={{
          transformOrigin: `${g.ring.x}px ${g.ring.y}px`,
          transform: `scale(${camScale})`,
        }}
      >
        {/* the pitch */}
        <div style={{ position: 'absolute', left: g.pitch.x, top: g.pitch.y, opacity: 1 - pitchOut }}>
          <PitchLines width={g.pitch.w} height={g.pitch.h} progress={draw} noCentre vertical={v} stroke={2} />
        </div>

        {/* the radar sweep around the centre circle */}
        {sweepAlpha > 0.01 && (
          <div
            style={{
              position: 'absolute',
              left: g.ring.x - H,
              top: g.ring.y - H,
              width: H * 2,
              height: H * 2,
              borderRadius: '50%',
              opacity: sweepAlpha * 0.9,
              background: `conic-gradient(from ${sw * 360 - 20}deg at 50% 50%, transparent 0deg, rgba(200,245,66,0.0) 250deg, rgba(200,245,66,0.10) 320deg, rgba(200,245,66,0.42) 359deg, transparent 360deg)`,
              maskImage: 'radial-gradient(circle, black 0%, black 30%, transparent 62%)',
              WebkitMaskImage: 'radial-gradient(circle, black 0%, black 30%, transparent 62%)',
              mixBlendMode: 'screen',
            }}
          />
        )}
        {pulse > 0 && pulse < 1 && (
          <div
            style={{
              position: 'absolute',
              left: g.ring.x - g.ring.r * (1 + pulse * 9),
              top: g.ring.y - g.ring.r * (1 + pulse * 9),
              width: g.ring.r * 2 * (1 + pulse * 9),
              height: g.ring.r * 2 * (1 + pulse * 9),
              borderRadius: '50%',
              border: `${3 * (1 - pulse) + 1}px solid ${C.volt}`,
              opacity: (1 - pulse) * 0.7,
            }}
          />
        )}

        {/* the monogram: the T and the R close in around the guides */}
        <div style={{ position: 'absolute', left: g.mono.x, top: g.mono.y }}>
          <Monogram
            width={g.mono.w}
            tOffset={(1 - tIn) * 1.6}
            rOffset={(1 - rIn) * 1.6}
            lettersOpacity={Math.min(1, tIn * 2)}
            id="op"
          />
        </div>

        {/* the halfway line and the centre circle: from the pitch to the logo */}
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <g
            opacity={guideAlpha}
            style={{ filter: m > 0.05 ? `drop-shadow(0 0 ${10 * m}px ${C.volt}aa)` : undefined }}
          >
            <line
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke={guideColor}
              strokeWidth={line.sw}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - Math.min(1, draw * 1.6 - 0.12)}
            />
            <circle
              cx={circle.x}
              cy={circle.y}
              r={circle.r}
              fill="none"
              stroke={guideColor}
              strokeWidth={circle.sw}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - Math.max(0, Math.min(1, draw * 1.6 - 0.24))}
              transform={`rotate(-90 ${circle.x} ${circle.y})`}
            />
            {m < 0.6 && <circle cx={circle.x} cy={circle.y} r={lerp(4, 0)} fill={guideColor} opacity={draw} />}
          </g>
        </svg>

        {/* the wordmark and the tagline */}
        <div style={{ position: 'absolute', left: 0, width: W, top: g.wordTop, textAlign: 'center' }}>
          <Wordmark size={g.word} start={O.wordmark} />
          <div style={{ height: g.tag * 0.7 }} />
          <Words
            lines={['Every match builds your card.']}
            start={O.tagline}
            size={g.tag}
            weight={500}
            color={C.text2}
            align="center"
            stagger={2}
            style={{ letterSpacing: '-0.015em' }}
          />
        </div>
      </AbsoluteFill>

      {/* ── cold open type ── */}
      {frame < O.wipe + 14 && (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            clipPath: `inset(0 0 0 ${wipe * 100}%)`,
          }}
        >
          <Words
            lines={['Every Sunday,', 'millions play.']}
            start={O.word1}
            size={big}
            stagger={6}
            align="center"
            accent={['play']}
            style={{ fontWeight: 800, letterSpacing: '-0.05em' }}
          />
        </AbsoluteFill>
      )}
      {wipe > 0 && wipe < 1 && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${wipe * 100}%`,
            width: 8,
            marginLeft: -4,
            background: C.volt,
            boxShadow: `0 0 30px 8px ${C.volt}88`,
          }}
        />
      )}
      {frame >= O.nobody - 2 && nobodyOut < 1 && (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
          <div
            style={{
              fontFamily: FONT,
              fontWeight: 600,
              fontSize: v ? 68 : 64,
              letterSpacing: '-0.035em',
              color: '#8A94A6',
              opacity: nobodyIn * (1 - nobodyOut),
              filter: `blur(${(1 - nobodyIn) * 12 + nobodyOut * 10}px)`,
              transform: `scale(${1 + (1 - nobodyIn) * 0.04 - nobodyOut * 0.03})`,
            }}
          >
            Nobody is watching.
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/** "Talent Radar": the letters slide up one by one. */
const Wordmark: React.FC<{ size: number; start: number }> = ({ size, start }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const text = 'Talent Radar';
  return (
    <div
      style={{
        fontFamily: FONT,
        fontWeight: 750,
        fontSize: size,
        letterSpacing: '-0.045em',
        lineHeight: 1,
        color: C.logo,
        display: 'inline-flex',
        overflow: 'hidden',
        padding: `0 ${size * 0.05}px ${size * 0.12}px`,
      }}
    >
      {text.split('').map((ch, i) => {
        const p = spring({ frame: frame - start - i * 1.5, fps, config: { damping: 16, stiffness: 190 } });
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              whiteSpace: 'pre',
              transform: `translateY(${(1 - p) * size * 1.1}px)`,
              opacity: Math.min(1, p * 2),
            }}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
};
