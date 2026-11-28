import React from 'react';
import { AbsoluteFill, Freeze, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Camera, ClipVideo, lerpBox } from '../components/Browser';
import { Monogram } from '../components/brand';
import { PlayerCard, RAYAN } from '../components/Card';
import { Background, clamp, ease, LightLeak, useLayout, Words } from '../components/core';
import { Box, CLIPS, markBox, markT } from '../clips';
import { C, EASE, FONT } from '../theme';

/*
 * Beat 5 (23-31 s): THE moment.
 *  0-75   the real reveal: the camera dives onto Rayan's card while it counts 74 -> 77 (clip, slowed down)
 *  75     cut on a volt flash: the card flips in, full screen (25.5 s)
 *  90-105 the overall counts 74 -> 77, the volt "+3" pops on 105 (26.5 s)
 *  105-135 the attribute chips fly in; the headline lands on 120 (27 s)
 */
const K = {
  clipEnd: 75,
  flip: 75,
  count: 90,
  pop: 105,
  chips: 108,
  text: 117,
};

const CHIPS: [string, string][] = [
  ['SPD', '+2'],
  ['FIN', '+2'],
  ['TEC', '+4'],
  ['DEF', '+1'],
  ['STA', '+3'],
];

export const Moment: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Background glow="radial-gradient(ellipse at 50% 38%, rgba(242,201,76,0.10) 0%, transparent 60%)">
      {frame < K.clipEnd + 4 && <RevealClip />}
      {frame >= K.flip - 2 && <CardMoment />}
      <LightLeak at={K.flip - 6} dur={16} from="center" color={C.gold} />
    </Background>
  );
};

/* ── 1. The clip: the cards appear, the camera dives onto Rayan's ── */

const RevealClip: React.FC = () => {
  const frame = useCurrentFrame();
  const { W, H, v } = useLayout();
  const clip = CLIPS.upload;
  // The cards land ~0.75 s after the recorder's "shows 74" mark (screencast latency): 74 is on screen
  // for ~0.2 s, then 77. Start just before they land, at half speed.
  const shows74 = markT(clip, /Rayan card shows 74/, 20.5);
  const at = Math.max(0, shows74 + 0.45);
  // half speed, by holding each source frame twice (OffthreadVideo renders black with playbackRate < 1 here)
  const slow = 0.5;
  const card: Box = markBox(clip, /Rayan card shows 77/, 'rayanCardChipsAndRating', { x: 320, y: 590, w: 232, h: 349 });
  // first the scoreboard and the row of cards (4-1, the cards landing), then the dive onto Rayan's
  const grid: Box = v ? { x: 300, y: 230, w: 760, h: 1351 } : { x: 300, y: 225, w: 1320, h: 743 };
  const tight: Box = v
    ? { x: card.x - 14, y: card.y - 30, w: card.w + 28, h: card.h + 60 }
    : { x: card.x - 60, y: card.y - 30, w: card.w + 120, h: card.h + 50 };
  const focus = lerpBox(frame, [
    [6, grid],
    [34, tight],
  ]);
  // the dive out, into the motion graphic
  const out = interpolate(frame, [K.clipEnd - 12, K.clipEnd + 2], [0, 1], { ...clamp, easing: (t: number) => t * t });
  return (
    <AbsoluteFill style={{ transform: `scale(${1 + out * 0.6})`, filter: out > 0.02 ? `blur(${out * 16}px)` : undefined, opacity: 1 - out * 0.6 }}>
      <Camera w={W} h={H} focus={focus}>
        <Freeze frame={Math.floor(frame * slow)}>
          <ClipVideo clip={clip} at={at} />
        </Freeze>
      </Camera>
      {/* a gold ring that breathes when the rating moves */}
      <CardHalo frame={frame} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 45%, rgba(11,14,19,0.75) 100%)' }} />
    </AbsoluteFill>
  );
};

