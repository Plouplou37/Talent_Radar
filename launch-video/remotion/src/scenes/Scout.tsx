import React from 'react';
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Box, CLIPS, markBox, markT } from '../clips';
import { BrowserFrame, Camera, cameraPoint, ClipVideo, lerpBox } from '../components/Browser';
import { Sparkle } from '../components/brand';
import { PlayerCard, PROSPECT } from '../components/Card';
import { Background, clamp, ease, PartnerPill, useLayout, Words } from '../components/core';
import { C, EASE, FONT } from '../theme';

// Beat 7, 37-46 s (270 frames). Local frames; every hit on the 15-frame grid.
const K = {
  panelIn: 0,
  type0: 15, // typing starts (37.5 s)
  type1: 75, // typed (39.5 s)
  press: 90, // "Find players" (40.0 s)
  toClip: 105, // the result, in the app (40.5 s)
  cut: 150, // same framing, after the page scrolled (42.0 s)
  push: 150, // camera pushes onto the #1 pick
  ring: 195, // callout ring on #1 (43.5 s)
  reason: 210, // the AI reason lights up (44.0 s)
  line1Out: 96,
  line2In: 108,
  pill: 135,
};

const BRIEF = 'A young striker with a big potential';
const clip = CLIPS.scout;
const tResult = markT(clip, /AI result appears/, 9.62);
const tScrolled = markT(clip, /scrolled onto the picks/, 13.06);

// Boxes of the result, before and after the page scrolled onto the picks.
const picksA = markBox(clip, /AI result appears/, 'picks', { x: 321, y: 632, w: 1278, h: 456 });
const picksB = markBox(clip, /scrolled onto the picks/, 'picks', { x: 321, y: 196, w: 1278, h: 456 });
const pick1 = markBox(clip, /scrolled onto the picks/, 'pick1', { x: 345, y: 212, w: 232, h: 428 });
const badge = markBox(clip, /scrolled onto the picks/, 'rank1Badge', { x: 442, y: 202, w: 38, h: 22 });
const reason = markBox(clip, /scrolled onto the picks/, 'pick1Reason', { x: 345, y: 540, w: 232, h: 100 });
const dy = picksA.y - picksB.y;

const geom = (L: ReturnType<typeof useLayout>) => {
  const { W, v } = L;
  if (!v) {
    const w = 1400;
    const h = 700;
    return { head: 96, headY: 64, fw: w, fh: h, fx: (W - w) / 2, fy: 222, pillY: 1000, panelW: 1240, panelY: 360, text: 54, pill: 26 };
  }
  const w = 1000;
  const h = 940;
  return { head: 92, headY: 250, fw: w, fh: h, fx: (W - w) / 2, fy: 560, pillY: 1580, panelW: 960, panelY: 740, text: 58, pill: 30 };
};

export const Scout: React.FC = () => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const g = geom(L);
  const { W, v } = L;
  const headSize = v ? 88 : 76;

  return (
    <Background glow="radial-gradient(ellipse 70% 50% at 50% 60%, rgba(155,123,255,0.10), transparent 70%)">
      {/* the headline: line 1 while the brief is typed, line 2 on the result */}
      <div style={{ position: 'absolute', left: 0, width: W, top: g.headY }}>
        <Words
          lines={v ? ['Recruiters describe', 'who they need.'] : ['Recruiters describe who they need.']}
          start={4}
          end={K.line1Out}
          size={headSize}
          align="center"
          stagger={3}
        />
      </div>
      <div style={{ position: 'absolute', left: 0, width: W, top: g.headY + (v ? headSize * 0.55 : 0) }}>
        <Words lines={['AI finds them.']} start={K.line2In} size={v ? 104 : headSize} align="center" accent={['AI']} accentColor={C.ai} />
      </div>

      {/* part A: the brief, typed into the AI scout */}
      {frame < K.toClip + 14 && <Prompt g={g} />}

      {/* part B: the result in the app */}
      {frame >= K.toClip - 2 && <Result g={g} />}

      {/* Built with OpenAI */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: g.pillY,
          display: 'flex',
          justifyContent: 'center',
          opacity: ease(frame, K.pill, 14),
          transform: `translateY(${(1 - ease(frame, K.pill, 14)) * 16}px)`,
        }}
      >
        <PartnerPill prefix="Built with" name="OpenAI" size={g.pill} />
      </div>
    </Background>
  );
};

