import React from 'react';
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { BrowserFrame, Camera, ClipVideo, Floating, FULL, lerpBox } from '../components/Browser';
import { Background, clamp, ease, LightLeak, useLayout, Words } from '../components/core';
import { CheckIcon } from '../components/brand';
import { CLIPS, markBox, markT } from '../clips';
import { C, FONT } from '../theme';
import { SCENES } from '../timeline';

const STAGES = [
  'Ingesting footage',
  'Detecting players and ball',
  'Tracking and identifying players',
  'Recognising match events',
  'Extracting player statistics',
  'Adjusting to the league level',
  'Updating player cards',
];

/** Local frame of the cut from the upload form to the analysis. */
const CUT = 90;
const LEN = SCENES.upload.to - SCENES.upload.from;
/** The recorder's marks run about 0.75 s ahead of the footage. */
const LAG = 0.75;

/** Beat 4 (13-23 s): the upload form, then the 7-stage analysis with a stage counter. */
export const Upload: React.FC = () => {
  const frame = useCurrentFrame();
  const { W, v } = useLayout();
  const clip = CLIPS.upload;

  // part A: typing the opponent and sending (the click lands just before the cut)
  const click = markT(clip, /click Analyse/, 3.98) + LAG;
  const rateA = 1.2;
  const atA = Math.max(0, click - (CUT / 30) * rateA + 0.35);
  const form = markBox(clip, /type opponent/, 'form', { x: 320, y: 335, w: 1280, h: 524 });

  // part B: the analysis, squeezed into the rest of the scene
  const tA = markT(clip, /analysis page/, 4.96) + LAG;
  const tEnd = markT(clip, /analysis complete/, 20.38) + LAG - 0.15;
  const rateB = (tEnd - tA) / ((LEN - CUT) / 30);
  const panel = markBox(clip, /stage 1 of 7/, 'pipelinePanel', { x: 320, y: 371, w: 758, h: 560 });
  const stageTimes = STAGES.map((_, i) => markT(clip, new RegExp(`stage ${i + 1} of 7`), tA - LAG + 0.2 + i * 2.1) + LAG);
  const stageFrame = (t: number) => CUT + ((t - tA) / rateB) * 30;
  const local = frame;
  const stage = stageTimes.filter(t => stageFrame(t) <= local).length; // 1..7 once started
  const done = local >= LEN - 5;

  const fw = v ? 1000 : 1400;
  const fhA = v ? 900 : 788;

  const focusA = lerpBox(frame, [
    [0, FULL],
    [70, { x: form.x - 40, y: form.y - 60, w: form.w + 80, h: form.h + 120 }],
  ]);
  const focusB = lerpBox(frame - CUT, [
    [0, { x: 320, y: 200, w: 1280, h: 760 }],
    [36, { x: panel.x - 10, y: panel.y - 10, w: panel.w + 20, h: panel.h + 50 }],
  ]);

  const head = v ? 104 : 78;

  // ── Part A ──
  const partA = (
    <Sequence durationInFrames={CUT + 2} name="upload form">
      <Background>
        <div style={{ position: 'absolute', top: v ? 270 : 62, left: 60, right: 60 }}>
          <Words lines={v ? ['Upload', 'the match.'] : ['Upload the match.']} start={10} end={CUT - 14} size={head} align="center" accent={['match']} />
        </div>
        <Floating start={0} dur={1} rx={0} ry={0} rz={0} z={0} drift={0.4} style={{ position: 'absolute', left: (W - fw) / 2, top: v ? 600 : 196 }}>
          <BrowserFrame w={fw} h={fhA}>
            <Camera w={fw} h={fhA} focus={focusA}>
              <ClipVideo clip={clip} at={atA} rate={rateA} />
            </Camera>
          </BrowserFrame>
        </Floating>
      </Background>
    </Sequence>
  );

  // ── Part B ──
  const fwB = v ? 1000 : 1060;
  const fhB = v ? 880 : 800;
  const push = ease(frame, CUT, 30);
  const partB = (
    <Sequence from={CUT} name="analysis">
      <Background glow="radial-gradient(ellipse 50% 50% at 70% 55%, rgba(205,187,255,0.06), transparent 70%)">
        <div style={{ position: 'absolute', top: v ? 250 : 62, left: v ? 60 : 120, right: 60 }}>
          <Words
            lines={v ? ['The engine', 'reads it.'] : ['The engine reads it.']}
            start={6}
            size={head}
            align={v ? 'center' : 'left'}
            accent={['reads']}
          />
        </div>
        <div
          style={{
            position: 'absolute',
            left: v ? (W - fwB) / 2 : 120,
            top: v ? 560 : 196,
            transform: `scale(${interpolate(push, [0, 1], [0.94, 1])})`,
            transformOrigin: '50% 50%',
          }}
        >
          <BrowserFrame w={fwB} h={fhB}>
            <Camera w={fwB} h={fhB} focus={focusB}>
              <ClipVideo clip={clip} at={tA} rate={rateB} />
            </Camera>
          </BrowserFrame>
        </div>
        <StageCounter
          stage={Math.max(1, stage)}
          done={done}
          v={v}
          style={v ? { left: 40, right: 40, top: 1480 } : { left: 120 + fwB + 60, width: 1920 - (120 + fwB + 60) - 100, top: 250 }}
          startLocal={CUT}
          stageFrames={stageTimes.map(stageFrame)}
        />
        <LightLeak at={-2} dur={16} from="right" />
      </Background>
    </Sequence>
  );

  return (
    <AbsoluteFill>
      {partA}
      {partB}
    </AbsoluteFill>
  );
};

