// frames/<name>/ (screencast JPEGs + timestamps) -> clips/raw/<name>.mp4 (+ <name>.marks.json) at a constant 30 fps.
// Usage: node frames2clip.mjs <name> [<name> ...]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FFMPEG, ROOT } from './cdp.mjs';


for (const name of process.argv.slice(2)) {
  const dir = join(ROOT, 'frames', name);
  const { frames, marks, end } = JSON.parse(readFileSync(join(dir, 'timestamps.json'), 'utf8'));
  frames.sort((a, b) => a.t - b.t);
  const lines = ['ffconcat version 1.0'];
  frames.forEach((f, i) => {
    const next = frames[i + 1]?.t ?? Math.max(f.t + 0.1, end ?? f.t + 0.5);
    lines.push(`file '${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
  });
  lines.push(`file '${frames.at(-1).file}'`);
  writeFileSync(join(dir, 'list.ffconcat'), lines.join('\n'));
  mkdirSync(join(ROOT, 'clips', 'raw'), { recursive: true });
  const out = join(ROOT, 'clips', 'raw', `${name}.mp4`);
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.ffconcat'),
    '-vf', 'scale=1920:1080:flags=lanczos,fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', out], { stdio: 'inherit' });
  writeFileSync(join(ROOT, 'clips', 'raw', `${name}.marks.json`), JSON.stringify(marks, null, 1));
  console.log('clip', out, `${((end ?? frames.at(-1).t) - frames[0].t).toFixed(1)}s`);
}