type G = ReturnType<typeof geom>;

/** The AI scout's brief, typed with a violet glow, then "Find players". */
const Prompt: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, v } = useLayout();
  const inP = spring({ frame: frame - K.panelIn, fps, config: { damping: 16, stiffness: 140 } });
  const n = Math.floor(interpolate(frame, [K.type0, K.type1], [0, BRIEF.length], clamp));
  const typing = frame >= K.type0 && frame < K.type1 + 4;
  const caret = typing || Math.floor(frame / 8) % 2 === 0;
  const press = spring({ frame: frame - K.press, fps, config: { damping: 10, stiffness: 300 } });
  const pressScale = frame < K.press ? 1 : 1 - 0.08 * Math.sin(Math.min(1, press) * Math.PI);
  const ripple = interpolate(frame, [K.press, K.press + 18], [0, 1], clamp);
  const loading = ease(frame, K.press + 2, 10);
  // scale-through into the app
  const out = interpolate(frame, [K.toClip - 4, K.toClip + 12], [0, 1], { ...clamp, easing: EASE });
  const angle = frame * 4;
  const s = g.text;
  return (
    <div
      style={{
        position: 'absolute',
        left: (W - g.panelW) / 2,
        top: g.panelY,
        width: g.panelW,
        transform: `translateY(${(1 - inP) * 60}px) scale(${(0.94 + inP * 0.06) * (1 + out * 0.35)})`,
        opacity: Math.min(1, inP * 1.5) * (1 - out),
        filter: out > 0.02 ? `blur(${out * 12}px)` : undefined,
      }}
    >
      {/* the violet glow around the panel */}
      <div
        style={{
          position: 'absolute',
          inset: -40,
          borderRadius: 60,
          background: 'radial-gradient(ellipse at 50% 50%, rgba(155,123,255,0.35), transparent 70%)',
          filter: 'blur(30px)',
        }}
      />
      <div
        style={{
          position: 'relative',
          borderRadius: 28,
          padding: 2,
          background: `conic-gradient(from ${angle}deg, ${C.ai}, rgba(155,123,255,0.15) 25%, rgba(205,187,255,0.6) 50%, rgba(155,123,255,0.15) 75%, ${C.ai})`,
          boxShadow: '0 50px 100px -30px rgba(0,0,0,0.9)',
        }}
      >
        <div style={{ borderRadius: 26, background: C.surface, padding: v ? '40px 44px' : '40px 48px', fontFamily: FONT }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: s * 1.05,
                height: s * 1.05,
                borderRadius: 14,
                background: 'rgba(182,156,255,0.14)',
                border: '1px solid rgba(182,156,255,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkle size={s * 0.62} />
            </div>
            <div>
              <div style={{ fontSize: s * 0.6, fontWeight: 700, color: C.text, letterSpacing: '-0.02em' }}>AI scout</div>
              <div style={{ fontSize: s * 0.4, color: C.muted, fontWeight: 500 }}>Describe the player you need.</div>
            </div>
          </div>
          <div
            style={{
              marginTop: 30,
              borderRadius: 18,
              border: `1.5px solid ${frame >= K.type0 ? 'rgba(205,187,255,0.7)' : C.border}`,
              background: C.bg,
              padding: v ? '30px 32px' : '30px 36px',
              minHeight: v ? s * 2.6 : s * 1.4,
              fontSize: s,
              fontWeight: 600,
              letterSpacing: '-0.03em',
              lineHeight: 1.2,
              color: C.text,
              boxShadow: frame >= K.type0 ? '0 0 0 6px rgba(182,156,255,0.10)' : undefined,
            }}
          >
            {n === 0 && frame < K.type0 ? (
              <span style={{ color: C.muted, fontWeight: 500 }}>Who are you looking for?</span>
            ) : (
              BRIEF.slice(0, n)
            )}
            <span
              style={{
                display: 'inline-block',
                width: 4,
                height: s * 1.05,
                marginLeft: 4,
                verticalAlign: 'text-bottom',
                background: C.ai,
                opacity: caret ? 1 : 0,
              }}
            />
          </div>
          <div style={{ marginTop: 28, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
            <div style={{ fontSize: s * 0.38, color: C.muted, fontWeight: 500, opacity: 1 - loading }}>
              Plain words. The AI turns them into filters.
            </div>
            <div
              style={{
                position: 'absolute',
                left: v ? 44 : 48,
                fontSize: s * 0.38,
                color: C.ai,
                fontWeight: 600,
                opacity: loading,
                display: 'flex',
                gap: 10,
                alignItems: 'center',
              }}
            >
              <Sparkle size={s * 0.42} />
              Reading your brief
              <span style={{ opacity: 0.6 }}>{'.'.repeat(1 + (Math.floor(frame / 4) % 3))}</span>
            </div>
            <div style={{ position: 'relative' }}>
              {ripple > 0 && ripple < 1 && (
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: 300,
                    height: 300,
                    marginLeft: -150,
                    marginTop: -150,
                    borderRadius: '50%',
                    border: `3px solid ${C.volt}`,
                    transform: `scale(${0.2 + ripple * 1.4})`,
                    opacity: 1 - ripple,
                  }}
                />
              )}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: `${s * 0.3}px ${s * 0.55}px`,
                  borderRadius: 14,
                  background: C.volt,
                  color: C.bg,
                  fontSize: s * 0.44,
                  fontWeight: 700,
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  transform: `scale(${pressScale})`,
                  boxShadow: frame >= K.press ? `0 0 40px -4px ${C.volt}` : undefined,
                }}
              >
                <Sparkle size={s * 0.46} color={C.bg} />
                Find players
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/** The ranked result in the app: the camera pushes onto the #1 pick, a ring on "#1", the reason lights up. */
const Result: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { v } = useLayout();
  const { fps } = useVideoConfig();
  const inP = spring({ frame: frame - K.toClip, fps, config: { damping: 18, stiffness: 120 } });
  if (!clip.src) return <ResultMG g={g} />;

  // Framing in "after scroll" page coordinates. Before the cut the page sits dy lower: same framing, shifted.
  const wide: Box = v ? { x: 321, y: picksB.y - 20, w: 820, h: 520 } : { x: picksB.x - 20, y: picksB.y - 40, w: picksB.w + 40, h: picksB.h + 80 };
  const tight: Box = v
    ? { x: pick1.x - 30, y: pick1.y - 30, w: pick1.w + 60, h: reason.y + reason.h - pick1.y + 60 }
    : { x: pick1.x - 30, y: pick1.y - 44, w: 940, h: reason.y + reason.h - pick1.y + 70 };
  const focusB = lerpBox(frame, [
    [K.push, wide],
    [K.push + 40, tight],
  ]);
  const before = frame < K.cut;
  const focus = before ? { ...wide, y: wide.y + dy } : focusB;

  const ringP = interpolate(frame, [K.ring, K.ring + 14], [0, 1], { ...clamp, easing: EASE });
  const reasonP = interpolate(frame, [K.reason, K.reason + 14], [0, 1], { ...clamp, easing: EASE });
  const bc = cameraPoint(g.fw, g.fh, focus, badge.x + badge.w / 2, badge.y + badge.h / 2);
  const r0 = cameraPoint(g.fw, g.fh, focus, reason.x - 6, reason.y - 6);
  const r1 = cameraPoint(g.fw, g.fh, focus, reason.x + reason.w + 6, reason.y + reason.h + 6);
  const ringR = 27 * bc.scale;
  const s0 = cameraPoint(g.fw, g.fh, focus, pick1.x - 8, pick1.y - 18);
  const s1 = cameraPoint(g.fw, g.fh, focus, pick1.x + pick1.w + 8, reason.y + reason.h + 8);
  const spot = ease(frame, K.ring - 6, 16);

  return (
    <div
      style={{
        position: 'absolute',
        left: g.fx,
        top: g.fy,
        transform: `scale(${0.9 + inP * 0.1}) translateY(${(1 - inP) * 40}px)`,
        opacity: Math.min(1, inP * 2),
      }}
    >
      <BrowserFrame w={g.fw} h={g.fh}>
        <Camera w={g.fw} h={g.fh} focus={focus}>
          {before ? (
            <Sequence from={K.toClip - 2} layout="none">
              <ClipVideo clip={clip} at={tResult - 0.2} />
            </Sequence>
          ) : (
            <Sequence from={K.cut} layout="none">
              <ClipVideo clip={clip} at={tScrolled + 0.1} rate={0.85} />
            </Sequence>
          )}
        </Camera>
        {/* spotlight: everything but the #1 pick dims */}
        {!before && spot > 0 && (
          <svg width={g.fw} height={g.fh} style={{ position: 'absolute', inset: 0 }}>
            <defs>
              <mask id="scout-spot">
                <rect x={0} y={0} width={g.fw} height={g.fh} fill="white" />
                <rect x={s0.x} y={s0.y} width={s1.x - s0.x} height={s1.y - s0.y} rx={18} fill="black" />
              </mask>
            </defs>
            <rect x={0} y={0} width={g.fw} height={g.fh} fill={`rgba(8,10,14,${0.62 * spot})`} mask="url(#scout-spot)" />
          </svg>
        )}
        {/* callout ring on #1 */}
        {!before && ringP > 0 && (
          <svg width={g.fw} height={g.fh} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
            <circle
              cx={bc.x}
              cy={bc.y}
              r={ringR * (1.25 - 0.25 * ringP)}
              fill="none"
              stroke={C.volt}
              strokeWidth={5}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - ringP}
              transform={`rotate(-100 ${bc.x} ${bc.y})`}
              style={{ filter: `drop-shadow(0 0 10px ${C.volt})` }}
            />
            {/* the reason, outlined in the AI violet */}
            {reasonP > 0 && (
              <rect
                x={r0.x}
                y={r0.y}
                width={r1.x - r0.x}
                height={r1.y - r0.y}
                rx={14 * bc.scale * 0.6}
                fill="rgba(182,156,255,0.08)"
                stroke={C.ai}
                strokeWidth={3}
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - reasonP}
                style={{ filter: `drop-shadow(0 0 14px rgba(155,123,255,0.9))` }}
              />
            )}
          </svg>
        )}
        {/* a label on the reason */}
        {!before && reasonP > 0 && (
          <div
            style={{
              position: 'absolute',
              left: v ? g.fw / 2 - 210 : s1.x + 32,
              top: v ? Math.min(s1.y + 18, g.fh - 84) : (r0.y + r1.y) / 2 - 30,
              opacity: reasonP,
              transform: `translateX(${(1 - reasonP) * -20}px)`,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 20px',
              borderRadius: 999,
              background: 'rgba(27,22,44,0.92)',
              border: '1px solid rgba(182,156,255,0.6)',
              fontFamily: FONT,
              fontSize: v ? 28 : 26,
              fontWeight: 600,
              color: C.ai,
              whiteSpace: 'nowrap',
              boxShadow: '0 20px 40px -20px rgba(0,0,0,0.9)',
            }}
          >
            <Sparkle size={v ? 28 : 26} />
            Why the AI picked them
          </div>
        )}
      </BrowserFrame>
    </div>
  );
};

