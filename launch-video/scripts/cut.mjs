// Cuts the raw recordings (clips/raw/*.mp4 + *.marks.json) into the named clips 01..09 of the edit,
// with 0.5 s handles, and writes clips/manifest.json (durations, key moments, on-screen boxes).
// Usage: node cut.mjs            (all)   |   node cut.mjs 04-reveal   (one; the manifest is rewritten in full)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FFMPEG, FFPROBE, ROOT } from './cdp.mjs';

const RAW = join(ROOT, 'clips', 'raw');
const H = 0.5; // handles
const marksOf = shot => JSON.parse(readFileSync(join(RAW, `${shot}.marks.json`), 'utf8'));
const durationOf = file => Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
/** The time of the first mark whose label starts with `label`. */
const at = (shot, label) => {
  const m = marksOf(shot).find(x => x.label.startsWith(label));
  if (!m) throw new Error(`${shot}: no mark "${label}"`);
  return m.t;
};

// Each clip: one or more segments [shot, from, to] (seconds in the raw clip), and what it shows.
const CLIPS = () => [
  { name: '01-home', about: 'Home page as a free recruiter: the three.js talent radar sweeping behind the featured (anonymous) card for ~7 s, then a slow scroll to the stat tiles, "How it works" and the "Rising fast" cards.',
    segments: [['shot1-home', 0, at('shot1-home', 'end') + 0.3]] },
  { name: '02-upload', about: 'Club view, /matches/new: the opponent "US Clairval" is typed, no video, click on "Analyse sample footage".',
    segments: [['shot2-upload', at('shot2-upload', 'type opponent') - H, at('shot2-upload', 'analysis page') + H]] },
  { name: '03-analysis', about: 'The match page while the (simulated) engine runs: the 7 stages tick one by one next to the scanning frame. Speed it up in the edit if needed.',
    segments: [['shot2-upload', at('shot2-upload', 'analysis page') - H, at('shot2-upload', 'analysis complete') + H]] },
  { name: '04-reveal', about: 'Analysis complete: score 4-1, summary tiles, then the Cards tab. Rayan Morel\'s card (first card, top left) counts up 74 -> 77 with a "+3" delta, attribute chips (SPD +2, FIN +2, TEC +4...) and "Match rating 8.4" under it; a toast "Analysis complete: 15 cards updated".',
    segments: [['shot2-upload', at('shot2-upload', 'analysis complete') - H, at('shot2-upload', 'toast') + 4]] },
  { name: '05-profile-history', about: 'Rayan Morel\'s profile as his club: the card (77, +3, POT 88), "Rank in football #1", the rating history with the new point 77 on 28 Nov.',
    segments: [['shot3-profile', 0, at('shot3-profile', 'scroll to heat map') + H]] },
  { name: '06-heatmap', about: 'Slow scroll from the rating history down to the heat map: where Rayan plays (85% in the final third), the match chips, the season tiles.',
    segments: [['shot3-profile', at('shot3-profile', 'scroll to heat map') - H, at('shot3-profile', 'heat map in view') + 4]] },
  { name: '07-ai-scout', about: 'Discover as a free recruiter: "A young striker with a big potential" typed into the AI scout, the three loading steps (real OpenAI call), then the ranked picks: #1 "Prospect FB-4240" (Rayan, anonymous) with the AI\'s reason; a slow scroll onto the picks.',
    segments: [['shot4-scout', at('shot4-scout', 'type brief') - H, at('shot4-scout', 'scrolled onto the picks') + 3.5]] },
  { name: '08-unlock', about: 'Click on the #1 card: the locked profile "Prospect FB-4240"; "Request contact" (Scout Pro) opens the upgrade dialog; "Continue to payment"; the demo checkout (stands for Mollie, EUR 99); Pay; "Scout Pro is active"; back to the player: the name "Rayan Morel" is now shown.',
    segments: [['shot5-unlock', at('shot5-unlock', 'open #1 profile') - H, at('shot5-unlock', 'name revealed') + 2]] },
  { name: '09-contact-accept', about: 'Part 1 (recruiter): "Request contact" -> the message dialog -> "Send request" -> toast "Contact request sent", badge "Contact request: Pending". Hard cut. Part 2 (player, /contacts): the request from Jordan Hale, click "Accept" -> "Request accepted: your club\'s contact is shared".',
    segments: [
      ['shot5-unlock', at('shot5-unlock', 'click Request contact (Pro)') - H, at('shot5-unlock', 'request sent') + 2],
      ['shot6-accept', Math.max(0, at('shot6-accept', 'click Accept') - 1.5), at('shot6-accept', 'accepted') + 3],
    ] },
];

const onScreen = boxes => Object.fromEntries(Object.entries(boxes || {}).filter(([, b]) => b.y < 1080 && b.y + b.h > 0 && b.x < 1920 && b.x + b.w > 0));

