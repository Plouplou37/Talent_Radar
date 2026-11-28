// Every timing of the video, in one place. 30 fps, 60 s = 1800 frames.
// The edit sits on the beat grid of the music (123 BPM, one beat = 0.488 s, beat 0 = frame 0):
// every scene cut and the opening's hits land on a beat (b(n)). BEATS lists the strong hits.

export const FPS = 30;
export const DURATION = 60 * FPS;
export const s = (seconds: number) => Math.round(seconds * FPS);

export const BPM = 123;
/** Frame of beat n of the music. */
export const b = (n: number) => Math.round((n * 60 * FPS) / BPM);

/** The URL on the end card. PLACEHOLDER: replace with the real address before publishing. */
export const URL_PLACEHOLDER = 'talentradar.app';

/** Frames a transition lasts: the outgoing scene lingers this long after its end, under or beside the next. */
export const T = 14;

export type SceneKey =
  | 'opening'
  | 'home'
  | 'upload'
  | 'moment'
  | 'growth'
  | 'scout'
  | 'trust'
  | 'end';

/** [start, end] of each scene, in frames. Scenes 1 (cold open) and 2 (logo) are one continuous shot: `opening`. */
export const SCENES: Record<SceneKey, { from: number; to: number }> = {
  opening: { from: 0, to: b(16) }, // 0-4 s cold open, 4-7.8 s logo; the home opens through the centre circle
  home: { from: b(16), to: b(27) }, // 7.80-13.17 s
  upload: { from: b(27), to: b(47) }, // 13.17-22.93 s
  moment: { from: b(47), to: b(64) }, // 22.93-31.22 s
  growth: { from: b(64), to: b(76) }, // 31.22-37.07 s
  scout: { from: b(76), to: b(94) }, // 37.07-45.85 s
  trust: { from: b(94), to: b(111) }, // 45.85-54.15 s
  end: { from: b(111), to: DURATION }, // 54.15-60 s
};

/** Inside the opening (frames from 0). */
export const OPENING = {
  word1: 6, // "Every"
  word2: b(1), // "Sunday,"
  word3: b(2), // "millions"
  word4: b(3), // "play."
  wipe: b(4), // the words wipe out
  nobody: b(5), // "Nobody is watching."
  morph: b(8), // the halfway line and the centre circle become the monogram
  letters: b(9), // T and R close in
  sweep: b(10), // the radar sweep
  wordmark: b(11),
  tagline: b(12),
  iris: b(16) - 6, // the centre circle opens onto the home page
};

/** Strong hits for the music editor (seconds). */
export const BEATS: { t: number; what: string }[] = [
  ...Object.entries(OPENING).map(([what, f]) => ({ t: f / FPS, what })),
  ...Object.entries(SCENES).map(([what, sc]) => ({ t: sc.from / FPS, what: `cut: ${what}` })),
].sort((x, y) => x.t - y.t);
