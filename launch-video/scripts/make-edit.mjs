// Quick fallback edit with ffmpeg only (the real edit is done in Remotion):
// clips/01..09 -> talent-radar-launch-16x9.mp4 (1920x1080) and talent-radar-launch-9x16.mp4 (1080x1920), 60 s, no audio.
// Usage: node make-edit.mjs [16x9|9x16]   (both by default)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FFMPEG, ROOT } from './cdp.mjs';

const CLIPS = join(ROOT, 'clips');
const TMP = join(ROOT, 'frames', 'edit-tmp');
const BRAND = join(ROOT, '..', 'frontend', 'public', 'brand');
const FONT = "C\\:/Windows/Fonts/seguisb.ttf";
const BOLD = "C\\:/Windows/Fonts/segoeuib.ttf";
const BG = '0x0B0E13';
const VOLT = '0xC8F542';
const X = 0.3; // crossfade
const ff = p => p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');

// A piece: [clip, from, to, speed, [z0, z1], [fx, fy] (16:9 push-in focus), [cx, cy, S] (9:16 square window)]
const SECTIONS = [
  { len: 3.5, kind: 'open' },
  { len: 3.5, kind: 'logo' },
  { len: 6, caption: 'Amateur sport, measured.', lines: ['Amateur sport,', 'measured.'],
    pieces: [['01-home', 1.0, 10.6, 1.5, [1.0, 1.08], [1200, 420], [1180, 420, 1000]]] },
  { len: 11, caption: 'Upload the match. The engine reads it.', lines: ['Upload the match.', 'The engine reads it.'],
    pieces: [
      ['02-upload', 0.3, 4.4, 1, [1.12, 1.18], [960, 600], [720, 560, 900]],
      ['03-analysis', 0.4, 15.9, 2.15, [1.2, 1.3], [700, 640], [700, 650, 860]],
    ] },
  { len: 7, caption: 'Every player gets a card that moves with every game.', lines: ['Every player gets a card', 'that moves with every game.'],
    pieces: [
      ['04-reveal', 0.85, 1.5, 0.3, [1.25, 1.35], [620, 740], [560, 740, 720]], // the 74 -> 77 switch (1.0-1.23 s) in slow motion
      ['04-reveal', 1.5, 6.3, 1, [1.35, 1.5], [620, 740], [560, 740, 720]],
    ] },
  { len: 6, caption: 'Where they play. How they grow.', lines: ['Where they play.', 'How they grow.'],
    pieces: [
      ['05-profile-history', 0.0, 3.0, 1, [1.1, 1.15], [960, 450], [800, 480, 1000]],
      ['06-heatmap', 0.5, 7.0, 2, [1.15, 1.2], [1000, 480], [1050, 450, 960]],
    ] },
  { len: 9, caption: 'Recruiters describe who they need. AI finds them.', lines: ['Recruiters describe', 'who they need.', 'AI finds them.'],
    pieces: [
      ['07-ai-scout', 0.3, 5.3, 1.4, [1.12, 1.15], [900, 450], [900, 450, 1080]],
      ['07-ai-scout', 5.3, 9.9, 3, [1.15, 1.15], [900, 450], [900, 450, 1080]],
      ['07-ai-scout', 9.9, 10.9, 1, [1.12, 1.12], [900, 700], [900, 700, 1080]],
      ['07-ai-scout', 13.3, 16.8, 1, [1.3, 1.45], [600, 430], [560, 430, 760]],
    ] },
  { len: 8, caption: 'Anonymous until they pay. The player always decides.', lines: ['Anonymous until they pay.', 'The player always decides.'],
    pieces: [
      ['08-unlock', 2.6, 6.6, 2, [1.1, 1.12], [960, 450], [960, 500, 1080]],
      ['08-unlock', 8.9, 11.5, 1.7, [1.35, 1.38], [960, 620], [960, 620, 620]],
      ['08-unlock', 15.7, 17.2, 1, [1.25, 1.3], [700, 330], [640, 400, 760]],
      ['09-contact-accept', 1.6, 5.4, 3, [1.15, 1.15], [960, 540], [960, 540, 900]],
      ['09-contact-accept', 8.0, 10.6, 1, [1.3, 1.35], [960, 420], [1300, 600, 960]],
    ] },
  { len: 6, kind: 'end' },
];