const only = process.argv[2];
const manifest = {
  generated: new Date().toISOString(),
  format: '1920x1080, 30 fps, H.264 yuv420p, no audio',
  timing: 'Moment times are when the DOM changed (polled during the recording). CSS fade-ins make some changes VISIBLE 0.1-0.5 s later (cards, AI result, dialogs); navigation and clicks are within ~0.05 s. keyMoments marked VISUAL were checked frame by frame.',
  coordinates: 'Boxes are {x, y, w, h} in pixels of the 1920x1080 frame at that moment (page viewport); a box may extend past the frame edge. Boxes measured mid-animation (cards fading/scaling in) can be a few pixels off.',
  handles: `${H} s before the first action and after the last one`,
  source: 'Recorded in real time from the app (headless Chrome, CDP screencast); scripts in launch-video/scripts (shots.mjs, frames2clip.mjs, cut.mjs).',
  clips: [],
};
for (const clip of CLIPS()) {
  const file = join(ROOT, 'clips', `${clip.name}.mp4`);
  if (!only || only === clip.name || !existsSync(file)) {
    const inputs = [...new Set(clip.segments.map(s => s[0]))];
    const args = ['-y', '-v', 'error'];
    for (const i of inputs) args.push('-i', join(RAW, `${i}.mp4`));
    const parts = clip.segments.map(([shot, a, b], k) => `[${inputs.indexOf(shot)}:v]trim=start=${a.toFixed(3)}:end=${b.toFixed(3)},setpts=PTS-STARTPTS[s${k}]`);
    const concat = `${clip.segments.map((_, k) => `[s${k}]`).join('')}concat=n=${clip.segments.length}:v=1:a=0,fps=30,format=yuv420p[v]`;
    args.push('-filter_complex', [...parts, concat].join(';'), '-map', '[v]', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-g', '30', '-movflags', '+faststart', file);
    execFileSync(FFMPEG, args, { stdio: 'inherit' });
  }
  // Key moments, rebased onto the clip's own time.
  const moments = [];
  let offset = 0;
  clip.segments.forEach(([shot, a, b], k) => {
    if (k > 0) moments.push({ t: +offset.toFixed(2), label: `hard cut to ${shot}` });
    for (const m of marksOf(shot)) {
      if (m.t < a - 0.01 || m.t > b + 0.01 || m.label === 'end') continue;
      const boxes = onScreen(m.boxes);
      moments.push({ t: +(offset + m.t - a).toFixed(2), label: m.label, ...(Object.keys(boxes).length ? { boxes } : {}) });
    }
    offset += b - a;
  });
  const tOf = label => moments.find(m => m.label.startsWith(label))?.t;
  const key = {
    '01-home': () => [`radar sweeps behind the featured card 0-${tOf('scroll start')} s`, `scroll to the stat tiles ${tOf('scroll start')}-${tOf('scroll end')} s`],
    '02-upload': () => [`typing "US Clairval" from ${tOf('type opponent')} s`, `click "Analyse sample footage" at ${tOf('click Analyse')} s`],
    '03-analysis': () => moments.filter(m => m.label.startsWith('stage')).map(m => `${m.label} at ${m.t} s`),
    '04-reveal': () => ['VISUAL (checked frame by frame): the cards become visible at 1.00 s, Rayan’s card reads 74 from 1.00 to 1.20 s and 77 from 1.23 s (box: rayanCard at the 77 moment). The count-up is very fast: slow it down (e.g. 1.0-1.3 s at 0.25x) or fake the 74-75-76-77 roll in Remotion over the box.', `toast "Analysis complete: 15 cards updated" at ${tOf('toast')} s`],
    '05-profile-history': () => ['card 77 (+3) and the rating history with the new point 77 (box: newPoint77) visible from 0 s'],
    '06-heatmap': () => [`scroll ${tOf('scroll to heat map')}-${tOf('heat map in view')} s`, `heat map fully in view at ${tOf('heat map in view')} s`],
    '07-ai-scout': () => [`typing the brief from ${tOf('type brief')} s`, `submitted at ${tOf('submit')} s, loading steps until ${tOf('AI result appears')} s`, `AI result appears at ${tOf('AI result appears')} s: #1 Prospect FB-4240 + its reason (boxes: pick1Card, pick1Reason)`],
    '08-unlock': () => [`locked profile at ${tOf('locked profile')} s`, `upgrade dialog at ${tOf('upgrade dialog')} s`, `demo checkout at ${tOf('demo checkout')} s, Pay clicked at ${tOf('click Pay')} s`, `"Scout Pro is active" at ${tOf('Scout Pro is active')} s`, `name "Rayan Morel" revealed at ${tOf('name revealed')} s (box: title)`],
    '09-contact-accept': () => [`message dialog at ${tOf('contact dialog')} s`, `"Contact request sent" at ${tOf('request sent')} s`, `hard cut to the player's inbox at ${tOf('hard cut')} s`, `Accept clicked at ${tOf('click Accept')} s, accepted at ${tOf('accepted')} s`],
  }[clip.name]?.() ?? [];
  manifest.clips.push({ file: `${clip.name}.mp4`, duration: +durationOf(file).toFixed(3), about: clip.about, keyMoments: key,
    source: clip.segments.map(([s, a, b]) => `raw/${s}.mp4 ${a.toFixed(2)}-${b.toFixed(2)} s`).join(' + '), moments });
  console.log(clip.name, manifest.clips.at(-1).duration, 's');
}
writeFileSync(join(ROOT, 'clips', 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('manifest written');
