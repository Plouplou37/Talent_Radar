// Copies the recorded clips into public/clips/ and writes src/clips.json:
// for every clip its duration and its key moments (label, time, boxes of key elements).
// Sources: launch-video/clips/*.mp4 (+ manifest.json) and launch-video/clips/raw/*.mp4 (+ *.marks.json).
// Usage: node scripts/sync-clips.mjs   (run by every `npm run render*`)
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PROJECT = join(HERE, '..');
const CLIPS = join(PROJECT, '..', 'clips');
const OUT = join(PROJECT, 'public', 'clips');
const FFPROBE =
  process.env.FFPROBE ||
  'C:/Users/qwent/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-7.1-full_build/bin/ffprobe.exe';

mkdirSync(OUT, { recursive: true });

const readJson = file => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

const duration = file => {
  try {
    const out = execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
    return Number(String(out).trim()) || null;
  } catch {
    return null;
  }
};

const files = {};
for (const dir of [join(CLIPS, 'raw'), CLIPS]) {
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.mp4')) continue;
    const src = join(dir, name);
    const dst = join(OUT, name);
    const s = statSync(src);
    if (!existsSync(dst) || statSync(dst).size !== s.size || statSync(dst).mtimeMs < s.mtimeMs) copyFileSync(src, dst);
    const base = name.replace(/\.mp4$/, '');
    const marks = readJson(join(dir, `${base}.marks.json`)) || [];
    files[base] = { file: `clips/${name}`, duration: duration(src), marks };
  }
}

const manifest = readJson(join(CLIPS, 'manifest.json'));

// Audio: the voice-over lines (audio/voiceover/voiceover.json) and, when it exists, audio/music.mp3.
const AUDIO = join(PROJECT, '..', 'audio');
const AOUT = join(PROJECT, 'public', 'audio');
const copy = (src, dst) => {
  mkdirSync(dirname(dst), { recursive: true });
  if (!existsSync(dst) || statSync(dst).size !== statSync(src).size || statSync(dst).mtimeMs < statSync(src).mtimeMs) copyFileSync(src, dst);
};
const vo = readJson(join(AUDIO, 'voiceover', 'voiceover.json'));
const voiceover = [];
for (const line of vo?.lines ?? []) {
  const src = join(AUDIO, 'voiceover', line.file);
  if (!existsSync(src)) continue;
  copy(src, join(AOUT, 'voiceover', line.file));
  voiceover.push({ id: line.id, file: `audio/voiceover/${line.file}`, start: line.start, duration: duration(src) ?? line.duration, text: line.text });
}
let music = null;
const musicSrc = join(AUDIO, 'music.mp3');
if (existsSync(musicSrc)) {
  copy(musicSrc, join(AOUT, 'music.mp3'));
  music = { file: 'audio/music.mp3', duration: duration(musicSrc) };
}

writeFileSync(join(PROJECT, 'src', 'clips.json'), JSON.stringify({ files, manifest, voiceover, music }, null, 1));
console.log(`clips: ${Object.keys(files).join(', ') || '(none yet: placeholders)'}`);
console.log(`voice-over: ${voiceover.length} lines; music: ${music ? 'yes' : 'no (render without it)'}`);
