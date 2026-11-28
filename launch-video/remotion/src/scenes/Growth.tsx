import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { BrowserFrame, Camera, cameraPoint, ClipVideo, Floating } from '../components/Browser';
import { Background, clamp, ease, useLayout, Words } from '../components/core';
import { Box, CLIPS, markBox, markT } from '../clips';
import { C, EASE, FONT } from '../theme';

/*
 * Beat 6 (31-37 s): growth.
 *  0-20    the heat map (clip) floats in, its hot spot glows (pulses on 30, 75, 120)
 *  15      "Where they play." / "How they grow."
 *  15-90   the rating history draws 64 -> 77; each point pops as the line reaches it
 *  90      77 lands, volt (34 s)
 */
const K = { heat: 0, text: 12, chart: 18, chartEnd: 90 };

const HISTORY: [string, number][] = [
  ['25 Oct', 64],
  ['1 Nov', 67],
  ['8 Nov', 70],
  ['15 Nov', 71],
  ['22 Nov', 74],
  ['28 Nov', 77],
];

export const Growth: React.FC = () => {
  const { W, v } = useLayout();
  // 16:9: headline on top, the heat map on the left, the chart on the right
  // 9:16: headline, heat map, chart, stacked
  const heat = v ? { x: 60, y: 520, w: 960, h: 580 } : { x: 110, y: 280, w: 980, h: 690 };
  const chart = v ? { x: 60, y: 1140, w: 960, h: 460 } : { x: 1130, y: 280, w: 680, h: 690 };
  return (
    <Background glow="radial-gradient(ellipse at 30% 60%, rgba(200,245,66,0.06) 0%, transparent 55%)">
      <div style={{ position: 'absolute', left: v ? 0 : 110, top: v ? 236 : 92, width: v ? W : undefined, display: 'flex', justifyContent: v ? 'center' : 'flex-start' }}>
        <Words
          lines={v ? ['Where they play.', 'How they grow.'] : [['Where', 'they', 'play.', 'How', 'they', 'grow.']]}
          start={K.text}
          size={v ? 92 : 80}
          align={v ? 'center' : 'left'}
          accent={['play', 'grow']}
          stagger={3}
        />
      </div>
      <HeatPanel box={heat} />
      <ChartPanel box={chart} />
    </Background>
  );
};

/* ── The heat map: the real profile page, the camera on the pitch, the hot spot glowing ── */

const HeatPanel: React.FC<{ box: { x: number; y: number; w: number; h: number } }> = ({ box }) => {
  const frame = useCurrentFrame();
  const clip = CLIPS.profile;
  const inView = markT(clip, /heat map in view/, 7.53);
  const pitch: Box = markBox(clip, /heat map in view/, 'pitch', { x: 666, y: 279, w: 696, h: 445 });
  const zones: Box = markBox(clip, /heat map in view/, 'zones', { x: 1387, y: 278, w: 192, h: 357 });
  const bar = 34;
  const vw = box.w;
  const vh = box.h - bar;
  // pitch + the zone figures on the right, a little air around
  const { v } = useLayout();
  const focus: Box = {
    x: pitch.x - 24,
    y: pitch.y - (v ? 24 : 70),
    w: zones.x + zones.w - pitch.x + 48,
    h: pitch.h + (v ? 60 : 110),
  };
  // the hot spot of the heat map: the attacking third, centre (where the blob is brightest)
  const hot = cameraPoint(vw, vh, focus, pitch.x + pitch.w * 0.86, pitch.y + pitch.h * 0.5);
  const pulses = [30, 75, 120].map(t => interpolate(frame, [t, t + 36], [0, 1], clamp));
  const glow = 0.55 + 0.45 * Math.sin((frame / 30) * Math.PI);
  return (
    <div style={{ position: 'absolute', left: box.x, top: box.y }}>
      <Floating start={K.heat} dur={34} rx={10} ry={14} rz={-2} z={-180} drift={0.25}>
        <BrowserFrame w={vw} h={vh} bar={bar}>
          <Camera w={vw} h={vh} focus={focus}>
            <ClipVideo clip={clip} at={Math.max(0, inView - 0.4)} />
          </Camera>
          {/* the glow */}
          <div
            style={{
              position: 'absolute',
              left: hot.x - 160,
              top: hot.y - 160,
              width: 320,
              height: 320,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(230,255,120,0.32) 0%, rgba(200,245,66,0.16) 35%, transparent 68%)',
              mixBlendMode: 'screen',
              opacity: ease(frame, 14, 20) * glow,
            }}
          />
          {pulses.map((p, i) =>
            p > 0 && p < 1 ? (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: hot.x - 40 - p * 150,
                  top: hot.y - 40 - p * 150,
                  width: 80 + p * 300,
                  height: 80 + p * 300,
                  borderRadius: '50%',
                  border: `${3 * (1 - p) + 1}px solid ${C.volt}`,
                  opacity: (1 - p) * 0.8,
                }}
              />
            ) : null,
          )}
        </BrowserFrame>
      </Floating>
    </div>
  );
};

/* ── The rating history, redrawn: a volt line from 64 to 77 ── */

