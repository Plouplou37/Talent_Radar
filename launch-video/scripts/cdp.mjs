// A small CDP-over-WebSocket driver for recording Talent Radar in real time (Node 22).
// Launches headless Chrome (1920x1080), records a screencast to frames/<shot>/ and
// gives helpers to navigate, click by text, type visibly and scroll smoothly.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const APP = process.env.APP_URL || 'http://localhost:5373';
const PORT = Number(process.env.CDP_PORT || 9350);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const FFMPEG = 'C:/Users/qwent/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-7.1-full_build/bin/ffmpeg.exe';
export const FFPROBE = FFMPEG.replace('ffmpeg.exe', 'ffprobe.exe');
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// The real GPU (ANGLE/D3D11) gives ~30 fps; CHROME_GPU="--use-angle=swiftshader --enable-unsafe-swiftshader" falls back to software (~7 fps).
export async function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'tr-video-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--hide-scrollbars', `--remote-debugging-port=${PORT}`,
    ...(process.env.CHROME_GPU ? process.env.CHROME_GPU.split(' ') : ['--use-angle=d3d11', '--enable-gpu']), '--ignore-gpu-blocklist',
    '--window-size=1920,1080', '--force-device-scale-factor=1', '--no-first-run',
    '--no-default-browser-check', '--disable-features=Translate', '--lang=en-US',
    `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 75 && !target; i++) {
    await sleep(200);
    try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page'); } catch {}
  }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(`${m.error.message}`)) : resolve(m.result);
    } else if (m.method && listeners.has(m.method)) {
      for (const fn of listeners.get(m.method)) fn(m.params);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const on = (method, fn) => {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(fn);
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });

  const page = {
    send, on,
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async goto(path, settle = 1500) {
      await send('Page.navigate', { url: path.startsWith('http') ? path : APP + path });
      await sleep(settle);
    },
    /** Waits until a JS expression is truthy. */
    async waitFor(expression, timeout = 20000, label = expression) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        try { if (await page.eval(`!!(${expression})`)) return true; } catch {}
        await sleep(100);
      }
      throw new Error(`Timeout waiting for ${label}`);
    },
    waitText(text, timeout) {
      return page.waitFor(`document.body && document.body.innerText.includes(${JSON.stringify(text)})`, timeout, `text "${text}"`);
    },
    /** The centre of the smallest visible element whose text matches (button, link, ...). */
    async findText(text, selector = 'button, a, [role=tab], [role=button], label, h1, h2, h3, p, span, div') {
      return page.eval(`(() => {
        const want = ${JSON.stringify(text)};
        const els = [...document.querySelectorAll(${JSON.stringify(selector)})].filter(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (el.innerText || '').trim().includes(want);
        });
        els.sort((a, b) => (a.innerText.length - b.innerText.length));
        const el = els[0];
        if (!el) return null;
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
    },
    /** Viewport boxes of named elements: {name: JS expression returning an element}. Missing ones are left out. */
    async boxes(map) {
      const entries = Object.entries(map).map(([k, expr]) => `[${JSON.stringify(k)}, (() => { try { return (${expr}); } catch { return null; } })()]`).join(',');
      return page.eval(`(() => { const out = {}; for (const [k, el] of [${entries}]) { if (!el) continue; const r = el.getBoundingClientRect();
        if (r.width && r.height) out[k] = { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; } return out; })()`);
    },
    async rect(selector) {
      return page.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null;
        const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, top: r.top + scrollY }; })()`);
    },
    async mouseMove(x, y, steps = 12) {
      const from = page._mouse || { x: 960, y: 600 };
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e });
        await sleep(16);
      }
      page._mouse = { x, y };
    },
    async clickAt(x, y) {
      await page.mouseMove(x, y);
      await sleep(120);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await sleep(70);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    },
    async clickText(text, selector = 'button, a, [role=tab]', timeout = 15000) {
      const t0 = Date.now();
      let p = null;
      while (!p && Date.now() - t0 < timeout) { p = await page.findText(text, selector); if (!p) await sleep(150); }
      if (!p) throw new Error(`No element with text "${text}"`);
      await sleep(250);
      p = (await page.findText(text, selector)) || p;
      await page.clickAt(p.x, p.y);
    },
    async clickSelector(selector) {
      await page.waitFor(`document.querySelector(${JSON.stringify(selector)})`, 15000, selector);
      const r = await page.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.scrollIntoView({block:'nearest'});
        const r = el.getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 60), y: r.top + r.height / 2 }; })()`);
      await page.clickAt(r.x, r.y);
    },
    async type(text, perChar = 35) {
      for (const ch of text) {
        await send('Input.insertText', { text: ch });
        await sleep(perChar + Math.random() * 25);
      }
    },
    async key(key, code = key, keyCode = 13) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, text: key === 'Enter' ? '\r' : undefined });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode });
    },
    /** A slow, eased scroll to `top` over `ms`, frame by frame (smoother than behavior:'smooth'). */
    async scrollTo(top, ms = 1500) {
      await page.eval(`new Promise(done => { const from = scrollY, to = ${top}, d = ${ms}, t0 = performance.now();
        const step = now => { const t = Math.min(1, (now - t0) / d), e = t < .5 ? 4*t*t*t : 1 - (-2*t + 2) ** 3 / 2;
          scrollTo(0, from + (to - from) * e); t < 1 ? requestAnimationFrame(step) : done(); };
        requestAnimationFrame(step); })`);
    },
    async shot(file) {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(file, Buffer.from(data, 'base64'));
    },
    async close() {
      try { ws.close(); } catch {}
      chrome.kill();
      await sleep(800);
      try { rmSync(profile, { recursive: true, force: true }); } catch {}
    },
  };
  return page;
}

/** Records the screencast into frames/<name>/ (frame-NNNNN.jpg + timestamps.json). */
export async function record(page, name) {
  const dir = join(ROOT, 'frames', name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const frames = [];
  let active = true;
  page.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    page.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (!active) return;
    const file = `frame-${String(frames.length).padStart(5, '0')}.jpg`;
    frames.push({ file, t: metadata.timestamp });
    writeFileSync(join(dir, file), Buffer.from(data, 'base64'));
  });
  await page.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  const t0 = Date.now() / 1000;
  const marks = [];
  return {
    /** A key moment, with optional on-screen boxes of the key elements ({name: {x, y, w, h}}). */
    mark(label, boxes) { const t = Date.now() / 1000 - t0; marks.push({ label, t, ...(boxes ? { boxes } : {}) }); console.log(`  [${t.toFixed(2)}s] ${label}${boxes ? ' ' + JSON.stringify(boxes) : ''}`); },
    async stop() {
      await sleep(400);
      active = false;
      await page.send('Page.stopScreencast');
      const first = frames[0]?.t ?? t0;
      writeFileSync(join(dir, 'timestamps.json'), JSON.stringify({ end: Date.now() / 1000, frames, marks: marks.map(m => ({ ...m, t: m.t - (first - t0) })) }, null, 1));
      console.log(`  ${frames.length} frames in ${dir}`);
      return dir;
    },
  };
}

export async function resetDemo() {
  const r = await fetch(`${APP}/api/demo/reset`, { method: 'POST' });
  if (!r.ok) throw new Error(`reset failed: ${r.status}`);
  await sleep(500);
}