/** Without the clip: the #1 pick as a motion graphic, its rank and the AI reason. */
const ResultMG: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, v } = useLayout();
  const p = spring({ frame: frame - K.toClip, fps, config: { damping: 15, stiffness: 120 } });
  const reasonP = ease(frame, K.reason, 16);
  const cw = v ? 520 : 420;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: v ? 'column' : 'row', gap: 60, paddingTop: v ? 120 : 80 }}>
      <div style={{ position: 'relative', transform: `translateY(${(1 - p) * 80}px) rotateX(${(1 - p) * 30}deg)`, opacity: p }}>
        <PlayerCard data={PROSPECT} width={cw} />
        <div
          style={{
            position: 'absolute',
            top: -26,
            left: cw / 2 - 40,
            width: 80,
            height: 48,
            borderRadius: 99,
            background: '#2A2146',
            border: `1px solid ${C.ai}`,
            color: C.ai,
            fontFamily: FONT,
            fontWeight: 800,
            fontSize: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          #1
        </div>
      </div>
      <div
        style={{
          width: v ? 860 : 620,
          opacity: reasonP,
          transform: `translateX(${(1 - reasonP) * 40}px)`,
          padding: 32,
          borderRadius: 20,
          background: 'rgba(182,156,255,0.10)',
          border: '1px solid rgba(182,156,255,0.5)',
          fontFamily: FONT,
          fontSize: v ? 40 : 34,
          lineHeight: 1.35,
          color: C.text,
          display: 'flex',
          gap: 18,
        }}
      >
        <Sparkle size={40} />
        <span>17-year-old striker with 88 potential, 77 overall, 7 goals in 6 matches.</span>
      </div>
      {W < 0 && null}
    </AbsoluteFill>
  );
};
