import { staticFile } from 'remotion';
import data from './clips.json';

export type Box = { x: number; y: number; w: number; h: number };
type Mark = { label: string; t: number; boxes?: Record<string, Box> };
type FileInfo = { file: string; duration: number | null; marks: Mark[] };

const files = (data as unknown as { files: Record<string, FileInfo> }).files;

export type Clip = {
  /** null: the clip has not arrived, a placeholder stands in. */
  src: string | null;
  name: string;
  duration: number;
  marks: Mark[];
};

/**
 * The first of the candidate names that exists in public/clips (see scripts/sync-clips.mjs).
 * Raw shots (shotN-*) carry the key moments and the boxes of key elements.
 */
export const getClip = (label: string, candidates: string[], fallbackDuration = 10): Clip => {
  for (const c of candidates) {
    const f = files[c];
    if (f) return { src: staticFile(f.file), name: c, duration: f.duration ?? fallbackDuration, marks: f.marks ?? [] };
  }
  return { src: null, name: label, duration: fallbackDuration, marks: [] };
};

/** Time (s) of the first key moment whose label matches. */
export const markT = (clip: Clip, re: RegExp, fallback: number): number => {
  const m = clip.marks.find(x => re.test(x.label));
  return m ? Math.max(0, m.t) : fallback;
};

/** On-screen box (1920x1080 px) of a key element at a key moment. */
export const markBox = (clip: Clip, re: RegExp, key: string, fallback: Box): Box => {
  for (const m of clip.marks) {
    if (re.test(m.label) && m.boxes && m.boxes[key]) {
      const b = m.boxes[key] as Box & { width?: number; height?: number };
      return { x: b.x, y: b.y, w: b.w ?? b.width ?? fallback.w, h: b.h ?? b.height ?? fallback.h };
    }
  }
  return fallback;
};

export const CLIPS = {
  home: getClip('01-home', ['shot1-home', '01-home'], 13.6),
  upload: getClip('02-upload + 03-analysis + 04-reveal', ['shot2-upload', '02-upload'], 28),
  profile: getClip('05-profile-history + 06-heatmap', ['shot3-profile', '05-profile-history'], 13.4),
  scout: getClip('07-ai-scout', ['shot4-scout', '07-ai-scout'], 14),
  unlock: getClip('08-unlock', ['shot5-unlock', '08-unlock'], 20),
  accept: getClip('09-contact-accept', ['shot6-accept', '09-contact-accept'], 9),
};
