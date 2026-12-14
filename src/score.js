import { drawStrokes } from './draw.js';

const S = 128, PAD = 8, LINE = 2, K = 8; // K: higher = more forgiving

function rasterize(strokes) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  drawStrokes(ctx, strokes, S, PAD, LINE);
  const px = ctx.getImageData(0, 0, S, S).data;
  const mask = new Uint8Array(S * S);
  for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4 + 3] > 64 ? 1 : 0;
  return mask;
}

// two-pass chamfer distance transform (1, sqrt2 weights)
function distanceTransform(mask) {
  const d = new Float32Array(S * S);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : 1e9;
  const a = 1, b = Math.SQRT2;
  const at = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? 1e9 : d[y * S + x]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    d[i] = Math.min(d[i], at(x - 1, y) + a, at(x - 1, y - 1) + b, at(x, y - 1) + a, at(x + 1, y - 1) + b);
  }
  for (let y = S - 1; y >= 0; y--) for (let x = S - 1; x >= 0; x--) {
    const i = y * S + x;
    d[i] = Math.min(d[i], at(x + 1, y) + a, at(x + 1, y + 1) + b, at(x, y + 1) + a, at(x - 1, y + 1) + b);
  }
  return d;
}

function meanDist(mask, dt) {
  let sum = 0, n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { sum += dt[i]; n++; }
  return n ? sum / n : Infinity;
}

export function scoreDrawing(refStrokes, userStrokes) {
  if (!userStrokes.length) return 0;
  const A = rasterize(refStrokes), B = rasterize(userStrokes);
  const d = (meanDist(A, distanceTransform(B)) + meanDist(B, distanceTransform(A))) / 2;
  if (!isFinite(d)) return 0;
  return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-d / K))));
}