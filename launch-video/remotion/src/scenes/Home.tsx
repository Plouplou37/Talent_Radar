import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { BrowserFrame, Camera, ClipVideo, Floating, FULL, lerpBox } from '../components/Browser';
import { Background, useLayout, Words } from '../components/core';
import { CLIPS, markT } from '../clips';
import { C } from '../theme';

/** Beat 3 (7.6-13 s): the home page in a floating browser. "Amateur sport, measured." */
export const Home: React.FC = () => {
  const frame = useCurrentFrame();
  const { W, v } = useLayout();
  const clip = CLIPS.home;
  // the hero (radar + featured card), then the scroll onto the rising cards
  const scroll = markT(clip, /scroll start/, 7);
  const at = Math.max(0, scroll - 4.2);
  const rate = 1.3;

  const glow = `radial-gradient(ellipse 60% 50% at 50% 60%, rgba(200,245,66,0.07), transparent 70%)`;

  if (v) {
    const fw = 1000;
    const fh = 900;
    const focus = lerpBox(frame, [
      [0, { x: 300, y: 20, w: 1320, h: 1060 }],
      [150, { x: 340, y: 40, w: 1240, h: 1000 }],
    ]);
    return (
      <Background glow={glow}>
        <div style={{ position: 'absolute', top: 250, left: 60, right: 60 }}>
          <Words lines={['Amateur sport,', 'measured.']} start={14} size={104} align="center" accent={['measured']} />
        </div>
        <Floating start={0} dur={46} rx={18} ry={-16} rz={2} z={-300} drift={0.6} style={{ position: 'absolute', left: (W - fw) / 2, top: 600 }}>
          <BrowserFrame w={fw} h={fh}>
            <Camera w={fw} h={fh} focus={focus}>
              <ClipVideo clip={clip} at={at} rate={rate} />
            </Camera>
          </BrowserFrame>
        </Floating>
      </Background>
    );
  }

  const fw = 1400;
  const fh = 788;
  const focus = lerpBox(frame, [
    [0, FULL],
    [160, { x: 90, y: 50, w: 1740, h: 979 }],
  ]);
  return (
    <Background glow={glow}>
      <div style={{ position: 'absolute', top: 62, left: 0, right: 0 }}>
        <Words lines={['Amateur sport, measured.']} start={14} size={78} align="center" accent={['measured']} />
      </div>
      <Floating start={0} dur={48} rx={20} ry={-24} rz={3} z={-320} drift={0.5} style={{ position: 'absolute', left: (W - fw) / 2, top: 196 }}>
        <BrowserFrame w={fw} h={fh}>
          <Camera w={fw} h={fh} focus={focus}>
            <ClipVideo clip={clip} at={at} rate={rate} />
          </Camera>
        </BrowserFrame>
      </Floating>
      <AbsoluteFill style={{ pointerEvents: 'none', background: `linear-gradient(180deg, transparent 88%, ${C.bg} 100%)` }} />
    </Background>
  );
};
