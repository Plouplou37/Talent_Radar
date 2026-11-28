import React from 'react';
import { AbsoluteFill, interpolate, random, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Box, CLIPS, markBox, markT } from '../clips';
import { BrowserFrame, Camera, cameraPoint, ClipVideo, lerpBox } from '../components/Browser';
import { CheckIcon, LockIcon } from '../components/brand';
import { Background, clamp, ease, PartnerPill, useLayout, Words } from '../components/core';
import { C, EASE, FONT } from '../theme';

// Beat 8, 46-54 s (240 frames). Local frames; hits on the 15-frame grid.
const K = {
  locked: 0, // the locked profile (46.0 s)
  checkout: 30, // the Mollie stand-in checkout (47.0 s)
  pay: 55, // "Pay" is clicked in the clip
  reveal: 60, // motion graphic: the anonymous name (48.0 s)
  glitch: 75, // glitch into "Rayan Morel" (48.5 s)
  unlocked: 90, // the lock opens (49.0 s)
  accept: 135, // the player's inbox (50.5 s)
  click: 180, // Accept (52.0 s)
  line1Out: 126,
  line2In: 138,
  pill: 20,
  pillOut: 126,
};

const unlock = CLIPS.unlock;
const accept = CLIPS.accept;
const tLocked = markT(unlock, /locked profile/, 9.03);
const tPay = markT(unlock, /click Pay/, 18.25);
const tClickAccept = markT(accept, /click Accept/, 2.51);
const title = markBox(unlock, /locked profile/, 'title', { x: 320, y: 108, w: 519, h: 35 });
const requestBtn = markBox(unlock, /locked profile/, 'requestContact', { x: 1353, y: 108, w: 247, h: 40 });
const checkout = markBox(unlock, /demo checkout/, 'checkout', { x: 736, y: 370, w: 448, h: 519 });
const payBtn = markBox(unlock, /demo checkout/, 'payButton', { x: 761, y: 739, w: 398, h: 44 });
const request = markBox(accept, /player inbox/, 'request', { x: 320, y: 215, w: 1280, h: 331 });
const acceptBtn = markBox(accept, /player inbox/, 'acceptButton', { x: 1514, y: 493, w: 65, h: 32 });

const geom = (L: ReturnType<typeof useLayout>) => {
  const { W, v } = L;
  if (!v) {
    const w = 1400;
    const h = 700;
    return { headY: 64, head: 76, fw: w, fh: h, fx: (W - w) / 2, fy: 222, pillY: 1000, pill: 26, name: 120 };
  }
  const w = 1000;
  const h = 900;
  return { headY: 250, head: 88, fw: w, fh: h, fx: (W - w) / 2, fy: 580, pillY: 1580, pill: 30, name: 100 };
};
type G = ReturnType<typeof geom>;

export const Trust: React.FC = () => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const g = geom(L);
  const { W, v } = L;
  const pillP = ease(frame, K.pill, 14) * (1 - ease(frame, K.pillOut, 10));
  return (
    <Background>
      <div style={{ position: 'absolute', left: 0, width: W, top: g.headY }}>
        <Words
          lines={v ? ['Anonymous', 'until they pay.'] : ['Anonymous until they pay.']}
          start={4}
          end={K.line1Out}
          size={g.head}
          align="center"
        />
      </div>
      <div style={{ position: 'absolute', left: 0, width: W, top: g.headY }}>
        <Words
          lines={v ? ['The player', 'always decides.'] : ['The player always decides.']}
          start={K.line2In}
          size={g.head}
          align="center"
          accent={['decides']}
        />
      </div>

      {frame < K.reveal + 6 && <Unlock g={g} />}
      {frame >= K.reveal - 2 && frame < K.accept + 12 && <Reveal g={g} />}
      {frame >= K.accept - 2 && <Accept g={g} />}

      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: g.pillY,
          display: 'flex',
          justifyContent: 'center',
          opacity: pillP,
          transform: `translateY(${(1 - ease(frame, K.pill, 14)) * 16}px)`,
        }}
      >
        <PartnerPill prefix="Payments by" name="Mollie" size={g.pill} />
      </div>
    </Background>
  );
};