let textId = 0;
/** drawtext with a fade in/out between a and b (seconds of the section). */
const text = (str, { size, color = 'white', font = FONT, x = '(w-text_w)/2', y, a, b }) => {
  const file = join(TMP, `t${textId++}.txt`);
  writeFileSync(file, str);
  const alpha = `if(lt(t,${a}),0,if(lt(t,${a + 0.4}),(t-${a})/0.4,if(lt(t,${b - 0.4}),1,if(lt(t,${b}),(${b}-t)/0.4,0))))`;
  return `drawtext=fontfile='${font}':textfile='${ff(file)}':fontsize=${size}:fontcolor=${color}:x=${x}:y=${y}:shadowcolor=black@0.7:shadowx=0:shadowy=3:alpha='${alpha}'`;
};

function renderSection(s, i, fmt) {
  const vertical = fmt === '9x16';
  const W = vertical ? 1080 : 1920, H = vertical ? 1920 : 1080;
  const len = s.len + (i < SECTIONS.length - 1 ? X : 0);
  const out = join(TMP, `${fmt}-s${i}.mp4`);
  const args = ['-y', '-v', 'error'];
  const f = [];
  if (s.kind) {
    args.push('-f', 'lavfi', '-i', `color=c=${s.kind === 'open' ? 'black' : BG}:s=${W}x${H}:r=30:d=${len}`);
    if (s.kind === 'open') {
      const size = vertical ? 66 : 84;
      const lines1 = vertical ? ['Every Sunday,', 'millions play.'] : ['Every Sunday, millions play.'];
      const chain = [
        ...lines1.map((l, k) => text(l, { size, font: BOLD, y: `(h/2)-${(lines1.length * size * 1.25) / 2}+${k * size * 1.25}`, a: 0.3, b: 1.9 })),
        text('Nobody is watching.', { size, font: BOLD, color: VOLT, y: `(h-text_h)/2`, a: 2.0, b: 3.7 }),
      ];
      f.push(`[0:v]${chain.join(',')}[v]`);
    } else {
      const logoH = s.kind === 'logo' ? (vertical ? 360 : 300) : (vertical ? 300 : 240);
      args.push('-loop', '1', '-t', String(len), '-framerate', '30', '-i', join(BRAND, 'logo-light.png'));
      const grow = s.kind === 'logo' ? `(0.86+0.14*min(t/1.6,1))` : `(0.94+0.06*min(t/1.2,1))`;
      const logoY = s.kind === 'logo' ? `(H-h)/2-${vertical ? 120 : 70}` : `(H-h)/2-${vertical ? 220 : 150}`;
      f.push(`[1:v]format=rgba,scale=w='trunc(${Math.round(logoH * 407 / 380)}*${grow}/2)*2':h='trunc(${logoH}*${grow}/2)*2':eval=frame,fade=t=in:st=0:d=0.6:alpha=1[logo]`);
      const chain = [`overlay=x=(W-w)/2:y=${logoY}:eval=frame`];
      if (s.kind === 'logo') {
        chain.push(text('Every match builds your card.', { size: vertical ? 56 : 52, y: `h/2+${vertical ? 140 : 130}`, a: 0.8, b: len + 1 }));
      } else {
        chain.push(text('Get seen.', { size: vertical ? 110 : 104, font: BOLD, color: VOLT, y: `h/2+${vertical ? 20 : 10}`, a: 0.6, b: len + 1 }));
        chain.push(text('Built with OpenAI  ·  Payments by Mollie', { size: vertical ? 36 : 32, color: '0xA7B0BE', y: `h/2+${vertical ? 200 : 170}`, a: 1.2, b: len + 1 }));
      }
      f.push(`[0:v][logo]${chain.join(',')}[v]`);
    }
  } else {
    const inputs = [...new Set(s.pieces.map(p => p[0]))];
    for (const c of inputs) args.push('-i', join(CLIPS, `${c}.mp4`));
    if (vertical) args.push('-loop', '1', '-t', String(len), '-framerate', '30', '-i', join(BRAND, 'logo-light.png'));
    s.pieces.forEach(([clip, a, b, speed, [z0, z1], [fx, fy], [cx, cy, S]], k) => {
      const d = (b - a) / speed;
      let chain = `[${inputs.indexOf(clip)}:v]trim=start=${a}:end=${b},setpts=(PTS-STARTPTS)/${speed},fps=30`;
      if (vertical) {
        const x0 = Math.min(Math.max(cx - S / 2, 0), 1920 - S), y0 = Math.min(Math.max(cy - S / 2, 0), 1080 - S);
        chain += `,crop=${S}:${S}:${x0}:${y0},scale=1080:1080:flags=lanczos`;
      } else {
        const Z = `(${z0}+(${z1 - z0})*min(t/${d.toFixed(3)},1))`;
        chain += `,scale=w='trunc(1920*${Z}/2)*2':h='trunc(1080*${Z}/2)*2':eval=frame:flags=lanczos`;
        chain += `,crop=1920:1080:x='min(max(${fx}*iw/1920-960,0),iw-1920)':y='min(max(${fy}*ih/1080-540,0),ih-1080)'`;
      }
      f.push(`${chain},setsar=1[p${k}]`);
    });
    let chain = `${s.pieces.map((_, k) => `[p${k}]`).join('')}concat=n=${s.pieces.length}:v=1:a=0,tpad=stop_mode=clone:stop_duration=${len},trim=duration=${len},setpts=PTS-STARTPTS`;
    if (vertical) {
      chain += `,pad=1080:1920:0:440:color=${BG}`;
      const size = 62, lh = 80, top = 400 - s.lines.length * lh - 20;
      chain += ',' + s.lines.map((l, k) => text(l, { size, y: top + k * lh, a: 0.35, b: len - 0.15 })).join(',');
      chain += `[ui];[${inputs.length}:v]format=rgba,scale=-2:170,colorchannelmixer=aa=0.9[mk];[ui][mk]overlay=x=(W-w)/2:y=1620`;
    } else {
      chain += `,drawbox=x=0:y=ih-220:w=iw:h=220:color=black@0.5:t=fill`;
      chain += ',' + text(s.caption, { size: 58, y: 'h-150', a: 0.35, b: len - 0.15 });
    }
    f.push(`${chain}[v]`);
  }
  args.push('-filter_complex', f.join(';'), '-map', '[v]', '-t', String(len), '-r', '30', '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', '-pix_fmt', 'yuv420p', out);
  execFileSync(FFMPEG, args, { stdio: 'inherit' });
  return out;
}

const formats = process.argv[2] ? [process.argv[2]] : ['16x9', '9x16'];
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
for (const fmt of formats) {
  const parts = SECTIONS.map((s, i) => { console.log(fmt, 'section', i); return renderSection(s, i, fmt); });
  // Crossfade chain: offset k = the sum of the section lengths up to k.
  const args = ['-y', '-v', 'error'];
  for (const p of parts) args.push('-i', p);
  const f = [];
  let prev = '[0:v]', acc = 0;
  for (let k = 1; k < parts.length; k++) {
    acc += SECTIONS[k - 1].len;
    const out = k === parts.length - 1 ? '[v]' : `[x${k}]`;
    f.push(`${prev}[${k}:v]xfade=transition=fade:duration=${X}:offset=${acc.toFixed(3)}${out}`);
    prev = out;
  }
  const file = join(ROOT, `talent-radar-launch-${fmt}.mp4`);
  args.push('-filter_complex', f.join(';'), '-map', '[v]', '-r', '30', '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file);
  execFileSync(FFMPEG, args, { stdio: 'inherit' });
  console.log('written', file);
}
rmSync(TMP, { recursive: true, force: true });
