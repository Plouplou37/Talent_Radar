// Contact sheet of a raw clip: one still per mark (at t + offset), with the recorded boxes drawn.
// Usage: node check-marks.mjs <raw clip name | final clip name, e.g. 04-reveal> <out.png> [offset=0.4]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FFMPEG, ROOT } from './cdp.mjs';

const [name, out, offset = '0.4'] = process.argv.slice(2);
const final = /^[0-9][0-9]-/.test(name);
const video = final ? join(ROOT, 'clips', `${name}.mp4`) : join(ROOT, 'clips', 'raw', `${name}.mp4`);
const marks = final
  ? JSON.parse(readFileSync(join(ROOT, 'clips', 'manifest.json'), 'utf8')).clips.find(c => c.file === `${name}.mp4`).moments
  : JSON.parse(readFileSync(join(ROOT, 'clips', 'raw', `${name}.marks.json`), 'utf8'));
const tmp = mkdtempSync(join(tmpdir(), 'marks-'));
const colors = ['red', 'cyan', 'yellow', 'magenta', 'lime', 'orange', 'white', 'blue'];
const files = [];
marks.forEach((m, i) => {
  const boxes = Object.entries(m.boxes || {});
  const draw = boxes.map(([k, b], j) => `drawbox=x=${b.x}:y=${b.y}:w=${b.w}:h=${b.h}:color=${colors[j % colors.length]}:t=4,` +
    `drawtext=fontfile='C\\:/Windows/Fonts/seguisb.ttf':text='${k}':x=${Math.max(0, b.x)}:y=${Math.max(0, b.y) + 4}:fontsize=22:fontcolor=${colors[j % colors.length]}:box=1:boxcolor=black@0.6`);
  const label = `drawtext=fontfile='C\\:/Windows/Fonts/segoeuib.ttf':text='${m.t.toFixed(2)}s ${m.label.replace(/[:']/g, ' ')}':x=20:y=1030:fontsize=36:fontcolor=white:box=1:boxcolor=black@0.8`;
  const f = join(tmp, `m${String(i).padStart(2, '0')}.png`);
  execFileSync(FFMPEG, ['-v', 'error', '-y', '-ss', String(Math.max(0, m.t + Number(offset))), '-i', video,
    '-frames:v', '1', '-vf', [...draw, label, 'scale=960:-1'].join(','), f]);
  files.push(f);
});
const cols = 2, rows = Math.ceil(files.length / cols);
execFileSync(FFMPEG, ['-v', 'error', '-y', '-framerate', '1', '-i', join(tmp, 'm%02d.png'), '-vf', `tile=${cols}x${rows}`, '-frames:v', '1', out]);
rmSync(tmp, { recursive: true, force: true });
console.log(out, files.length, 'marks');