/** The locked profile, then the checkout: the clip, fast, in a browser frame. */
const Unlock: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { v } = useLayout();
  // the frame leaves by flying into the screen (scale-through to the reveal)
  const out = interpolate(frame, [K.reveal - 6, K.reveal + 6], [0, 1], { ...clamp, easing: EASE });
  const a: Box = v
    ? { x: title.x - 20, y: title.y - 40, w: 760, h: 560 }
    : { x: title.x - 40, y: title.y - 60, w: requestBtn.x + requestBtn.w - title.x + 80, h: 620 };
  const b: Box = v
    ? { x: checkout.x - 20, y: checkout.y - 30, w: checkout.w + 40, h: checkout.h + 40 }
    : { x: checkout.x - 200, y: checkout.y - 95, w: checkout.w + 400, h: checkout.h + 110 };
  const before = frame < K.checkout;
  const focus = before
    ? lerpBox(frame, [
        [0, { ...a, x: a.x - 20, w: a.w + 40, h: a.h + 24 }],
        [K.checkout, a],
      ])
    : lerpBox(frame, [
        [K.checkout, { ...b, x: b.x - 40, w: b.w + 80, y: b.y - 20, h: b.h + 40 }],
        [K.reveal, b],
      ]);
  const pc = cameraPoint(g.fw, g.fh, focus, payBtn.x + payBtn.w / 2, payBtn.y + payBtn.h / 2);
  const rip = interpolate(frame, [K.pay, K.pay + 14], [0, 1], clamp);
  // the lock on "Request contact" pulses on the locked profile
  const rc = cameraPoint(g.fw, g.fh, focus, requestBtn.x + requestBtn.w / 2, requestBtn.y + requestBtn.h / 2);
  const pulse = interpolate(frame, [8, 26], [0, 1], clamp);
  return (
    <div
      style={{
        position: 'absolute',
        left: g.fx,
        top: g.fy,
        transform: `scale(${1 + out * 0.5})`,
        opacity: 1 - out,
        filter: out > 0.02 ? `blur(${out * 10}px)` : undefined,
      }}
    >
      <BrowserFrame w={g.fw} h={g.fh}>
        <Camera w={g.fw} h={g.fh} focus={focus}>
          {before ? (
            <ClipVideo clip={unlock} at={tLocked + 0.3} />
          ) : (
            <Sequence from={K.checkout} layout="none">
              <ClipVideo clip={unlock} at={tPay - (K.pay - K.checkout) / 30} />
            </Sequence>
          )}
        </Camera>
        {before && pulse > 0 && pulse < 1 && (
          <div
            style={{
              position: 'absolute',
              left: rc.x - 60 * rc.scale,
              top: rc.y - 60 * rc.scale,
              width: 120 * rc.scale,
              height: 120 * rc.scale,
              borderRadius: '50%',
              border: `3px solid ${C.volt}`,
              transform: `scale(${0.4 + pulse * 1.2})`,
              opacity: 1 - pulse,
            }}
          />
        )}
        {!before && rip > 0 && rip < 1 && (
          <div
            style={{
              position: 'absolute',
              left: pc.x - 80,
              top: pc.y - 80,
              width: 160,
              height: 160,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${C.volt}66, transparent 70%)`,
              border: `3px solid ${C.volt}`,
              transform: `scale(${0.3 + rip * 1.6})`,
              opacity: 1 - rip,
            }}
          />
        )}
      </BrowserFrame>
      {v && null}
    </div>
  );
};

/** "Prospect FB-4240" glitches into "Rayan Morel", the lock opens. */
const Reveal: React.FC<{ g: G }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, H, v } = useLayout();
  const inP = spring({ frame: frame - K.reveal, fps, config: { damping: 15, stiffness: 140 } });
  const out = interpolate(frame, [K.accept - 4, K.accept + 10], [0, 1], { ...clamp, easing: EASE });
  const g0 = K.glitch;
  const glitching = frame >= g0 && frame < g0 + 12;
  const revealed = frame >= g0 + 6;
  const open = spring({ frame: frame - K.unlocked, fps, config: { damping: 11, stiffness: 160 } });
  const lockColor = revealed ? C.volt : C.text2;
  const name = revealed ? 'Rayan Morel' : 'Prospect FB-4240';
  // blur that clears as the glitch resolves
  const blur = frame < g0 ? 6 * (1 - ease(frame, K.reveal, 12)) + interpolate(frame, [K.reveal + 6, g0], [0, 3], clamp) : interpolate(frame, [g0, g0 + 12], [8, 0], clamp);
  const underline = ease(frame, K.unlocked, 14);
  const size = g.name;
  const cy = v ? H * 0.5 : H * 0.53;

  const slices = 7;
  const Text = (
    <div
      style={{
        fontFamily: FONT,
        fontWeight: 800,
        fontSize: size,
        letterSpacing: '-0.05em',
        lineHeight: 1.1,
        whiteSpace: 'nowrap',
        color: revealed ? C.text : C.text2,
      }}
    >
      {name}
    </div>
  );

  return (
    <AbsoluteFill
      style={{
        opacity: Math.min(1, inP * 1.5) * (1 - out),
        transform: `scale(${(0.9 + inP * 0.1) * (1 - out * 0.08)})`,
        filter: out > 0.02 ? `blur(${out * 10}px)` : undefined,
      }}
    >
      {/* a soft glow behind, volt once revealed */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 40% 30% at 50% ${(cy / H) * 100}%, ${revealed ? 'rgba(200,245,66,0.16)' : 'rgba(126,138,155,0.10)'}, transparent 70%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: cy - size * 1.6,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        {/* the lock */}
        <div
          style={{
            width: size * 1.05,
            height: size * 1.05,
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: revealed ? 'rgba(200,245,66,0.12)' : C.surface,
            border: `2px solid ${revealed ? C.volt : C.borderHi}`,
            boxShadow: revealed ? `0 0 60px -6px ${C.volt}88` : undefined,
            marginBottom: size * 0.35,
          }}
        >
          <LockIcon size={size * 0.55} open={open} color={lockColor} />
        </div>
        {/* the name, with an RGB-split glitch */}
        <div style={{ position: 'relative', filter: blur > 0.3 ? `blur(${blur}px)` : undefined }}>
          {glitching ? (
            <>
              {Array.from({ length: slices }).map((_, i) => {
                const top = (i / slices) * 100;
                const bottom = 100 - ((i + 1) / slices) * 100;
                const dx = (random(`gx-${i}-${frame}`) - 0.5) * size * 0.5;
                return (
                  <div key={i} style={{ position: i === 0 ? 'relative' : 'absolute', inset: 0, clipPath: `inset(${top}% 0 ${bottom}% 0)`, transform: `translateX(${dx}px)` }}>
                    {Text}
                  </div>
                );
              })}
              <div style={{ position: 'absolute', inset: 0, transform: `translateX(${size * 0.06}px)`, mixBlendMode: 'screen', opacity: 0.7, color: '#ff3b6b' }}>
                <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size, letterSpacing: '-0.05em', lineHeight: 1.1, whiteSpace: 'nowrap', color: C.ai }}>{name}</div>
              </div>
              <div style={{ position: 'absolute', inset: 0, transform: `translateX(${-size * 0.06}px)`, mixBlendMode: 'screen', opacity: 0.7 }}>
                <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size, letterSpacing: '-0.05em', lineHeight: 1.1, whiteSpace: 'nowrap', color: C.volt }}>{name}</div>
              </div>
            </>
          ) : (
            Text
          )}
        </div>
        {/* volt underline + the label under it */}
        <div style={{ height: 6, width: size * 5.2 * underline, background: C.volt, borderRadius: 3, marginTop: size * 0.12, boxShadow: `0 0 20px ${C.volt}` }} />
        <div
          style={{
            marginTop: size * 0.3,
            fontFamily: FONT,
            fontSize: size * 0.3,
            fontWeight: 600,
            color: revealed ? C.text2 : C.muted,
            letterSpacing: '-0.01em',
            display: 'flex',
            gap: 14,
            alignItems: 'center',
          }}
        >
          {revealed ? (
            <>
              <span style={{ color: C.volt }}>Scout Pro</span> · Name and club unlocked
            </>
          ) : (
            <>Identity hidden</>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** The player's inbox: the request, "Accept" pressed with a ripple, accepted. */
const Accept: React.FC<{ g: G }> = ({ g: g0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { v } = useLayout();
  // a wider, shorter window: the inbox is one wide card
  const fh = v ? 640 : 600;
  const g = { ...g0, fh, fy: g0.fy + (g0.fh - fh) / 2 };
  const inP = spring({ frame: frame - K.accept, fps, config: { damping: 17, stiffness: 120 } });
  const wide: Box = v
    ? { x: request.x + request.w - 770, y: request.y - 60, w: 790, h: 506 }
    : { x: request.x - 30, y: request.y - 140, w: request.w + 60, h: 571 };
  const tight: Box = v
    ? { x: request.x + request.w - 650, y: request.y - 30, w: 670, h: 429 }
    : { x: request.x + 10, y: request.y - 60, w: request.w - 10, h: 547 };
  const focus = lerpBox(frame, [
    [K.accept, wide],
    [K.click - 5, tight],
  ]);
  const ac = cameraPoint(g.fw, g.fh, focus, acceptBtn.x + acceptBtn.w / 2, acceptBtn.y + acceptBtn.h / 2);
  const rip = interpolate(frame, [K.click, K.click + 22], [0, 1], { ...clamp, easing: EASE });
  const rip2 = interpolate(frame, [K.click + 5, K.click + 30], [0, 1], { ...clamp, easing: EASE });
  const check = spring({ frame: frame - K.click - 12, fps, config: { damping: 12, stiffness: 160 } });
  // the clip: Accept is clicked exactly on K.click
  const at = Math.max(0, tClickAccept - (K.click - K.accept) / 30);
  const chip = (
    <div
      style={{
        position: 'absolute',
        left: v ? g.fw / 2 - 210 : g.fw - 470,
        top: v ? g.fh - 140 : g.fh - 130,
        opacity: Math.min(1, check * 1.4),
        transform: `translateY(${(1 - check) * 30}px) scale(${0.9 + check * 0.1})`,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '18px 28px',
        borderRadius: 999,
        background: 'rgba(14,18,24,0.95)',
        border: `1.5px solid ${C.volt}`,
        boxShadow: `0 0 50px -10px ${C.volt}88, 0 30px 60px -20px rgba(0,0,0,0.9)`,
        fontFamily: FONT,
        fontSize: v ? 34 : 30,
        fontWeight: 700,
        color: C.text,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ width: 44, height: 44, borderRadius: 99, background: C.volt, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CheckIcon size={30} progress={check} />
      </span>
      Accepted by the player
    </div>
  );
  return (
    <div
      style={{
        position: 'absolute',
        left: g.fx,
        top: g.fy,
        transform: `scale(${0.88 + inP * 0.12}) translateY(${(1 - inP) * 60}px)`,
        opacity: Math.min(1, inP * 2),
      }}
    >
      <BrowserFrame w={g.fw} h={g.fh}>
        <Camera w={g.fw} h={g.fh} focus={focus}>
          <Sequence from={K.accept - 2} layout="none">
            <ClipVideo clip={accept} at={at} />
          </Sequence>
        </Camera>
        {/* on 9:16 the card is cropped on the left: let it fade into the window */}
        {v && <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: g.fw * 0.3, background: `linear-gradient(90deg, ${C.bg} 0%, ${C.bg}00 100%)` }} />}
        {rip > 0 && rip < 1 && (
          <>
            <div
              style={{
                position: 'absolute',
                left: ac.x - 100,
                top: ac.y - 100,
                width: 200,
                height: 200,
                borderRadius: '50%',
                background: `radial-gradient(circle, ${C.volt}88, ${C.volt}00 70%)`,
                transform: `scale(${0.2 + rip * 1.4})`,
                opacity: 1 - rip,
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: ac.x - 100,
                top: ac.y - 100,
                width: 200,
                height: 200,
                borderRadius: '50%',
                border: `4px solid ${C.volt}`,
                transform: `scale(${0.3 + rip2 * 2})`,
                opacity: 1 - rip2,
              }}
            />
          </>
        )}
        {/* a cursor pressing Accept */}
        <Cursor x={ac.x} y={ac.y} frame={frame} />
        {chip}
      </BrowserFrame>
    </div>
  );
};

const Cursor: React.FC<{ x: number; y: number; frame: number }> = ({ x, y, frame }) => {
  const arrive = interpolate(frame, [K.click - 30, K.click - 4], [0, 1], { ...clamp, easing: EASE });
  const press = frame >= K.click && frame < K.click + 6 ? 0.85 : 1;
  const leave = ease(frame, K.click + 24, 16);
  if (arrive <= 0) return null;
  const cx = x + (1 - arrive) * 220 + leave * 40;
  const cy = y + (1 - arrive) * 160 + leave * 60;
  return (
    <svg
      width={44}
      height={44}
      viewBox="0 0 24 24"
      style={{ position: 'absolute', left: cx - 6, top: cy - 4, opacity: arrive * (1 - leave), transform: `scale(${press})`, filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.6))' }}
    >
      <path d="M4 3l15 8.5-6.6 1.4L9.6 19.5z" fill="#fff" stroke="#0B0E13" strokeWidth={1.2} strokeLinejoin="round" />
    </svg>
  );
};
