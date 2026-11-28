// Renders stills of both compositions at chosen times, from one bundle (to review the edit).
// Usage: node scripts/stills.mjs <outDir> <seconds,...> [16x9|9x16|both]
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.argv[2] || join(HERE, '..', 'out', 'stills'));
const times = (process.argv[3] || '1,3,5,7,10,15,20,25,28,34,40,44,50,56,59').split(',').map(Number);
const which = process.argv[4] || 'both';
mkdirSync(outDir, { recursive: true });

const serveUrl = await bundle({ entryPoint: join(HERE, '..', 'src', 'index.ts') });
const ids = which === 'both' ? ['Launch16x9', 'Launch9x16'] : [`Launch${which}`];
for (const id of ids) {
  const composition = await selectComposition({ serveUrl, id });
  for (const t of times) {
    const frame = Math.min(composition.durationInFrames - 1, Math.round(t * 30));
    const output = join(outDir, `${id}-${String(t).replace('.', '_')}s.png`);
    await renderStill({ composition, serveUrl, output, frame, imageFormat: 'png', scale: id === 'Launch9x16' ? 0.5 : 0.5 });
    console.log(output);
  }
}
