/**
 * From a heat-map grid (rows across the width, columns along the length, each
 * cell 0..1) to the smooth density drawn on the field: interpolated between
 * the cell centres, blurred, and coloured through one ramp.
 */

// Transparent, then teal, then volt, then a warm white at the hottest.
const RAMP = [
  [0.0, [20, 184, 166, 0]],
  [0.08, [20, 184, 166, 0.08]],
  [0.25, [32, 196, 172, 0.34]],
  [0.48, [110, 222, 120, 0.62]],
  [0.7, [200, 245, 66, 0.86]],
  [0.88, [232, 251, 160, 0.94]],
  [1.0, [255, 249, 230, 1]],
];

/** The CSS gradient of the legend: the same ramp, left to right. */
export const RAMP_CSS = `linear-gradient(90deg, ${RAMP.map(
  ([at, [r, g, b, a]]) => `rgba(${r}, ${g}, ${b}, ${Math.max(a, 0.08)}) ${at * 100}%`
).join(', ')})`;

let lut = null;

/** 256 RGBA colours, from cold to hot. */
const colourTable = () => {
  if (lut) return lut;
  lut = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i += 1) {
    const v = i / 255;
    let k = 1;
    while (k < RAMP.length - 1 && RAMP[k][0] < v) k += 1;
    const [a0, c0] = RAMP[k - 1];
    const [a1, c1] = RAMP[k];
    const t = a1 === a0 ? 0 : Math.min(1, Math.max(0, (v - a0) / (a1 - a0)));
    for (let ch = 0; ch < 3; ch += 1) lut[i * 4 + ch] = c0[ch] + (c1[ch] - c0[ch]) * t;
    lut[i * 4 + 3] = 255 * (c0[3] + (c1[3] - c0[3]) * t);
  }
  return lut;
};

/** Whether a grid has anything to draw. */
export const hasHeat = grid =>
  Array.isArray(grid) && grid.some(row => Array.isArray(row) && row.some(cell => cell > 0));

const gaussianKernel = sigma => {
  const radius = Math.max(1, Math.ceil(sigma * 3));
  const kernel = new Float32Array(radius * 2 + 1);
  let sum = 0;
  for (let i = -radius; i <= radius; i += 1) {
    const w = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + radius] = w;
    sum += w;
  }
  return { kernel: kernel.map(w => w / sum), radius };
};

/** A separable Gaussian blur, the edges extended (the field does not fade at its lines). */
const blur = (values, width, height, sigma) => {
  const { kernel, radius } = gaussianKernel(sigma);
  const tmp = new Float32Array(values.length);
  const out = new Float32Array(values.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let acc = 0;
      for (let k = -radius; k <= radius; k += 1) {
        const xx = Math.min(width - 1, Math.max(0, x + k));
        acc += values[y * width + xx] * kernel[k + radius];
      }
      tmp[y * width + x] = acc;
    }
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let acc = 0;
      for (let k = -radius; k <= radius; k += 1) {
        const yy = Math.min(height - 1, Math.max(0, y + k));
        acc += tmp[yy * width + x] * kernel[k + radius];
      }
      out[y * width + x] = acc;
    }
  }
  return out;
};

/**
 * The density of a grid at `width` x `height` pixels, its hottest pixel at 1.
 * @returns {Float32Array|null} null when the grid is empty
 */
export const densityField = (grid, cols, rows, width, height) => {
  if (!hasHeat(grid)) return null;
  const at = (r, c) =>
    grid[Math.min(rows - 1, Math.max(0, r))]?.[Math.min(cols - 1, Math.max(0, c))] || 0;
  const values = new Float32Array(width * height);
  for (let py = 0; py < height; py += 1) {
    const gy = ((py + 0.5) / height) * rows - 0.5;
    const r0 = Math.floor(gy);
    const fy = gy - r0;
    for (let px = 0; px < width; px += 1) {
      const gx = ((px + 0.5) / width) * cols - 0.5;
      const c0 = Math.floor(gx);
      const fx = gx - c0;
      const top = at(r0, c0) * (1 - fx) + at(r0, c0 + 1) * fx;
      const bottom = at(r0 + 1, c0) * (1 - fx) + at(r0 + 1, c0 + 1) * fx;
      values[py * width + px] = top * (1 - fy) + bottom * fy;
    }
  }
  // About half a cell: blobs, not tiles.
  const smooth = blur(values, width, height, (0.55 * width) / cols);
  let hottest = 0;
  for (let i = 0; i < smooth.length; i += 1) hottest = Math.max(hottest, smooth[i]);
  if (hottest <= 0) return null;
  for (let i = 0; i < smooth.length; i += 1) smooth[i] /= hottest;
  return smooth;
};

/** The density painted through the ramp, ready for `putImageData`. */
export const paint = (density, width, height) => {
  const table = colourTable();
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < density.length; i += 1) {
    // The ramp starts transparent: the coldest edges fade into the grass.
    const v = density[i];
    const k = Math.min(255, Math.round(v * 255)) * 4;
    pixels[i * 4] = table[k];
    pixels[i * 4 + 1] = table[k + 1];
    pixels[i * 4 + 2] = table[k + 2];
    pixels[i * 4 + 3] = table[k + 3];
  }
  return pixels;
};

/**
 * How the time splits along the length (in thirds) and across the width
 * (left, centre, right), in percent.
 */
export const zoneShares = (grid, cols, rows) => {
  if (!hasHeat(grid)) return null;
  const length = [0, 0, 0];
  const width = [0, 0, 0];
  let total = 0;
  grid.forEach((row, r) =>
    row.forEach((cell, c) => {
      const x = Math.min(2, Math.floor(((c + 0.5) / cols) * 3));
      const y = Math.min(2, Math.floor(((r + 0.5) / rows) * 3));
      length[x] += cell;
      width[y] += cell;
      total += cell;
    })
  );
  const percent = parts => parts.map(part => Math.round((100 * part) / total));
  return { length: percent(length), width: percent(width) };
};
