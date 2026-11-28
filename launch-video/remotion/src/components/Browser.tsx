import React from 'react';
import { AbsoluteFill, interpolate, OffthreadVideo, useCurrentFrame } from 'remotion';
import { Box, Clip } from '../clips';
import { C, EASE, FONT } from '../theme';
import { URL_PLACEHOLDER } from '../timeline';
import { clamp } from './core';

export const SRC_W = 1920;
export const SRC_H = 1080;

/** A clip, or (until it arrives) a dark frame with its name. */
export const ClipVideo: React.FC<{
  clip: Clip;
  /** Seconds into the clip at local frame 0. */
  at: number;
  rate?: number;
  style?: React.CSSProperties;
}> = ({ clip, at, rate = 1, style }) => {
  if (!clip.src) {
    return (
      <AbsoluteFill
        style={{
          width: SRC_W,
          height: SRC_H,
          background: `repeating-linear-gradient(135deg, ${C.surface} 0 40px, #10141c 40px 80px)`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          fontFamily: FONT,
          color: C.muted,
          ...style,
        }}
      >
        <div style={{ fontSize: 64, fontWeight: 700, color: C.text2 }}>{clip.name}.mp4</div>
        <div style={{ fontSize: 36, marginTop: 16 }}>clip placeholder, from {at.toFixed(1)} s</div>
      </AbsoluteFill>
    );
  }
  return (
    <OffthreadVideo
      src={clip.src}
      muted
      trimBefore={Math.max(0, Math.round(at * 30))}
      playbackRate={rate}
      style={{ width: SRC_W, height: SRC_H, position: 'absolute', left: 0, top: 0, ...style }}
    />
  );
};

/**
 * A camera on a 1920x1080 clip: it shows `focus` (a box in clip pixels) filling a viewport of w x h.
 * The focus keeps the viewport's aspect (it grows on the short side). Out of the clip, the app's background.
 */
export const Camera: React.FC<{ w: number; h: number; focus: Box; children: React.ReactNode }> = ({
  w,
  h,
  focus,
  children,
}) => {
  const aspect = w / h;
  let fw = focus.w;
  let fh = focus.h;
  if (fw / fh > aspect) fh = fw / aspect;
  else fw = fh * aspect;
  const cx = focus.x + focus.w / 2;
  const cy = focus.y + focus.h / 2;
  const scale = w / fw;
  const x = -(cx - fw / 2) * scale;
  const y = -(cy - fh / 2) * scale;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: C.bg }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: SRC_W,
          height: SRC_H,
          transformOrigin: '0 0',
          transform: `translate(${x}px, ${y}px) scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
};

/** Where a point of the clip lands in the camera's viewport. */
export const cameraPoint = (w: number, h: number, focus: Box, px: number, py: number) => {
  const aspect = w / h;
  let fw = focus.w;
  let fh = focus.h;
  if (fw / fh > aspect) fh = fw / aspect;
  else fw = fh * aspect;
  const scale = w / fw;
  const x0 = focus.x + focus.w / 2 - fw / 2;
  const y0 = focus.y + focus.h / 2 - fh / 2;
  return { x: (px - x0) * scale, y: (py - y0) * scale, scale };
};

/** Interpolate between boxes along keyframes (frames), with the house curve. */
export const lerpBox = (frame: number, keys: [number, Box][]): Box => {
  if (frame <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [f1, b1] = keys[i];
    const [f0, b0] = keys[i - 1];
    if (frame <= f1) {
      const t = interpolate(frame, [f0, f1], [0, 1], { ...clamp, easing: EASE });
      return { x: b0.x + (b1.x - b0.x) * t, y: b0.y + (b1.y - b0.y) * t, w: b0.w + (b1.w - b0.w) * t, h: b0.h + (b1.h - b0.h) * t };
    }
  }
  return keys[keys.length - 1][1];
};

export const FULL: Box = { x: 0, y: 0, w: SRC_W, h: SRC_H };

/**
 * A floating browser window: rounded, a thin bar with the address, a soft shadow,
 * a volt rim light. Size is the content viewport; the bar sits on top of it.
 */
export const BrowserFrame: React.FC<{
  w: number;
  h: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
  bar?: number;
  url?: string;
}> = ({ w, h, children, style, bar = Math.round(Math.max(30, w * 0.026)), url = URL_PLACEHOLDER }) => {
  const r = Math.round(bar * 0.45);
  return (
    <div
      style={{
        position: 'relative',
        width: w,
        height: h + bar,
        borderRadius: r,
        overflow: 'hidden',
        background: C.nav,
        border: `1px solid ${C.borderHi}`,
        boxShadow: `0 60px 120px -30px rgba(0,0,0,0.85), 0 30px 60px -30px rgba(0,0,0,0.9), 0 0 0 1px rgba(255,255,255,0.03), 0 -1px 0 rgba(200,245,66,0.12)`,
        ...style,
      }}
    >
      <div
        style={{
          height: bar,
          display: 'flex',
          alignItems: 'center',
          padding: `0 ${bar * 0.5}px`,
          gap: bar * 0.22,
          borderBottom: `1px solid ${C.border}`,
          background: '#10151D',
        }}
      >
        {['#3A4452', '#3A4452', '#3A4452'].map((c, i) => (
          <span key={i} style={{ width: bar * 0.26, height: bar * 0.26, borderRadius: 99, background: c }} />
        ))}
        <div
          style={{
            margin: '0 auto',
            height: bar * 0.6,
            minWidth: w * 0.26,
            borderRadius: 99,
            background: C.surface,
            border: `1px solid ${C.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: FONT,
            fontSize: bar * 0.34,
            fontWeight: 500,
            color: C.muted,
            transform: `translateX(-${bar * 0.6}px)`,
          }}
        >
          {url}
        </div>
      </div>
      <div style={{ position: 'relative', width: w, height: h, overflow: 'hidden' }}>{children}</div>
    </div>
  );
};

/** The browser frame in 3D: tilted, it turns to face the camera. */
export const Floating: React.FC<{
  children: React.ReactNode;
  start: number;
  dur?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  z?: number;
  style?: React.CSSProperties;
  /** Keep a slow drift after landing. */
  drift?: number;
}> = ({ children, start, dur = 40, rx = 16, ry = -22, rz = 3, z = -260, style, drift = 0 }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [start, start + dur], [0, 1], { ...clamp, easing: EASE });
  const d = drift * Math.max(0, frame - start - dur);
  return (
    <div style={{ perspective: 2200, ...style }}>
      <div
        style={{
          transform: `translateZ(${(1 - p) * z}px) rotateX(${(1 - p) * rx + d * 0.02}deg) rotateY(${(1 - p) * ry - d * 0.03}deg) rotateZ(${(1 - p) * rz}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {children}
      </div>
    </div>
  );
};