/** A big "4/7" with the stage name and seven segments that fill. */
const StageCounter: React.FC<{
  stage: number;
  done: boolean;
  v: boolean;
  style: React.CSSProperties;
  startLocal: number;
  stageFrames: number[];
}> = ({ stage, done, v, style, startLocal, stageFrames }) => {
  const frame = useCurrentFrame() + startLocal; // the scene's local frame
  const { fps } = useVideoConfig();
  const appear = ease(frame, startLocal + 10, 20);
  const last = stageFrames[stage - 1] ?? startLocal;
  const pop = spring({ frame: frame - last, fps, config: { damping: 12, stiffness: 200 } });
  const big = v ? 150 : 210;

  if (v) {
    return (
      <div style={{ position: 'absolute', ...style, opacity: appear, transform: `translateY(${(1 - appear) * 30}px)`, fontFamily: FONT }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
          <div style={{ fontSize: big * 0.62, fontWeight: 800, letterSpacing: '-0.05em', color: C.volt, lineHeight: 1, fontVariantNumeric: 'tabular-nums', transform: `scale(${0.85 + pop * 0.15})`, transformOrigin: 'left center' }}>
            {stage}
            <span style={{ color: C.muted }}>/7</span>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: '0.14em', color: C.ai }}>{done ? 'ANALYSIS COMPLETE' : 'STAGE'}</div>
            <div style={{ fontSize: 40, fontWeight: 650, letterSpacing: '-0.02em', color: C.text, marginTop: 4, whiteSpace: 'nowrap' }}>{STAGES[stage - 1]}</div>
          </div>
        </div>
        <Segments stage={stage} done={done} frame={frame} stageFrames={stageFrames} h={10} />
      </div>
    );
  }

  return (
    <div style={{ position: 'absolute', ...style, opacity: appear, transform: `translateX(${(1 - appear) * 40}px)`, fontFamily: FONT }}>
      <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '0.16em', color: C.ai }}>{done ? 'ANALYSIS COMPLETE' : 'STAGE'}</div>
      <div
        style={{
          fontSize: big,
          fontWeight: 800,
          letterSpacing: '-0.06em',
          color: C.volt,
          lineHeight: 0.95,
          fontVariantNumeric: 'tabular-nums',
          transform: `scale(${0.86 + pop * 0.14})`,
          transformOrigin: 'left bottom',
          marginTop: 8,
        }}
      >
        {stage}
        <span style={{ color: C.borderHi }}>/7</span>
      </div>
      <Segments stage={stage} done={done} frame={frame} stageFrames={stageFrames} h={8} />
      <div style={{ marginTop: 34, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {STAGES.map((name, i) => {
          const isDone = i < stage - 1 || done;
          const current = i === stage - 1 && !done;
          const tick = ease(frame, (stageFrames[i + 1] ?? 9999) - 2, 10);
          return (
            <div
              key={name}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                fontSize: 27,
                fontWeight: current ? 700 : 550,
                letterSpacing: '-0.015em',
                color: isDone ? C.text2 : current ? C.text : '#4A5464',
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 99,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: isDone ? C.volt : 'transparent',
                  border: `2px solid ${isDone ? C.volt : current ? C.ai : C.border}`,
                  boxShadow: current ? `0 0 16px ${C.ai}66` : undefined,
                }}
              >
                {isDone && <CheckIcon size={22} progress={i === 6 ? ease(frame, LEN - 5, 8) : tick} stroke={3.4} />}
              </span>
              {name}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Segments: React.FC<{ stage: number; done: boolean; frame: number; stageFrames: number[]; h: number }> = ({
  stage,
  done,
  frame,
  stageFrames,
  h,
}) => (
  <div style={{ display: 'flex', gap: 8, marginTop: 22 }}>
    {stageFrames.map((f, i) => {
      const next = stageFrames[i + 1] ?? f + 60;
      const fill = done || i < stage - 1 ? 1 : i === stage - 1 ? interpolate(frame, [f, next], [0.1, 1], clamp) : 0;
      return (
        <div key={i} style={{ flex: 1, height: h, borderRadius: 99, background: C.border, overflow: 'hidden' }}>
          <div style={{ width: `${fill * 100}%`, height: '100%', background: i === stage - 1 && !done ? C.ai : C.volt, borderRadius: 99 }} />
        </div>
      );
    })}
  </div>
);
