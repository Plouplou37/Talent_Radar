import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Monogram, RadarDisc } from '../components/brand';
import { Background, clamp, ease, useLayout, Words } from '../components/core';
import { C, FONT } from '../theme';
import { URL_PLACEHOLDER } from '../timeline';

/** Beat 9 (54-60 s): radar, logo, "Get seen.", the URL, the partners. Everything still from 58.5 s. */
export const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, H, v } = useLayout();

  const radarIn = ease(frame, 0, 30);
  const logo = spring({ frame: frame - 8, fps, config: { damping: 15, stiffness: 140 } });
  const word = ease(frame, 16, 20);
  const url = ease(frame, 42, 20);
  const partners = ease(frame, 54, 20);
  // the sweep slows to a stop for the hold
  const sweepAngle = interpolate(frame, [0, 135], [0, 300], { ...clamp, easing: t => 1 - (1 - t) * (1 - t) });

  const disc = v ? 1000 : 980;
  const cy = v ? 700 : 400;
  const monoW = v ? 360 : 280;
  const getSeen = v ? 170 : 150;

  return (
    <Background glow={`radial-gradient(circle at 50% ${(cy / H) * 100}%, rgba(200,245,66,0.08), transparent 45%)`}>
      <div style={{ position: 'absolute', left: (W - disc) / 2, top: cy - disc / 2, opacity: 0.85 }}>
        <SweepDisc size={disc} angle={sweepAngle} appear={radarIn} />
      </div>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% ${(cy / H) * 100}%, transparent ${v ? 22 : 28}%, ${C.bg}cc ${v ? 34 : 46}%)` }} />

      {/* the monogram and the name */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: cy - (monoW * 206) / 348 / 2 - (v ? 40 : 30),
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div style={{ transform: `scale(${0.7 + logo * 0.3})`, opacity: Math.min(1, logo * 1.5), filter: `drop-shadow(0 0 40px rgba(200,245,66,${0.12 * logo}))` }}>
          <Monogram width={monoW} id="end" />
        </div>
        <div
          style={{
            marginTop: v ? 34 : 26,
            fontFamily: FONT,
            fontWeight: 750,
            fontSize: v ? 64 : 52,
            letterSpacing: '-0.045em',
            color: C.logo,
            opacity: word,
            transform: `translateY(${(1 - word) * 20}px)`,
          }}
        >
          Talent Radar
        </div>
      </div>

      {/* Get seen. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: v ? 1150 : 668 }}>
        <Words lines={['Get seen.']} start={24} size={getSeen} align="center" accent={['seen']} style={{ fontWeight: 800, letterSpacing: '-0.055em' }} stagger={5} />
      </div>

      {/* the URL (placeholder) and the partners */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: v ? 1400 : 852,
          display: 'flex',
          justifyContent: 'center',
          opacity: url,
          transform: `translateY(${(1 - url) * 16}px)`,
        }}
      >
        <span
          style={{
            fontFamily: FONT,
            fontSize: v ? 46 : 38,
            fontWeight: 600,
            letterSpacing: '-0.02em',
            color: C.text,
            padding: v ? '16px 38px' : '12px 30px',
            borderRadius: 999,
            border: `1.5px solid ${C.volt}66`,
            background: 'rgba(200,245,66,0.06)',
          }}
        >
          {URL_PLACEHOLDER}
        </span>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: v ? 1560 : 958,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'baseline',
          gap: v ? 22 : 18,
          fontFamily: FONT,
          opacity: partners,
        }}
      >
        <span style={{ fontSize: v ? 24 : 20, fontWeight: 700, letterSpacing: '0.16em', color: C.muted }}>HACKATHON PARTNERS</span>
        <span style={{ fontSize: v ? 38 : 32, fontWeight: 700, letterSpacing: '-0.03em', color: C.text }}>OpenAI</span>
        <span style={{ fontSize: v ? 34 : 28, color: C.borderHi }}>·</span>
        <span style={{ fontSize: v ? 38 : 32, fontWeight: 800, letterSpacing: '-0.04em', color: C.text }}>Mollie</span>
      </div>
      {/* the music's licence (CC BY 4.0) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: v ? 1660 : 1024,
          textAlign: 'center',
          fontFamily: FONT,
          fontSize: v ? 20 : 18,
          fontWeight: 500,
          color: '#5B6676',
          opacity: partners,
        }}
      >
        Music: "Raving Energy" by Kevin MacLeod (incompetech.com), CC BY 4.0
      </div>
    </Background>
  );
};

/** The radar disc, its beam driven by an angle (so it can come to rest). */
const SweepDisc: React.FC<{ size: number; angle: number; appear: number }> = ({ size, angle, appear }) => (
  <div style={{ position: 'relative', width: size, height: size }}>
    <RadarDisc size={size} speed={0} startAngle={angle} appear={appear} />
  </div>
);
