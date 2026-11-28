import React from 'react';
import { Html5Audio, interpolate, Sequence, staticFile } from 'remotion';
import data from '../clips.json';
import { DURATION, FPS } from '../timeline';

type Line = { id: string; file: string; start: number; duration: number | null; text: string };
const audio = data as unknown as { voiceover?: Line[]; music?: { file: string; duration: number | null } | null };
const LINES = audio.voiceover ?? [];

const MUSIC = 0.55;
const DUCKED = 0.18;
const DOWN = 0.25; // s, ramp down before a line
const UP = 0.4; // s, ramp back up after it

/** 0 (no voice) .. 1 (a voice line plays), with the ramps. */
const duckAt = (t: number) => {
  let d = 0;
  for (const l of LINES) {
    const a = l.start;
    const b = l.start + (l.duration ?? 3);
    const v = interpolate(t, [a - DOWN, a, b, b + UP], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    d = Math.max(d, v);
  }
  return d;
};

/**
 * The voice-over (audio/voiceover, volume 1) and, when audio/music.mp3 exists,
 * the music under it: 0.55, ducked to 0.18 under the voice, 0.5 s fade-in, 2 s fade-out.
 */
export const Soundtrack: React.FC = () => (
  <>
    {audio.music && (
      <Html5Audio
        src={staticFile(audio.music.file)}
        loop
        volume={f => {
          const t = f / FPS;
          const fade = Math.min(
            interpolate(t, [0, 0.5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
            interpolate(t, [DURATION / FPS - 2, DURATION / FPS], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
          );
          return (MUSIC - (MUSIC - DUCKED) * duckAt(t)) * fade;
        }}
      />
    )}
    {LINES.map(l => (
      <Sequence key={l.id} from={Math.round(l.start * FPS)} name={`vo ${l.id}`} layout="none">
        <Html5Audio src={staticFile(l.file)} volume={1} />
      </Sequence>
    ))}
  </>
);