const ChartPanel: React.FC<{ box: { x: number; y: number; w: number; h: number } }> = ({ box }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { v } = useLayout();
  const enter = spring({ frame: frame - 6, fps, config: { damping: 16, stiffness: 120 } });
  const p = interpolate(frame, [K.chart, K.chartEnd], [0, 1], { ...clamp, easing: EASE });

  const pad = v ? 44 : 44;
  const titleH = v ? 110 : 120;
  const cw = box.w - pad * 2;
  const ch = box.h - titleH - pad - (v ? 50 : 60);
  const min = 60;
  const max = 80;
  const pts = HISTORY.map(([, val], i) => ({
    x: 18 + (i / (HISTORY.length - 1)) * (cw - 36),
    y: ch - ((val - min) / (max - min)) * ch,
  }));
  const d = pts.map((q, i) => `${i ? 'L' : 'M'}${q.x} ${q.y}`).join(' ');
  const area = `${d} L${pts[pts.length - 1].x} ${ch} L${pts[0].x} ${ch} Z`;
  const headX = pts[0].x + (pts[pts.length - 1].x - pts[0].x) * p;
  const big = v ? 34 : 30;
  const lastPop = spring({ frame: frame - K.chartEnd, fps, config: { damping: 10, stiffness: 200 } });
  const ring = interpolate(frame, [K.chartEnd, K.chartEnd + 30], [0, 1], clamp);

  return (
    <div
      style={{
        position: 'absolute',
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
        borderRadius: 22,
        background: `linear-gradient(180deg, ${C.surface} 0%, #10141B 100%)`,
        border: `1px solid ${C.border}`,
        boxShadow: '0 50px 100px -40px rgba(0,0,0,0.9)',
        opacity: Math.min(1, enter * 1.5),
        transform: `translateY(${(1 - enter) * 60}px)`,
        fontFamily: FONT,
        overflow: 'hidden',
      }}
    >
      <div style={{ padding: `${pad - 8}px ${pad}px 0`, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: v ? 36 : 32, fontWeight: 700, letterSpacing: '-0.03em', color: C.text }}>Rating history</div>
          <div style={{ fontSize: v ? 24 : 21, fontWeight: 500, color: C.muted, marginTop: 6 }}>Rayan Morel · 6 matches</div>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: 10,
            opacity: ease(frame, K.chartEnd - 4, 12),
            transform: `translateY(${(1 - ease(frame, K.chartEnd - 4, 12)) * 16}px)`,
          }}
        >
          <span style={{ fontSize: v ? 30 : 26, fontWeight: 700, color: C.volt }}>+13</span>
          <span style={{ fontSize: v ? 22 : 19, fontWeight: 500, color: C.muted }}>in 5 weeks</span>
        </div>
      </div>
      <svg
        width={cw}
        height={ch + 60}
        style={{ position: 'absolute', left: pad, top: titleH + 24, overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="gr-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.volt} stopOpacity={0.28} />
            <stop offset="100%" stopColor={C.volt} stopOpacity={0} />
          </linearGradient>
          <clipPath id="gr-clip">
            <rect x={-20} y={-60} width={headX + 20} height={ch + 120} />
          </clipPath>
        </defs>
        {[65, 70, 75].map(g => {
          const y = ch - ((g - min) / (max - min)) * ch;
          return (
            <g key={g}>
              <line x1={0} x2={cw} y1={y} y2={y} stroke={C.border} strokeWidth={1.5} strokeDasharray="4 8" />
              <text x={-10} y={y + 6} fill={C.muted} fontSize={v ? 20 : 17} textAnchor="end" fontWeight={500}>
                {g}
              </text>
            </g>
          );
        })}
        <g clipPath="url(#gr-clip)">
          <path d={area} fill="url(#gr-area)" />
          <path d={d} fill="none" stroke={C.volt} strokeWidth={v ? 6 : 5} strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${C.volt}88)` }} />
        </g>
        {pts.map((q, i) => {
          const reached = headX >= q.x - 1;
          const last = i === pts.length - 1;
          const t0 = K.chart + (q.x / (pts[pts.length - 1].x || 1)) * (K.chartEnd - K.chart) * 0.55;
          const s = reached ? spring({ frame: frame - t0, fps, config: { damping: 11, stiffness: 220 } }) : 0;
          const sc = last ? Math.max(s, lastPop) : s;
          return (
            <g key={i} opacity={reached ? 1 : 0}>
              {last && ring > 0 && ring < 1 && (
                <circle cx={q.x} cy={q.y} r={10 + ring * 46} fill="none" stroke={C.volt} strokeWidth={3 * (1 - ring) + 0.5} opacity={1 - ring} />
              )}
              <circle
                cx={q.x}
                cy={q.y}
                r={(last ? 12 : 8) * sc}
                fill={last ? C.volt : C.bg}
                stroke={C.volt}
                strokeWidth={last ? 0 : 4}
              />
              <text
                x={q.x}
                y={q.y - (last ? 30 : 22)}
                textAnchor="middle"
                fill={last ? C.volt : C.text}
                fontSize={last ? big * 1.35 : big * 0.85}
                fontWeight={last ? 800 : 700}
                style={{ letterSpacing: '-0.03em' }}
                opacity={Math.min(1, sc)}
              >
                {HISTORY[i][1]}
              </text>
              <text x={q.x} y={ch + 40} textAnchor="middle" fill={C.muted} fontSize={v ? 20 : 17} fontWeight={500}>
                {HISTORY[i][0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