const CardHalo: React.FC<{ frame: number }> = ({ frame }) => {
  const { W, H } = useLayout();
  const p = interpolate(frame, [32, 56], [0, 1], clamp);
  if (p <= 0 || p >= 1) return null;
  const r = Math.min(W, H) * (0.3 + p * 0.5);
  return (
    <div
      style={{
        position: 'absolute',
        left: W / 2 - r,
        top: H / 2 - r,
        width: r * 2,
        height: r * 2,
        borderRadius: '50%',
        border: `${4 * (1 - p) + 1}px solid ${C.gold}`,
        opacity: (1 - p) * 0.6,
      }}
    />
  );
};

/* ── 2. The motion graphic: the card flips in, the number moves ── */

const CardMoment: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, H, v } = useLayout();

  const cardW = v ? 660 : 500;
  const cardH = cardW * 1.14;
  const cx = W / 2;
  const cardTop = v ? 690 : 96;

  // flip: from the back (180) to the face, a spring with a little overshoot
  const flip = spring({ frame: frame - K.flip, fps, config: { damping: 13, stiffness: 95, mass: 1 } });
  const rotY = (1 - flip) * -180;
  const lift = interpolate(flip, [0, 1], [0.7, 1]);

  // the count
  const n = Math.round(interpolate(frame, [K.count, K.pop], [74, 77], clamp));
  const pop = spring({ frame: frame - K.pop, fps, config: { damping: 9, stiffness: 220, mass: 0.7 } });
  const tick = frame >= K.count && frame <= K.pop + 2 ? 1 + 0.05 * Math.max(0, Math.sin(((frame - K.count) / 5) * Math.PI)) : 1;

  // the camera: pushed in on the number while it counts, then it pulls back
  const push = interpolate(frame, [K.flip, K.flip + 18], [0, 1], { ...clamp, easing: EASE }) * (1 - ease(frame, K.pop + 6, 30));
  const pushScale = 1 + push * (v ? 0.12 : 0.26);

  // a slow float after it has landed
  const float = Math.sin((frame - K.flip) / 22) * (v ? 6 : 4);
  const sheen = interpolate(frame, [K.pop - 2, K.pop + 22], [0, 1], clamp);

  // a slow push while the frame holds
  const hold = interpolate(frame, [K.text, 240 + 14], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ transform: `scale(${1 + hold * 0.035})` }}>
      {/* a soft gold glow behind the card */}
      <div
        style={{
          position: 'absolute',
          left: cx - cardW * 1.1,
          top: cardTop + cardH / 2 - cardW * 1.1,
          width: cardW * 2.2,
          height: cardW * 2.2,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(242,201,76,${0.16 + pop * 0.08}) 0%, transparent 62%)`,
          opacity: flip,
        }}
      />

      {/* the card */}
      <div
        style={{
          position: 'absolute',
          left: cx - cardW / 2,
          top: cardTop + float,
          width: cardW,
          perspective: 2400,
          transformOrigin: v ? '50% 12%' : '22% 14%',
          transform: `scale(${pushScale * tick * lift})`,
        }}
      >
        <div style={{ position: 'relative', transformStyle: 'preserve-3d', transform: `rotateY(${rotY}deg) rotateX(${(1 - flip) * 12}deg)` }}>
          <div style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
            <PlayerCard data={RAYAN} width={cardW} overall={n} sheen={sheen > 0 && sheen < 1 ? sheen : -1} />
          </div>
          <CardBack w={cardW} />
        </div>

        {/* the volt "+3" */}
        {pop > 0.01 && (
          <div
            style={{
              position: 'absolute',
              left: -cardW * 0.12,
              top: -cardW * 0.1,
              transform: `scale(${pop}) rotate(${-8 + (1 - pop) * -20}deg)`,
              transformOrigin: '70% 70%',
              padding: `${cardW * 0.012}px ${cardW * 0.05}px`,
              borderRadius: 999,
              background: C.volt,
              color: C.bg,
              fontFamily: FONT,
              fontWeight: 800,
              fontSize: cardW * 0.11,
              letterSpacing: '-0.04em',
              boxShadow: `0 0 ${cardW * 0.12}px ${C.volt}88, 0 10px 30px rgba(0,0,0,0.5)`,
            }}
          >
            +3
          </div>
        )}
      </div>

      {/* the attribute chips fly in */}
      {CHIPS.map(([a, d], i) => (
        <Chip key={a} label={a} delta={d} index={i} cardW={cardW} cardH={cardH} cardTop={cardTop} />
      ))}

      {/* the headline */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: v ? 236 : cardTop + cardH + 92,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <Words
          lines={v ? ['Every player gets', 'a card that moves', 'with every game.'] : ['Every player gets a card', 'that moves with every game.']}
          start={K.text}
          size={v ? 90 : 80}
          align="center"
          stagger={2}
          accent={['card', 'moves']}
        />
      </div>
    </AbsoluteFill>
  );
};

/** The back of the card: the monogram on the tier gradient. */
const CardBack: React.FC<{ w: number }> = ({ w }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      transform: 'rotateY(180deg)',
      backfaceVisibility: 'hidden',
      WebkitBackfaceVisibility: 'hidden',
      borderRadius: (22 * w) / 300,
      padding: (1.5 * w) / 300,
      background: `linear-gradient(150deg, ${C.gold} 0%, ${C.gold}66 42%, ${C.gold}38 100%)`,
    }}
  >
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: (20.5 * w) / 300,
        background: `radial-gradient(circle at 50% 45%, #1d2418 0%, #131821 50%, #0e1218 100%)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Monogram width={w * 0.5} color={C.gold} id="cardback" />
    </div>
  </div>
);

/** "SPD +2": a chip that flies in from outside and docks beside the card. */
const Chip: React.FC<{ label: string; delta: string; index: number; cardW: number; cardH: number; cardTop: number }> = ({
  label,
  delta,
  index,
  cardW,
  cardH,
  cardTop,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, v } = useLayout();
  const p = spring({ frame: frame - K.chips - index * 4, fps, config: { damping: 14, stiffness: 150, mass: 0.8 } });
  if (frame < K.chips + index * 4 - 1) return null;
  const size = v ? 40 : 30;
  // where it docks
  let x: number;
  let y: number;
  let fromX: number;
  let fromY: number;
  if (v) {
    // two rows under the card: 3 then 2
    const row = index < 3 ? 0 : 1;
    const inRow = row === 0 ? index : index - 3;
    const count = row === 0 ? 3 : 2;
    const cw = 230;
    const gap = 24;
    const total = count * cw + (count - 1) * gap;
    x = W / 2 - total / 2 + inRow * (cw + gap) + cw / 2;
    y = cardTop + cardH + 80 + row * 92;
    fromX = x + (inRow - (count - 1) / 2) * 500;
    fromY = y + 700;
  } else {
    // left of the card: SPD, FIN, TEC ; right: DEF, STA
    const left = index < 3;
    const k = left ? index : index - 3;
    const n = left ? 3 : 2;
    const spacing = 104;
    x = W / 2 + (left ? -1 : 1) * (cardW / 2 + 190);
    y = cardTop + cardH / 2 + (k - (n - 1) / 2) * spacing;
    fromX = x + (left ? -900 : 900);
    fromY = y + (k - 1) * 120;
  }
  const px = fromX + (x - fromX) * p;
  const py = fromY + (y - fromY) * p;
  const blur = Math.max(0, (1 - p) * 14);
  const float = Math.sin((frame - index * 9) / 18) * 3 * p;
  return (
    <div
      style={{
        position: 'absolute',
        left: px,
        top: py + float,
        transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * Math.min(1, p)})`,
        filter: blur > 0.4 ? `blur(${blur}px)` : undefined,
        opacity: Math.min(1, p * 2),
        display: 'flex',
        alignItems: 'baseline',
        gap: size * 0.35,
        padding: `${size * 0.34}px ${size * 0.62}px`,
        borderRadius: 999,
        background: 'rgba(200,245,66,0.10)',
        border: `1.5px solid rgba(200,245,66,0.45)`,
        boxShadow: `0 0 ${size}px -${size * 0.3}px rgba(200,245,66,0.5)`,
        fontFamily: FONT,
        fontSize: size,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ fontWeight: 600, letterSpacing: '0.06em', color: C.text2, fontSize: size * 0.8 }}>{label}</span>
      <span style={{ fontWeight: 800, color: C.volt, letterSpacing: '-0.02em' }}>{delta}</span>
    </div>
  );
};
