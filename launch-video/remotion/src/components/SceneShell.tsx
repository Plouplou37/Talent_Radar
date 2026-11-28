import React from 'react';
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, EASE, EASE_IN, EASE_INOUT } from '../theme';
import { T } from '../timeline';
import { clamp, MotionBlurDefs } from './core';

/**
 * How a scene comes in / goes out. No crossfades:
 * - whipL / whipUp: a whip pan (the scene flies in from the right / from below, with a directional blur);
 * - iris: the scene opens inside a circle (the centre circle of the pitch);
 * - wipe: a masked wipe along a diagonal pitch line, a volt line on the edge;
 * - split: the halfway line splits open from the centre;
 * - scale: scale-through (the old scene grows past the camera, the new one settles).
 */
export type Tr = 'whipL' | 'whipUp' | 'iris' | 'wipe' | 'split' | 'scale' | 'none';

type Props = {
  from: number;
  to: number;
  enter?: Tr;
  exit?: Tr;
  /** Centre of the iris, in px. */
  irisAt?: { x: number; y: number; r: number };
  name: string;
  children: React.ReactNode;
};

const Edge: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <div
    style={{
      position: 'absolute',
      background: C.volt,
      boxShadow: `0 0 24px 6px ${C.volt}88, 0 0 80px 20px ${C.volt}33`,
      ...style,
    }}
  />
);

const Inner: React.FC<Omit<Props, 'from' | 'to'> & { length: number }> = ({
  enter = 'none',
  exit = 'none',
  irisAt,
  name,
  length,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const pin = interpolate(frame, [0, T], [0, 1], { ...clamp, easing: EASE });
  const pout = interpolate(frame, [length, length + T], [0, 1], { ...clamp, easing: EASE_IN });
  const entering = frame < T && enter !== 'none';
  const exiting = frame >= length && exit !== 'none';

  let transform = '';
  let clipPath: string | undefined;
  let opacity = 1;
  let blurX = 0;
  let blurY = 0;
  const overlays: React.ReactNode[] = [];

  if (entering) {
    // velocity of the eased curve, for the motion blur
    const vel = interpolate(frame, [0, T], [1, 0], { ...clamp, easing: (t: number) => 1 - EASE(t) });
    if (enter === 'whipL') {
      transform += `translateX(${(1 - pin) * W * 1.05}px) `;
      blurX = vel * 60;
    } else if (enter === 'whipUp') {
      transform += `translateY(${(1 - pin) * H * 1.05}px) `;
      blurY = vel * 60;
    } else if (enter === 'iris') {
      const c = irisAt ?? { x: W / 2, y: H / 2, r: 60 };
      // slower than the others: the camera goes through the centre circle
      const pi = interpolate(frame, [0, T], [0, 1], { ...clamp, easing: EASE_INOUT });
      const r = interpolate(pi, [0, 1], [c.r, Math.hypot(W, H)]);
      clipPath = `circle(${r}px at ${c.x}px ${c.y}px)`;
      transform += `scale(${interpolate(pin, [0, 1], [1.25, 1])}) `;
    } else if (enter === 'wipe') {
      // a diagonal edge from left to right
      const k = H * 0.35;
      const x = interpolate(pin, [0, 1], [-k, W + k]);
      clipPath = `polygon(0 0, ${x + k}px 0, ${x - k}px ${H}px, 0 ${H}px)`;
      const len = Math.hypot(2 * k, H) + 40;
      const ang = (Math.atan2(H, -2 * k) * 180) / Math.PI;
      if (pin < 0.995)
        overlays.push(
          <Edge
            key="edge"
            style={{ left: x - len / 2, top: H / 2 - 3, width: len, height: 6, transform: `rotate(${ang}deg)` }}
          />,
        );
    } else if (enter === 'split') {
      const half = interpolate(pin, [0, 1], [0, W / 2 + 10]);
      clipPath = `inset(0 ${W / 2 - half}px 0 ${W / 2 - half}px)`;
      if (pin < 0.995) {
        overlays.push(<Edge key="l" style={{ left: W / 2 - half - 3, top: 0, width: 6, height: H }} />);
        overlays.push(<Edge key="r" style={{ left: W / 2 + half - 3, top: 0, width: 6, height: H }} />);
      }
    } else if (enter === 'scale') {
      transform += `scale(${interpolate(pin, [0, 1], [0.82, 1])}) `;
      opacity = interpolate(frame, [0, T * 0.6], [0, 1], clamp);
    }
  }

  if (exiting) {
    if (exit === 'whipL') {
      transform += `translateX(${-pout * W * 1.05}px) `;
      blurX = Math.max(blurX, interpolate(pout, [0, 1], [10, 60]));
    } else if (exit === 'whipUp') {
      transform += `translateY(${-pout * H * 1.05}px) `;
      blurY = Math.max(blurY, interpolate(pout, [0, 1], [10, 60]));
    } else if (exit === 'scale') {
      transform += `scale(${interpolate(pout, [0, 1], [1, 1.7])}) `;
      opacity = 1 - pout;
      blurX = blurY = pout * 14;
    }
  }

  const id = `mb-${name}`;
  const blurred = blurX > 0.5 || blurY > 0.5;
  return (
    <AbsoluteFill style={{ opacity }}>
      {blurred && <MotionBlurDefs id={id} x={blurX} y={blurY} />}
      <AbsoluteFill
        style={{
          transform: transform || undefined,
          clipPath,
          filter: blurred ? `url(#${id})` : undefined,
          overflow: 'hidden',
          background: C.bg,
        }}
      >
        {children}
      </AbsoluteFill>
      {overlays}
    </AbsoluteFill>
  );
};

/** A scene on the timeline: [from, to] plus T frames after `to` for its exit. */
export const SceneShell: React.FC<Props> = ({ from, to, ...rest }) => {
  const length = to - from;
  // the scene stays T frames after its end: it exits, or lies under the next one's entry
  const tail = T;
  return (
    <Sequence from={from} durationInFrames={length + tail} name={rest.name}>
      <Inner {...rest} length={length} />
    </Sequence>
  );
};
