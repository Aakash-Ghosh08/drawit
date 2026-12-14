// strokes: [[xs[], ys[]], ...] (Quick, Draw! format)
export function fit(strokes, size, pad) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [xs, ys] of strokes) for (let i = 0; i < xs.length; i++) {
    if (xs[i] < minX) minX = xs[i]; if (xs[i] > maxX) maxX = xs[i];
    if (ys[i] < minY) minY = ys[i]; if (ys[i] > maxY) maxY = ys[i];
  }
  const w = maxX - minX, h = maxY - minY;
  const scale = (size - 2 * pad) / Math.max(w, h, 1);
  return { scale, ox: (size - w * scale) / 2 - minX * scale, oy: (size - h * scale) / 2 - minY * scale };
}

export function drawStrokes(ctx, strokes, size, pad, lineWidth) {
  if (!strokes.length) return;
  const { scale, ox, oy } = fit(strokes, size, pad);
  ctx.lineWidth = lineWidth;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = '#111';
  for (const [xs, ys] of strokes) {
    ctx.beginPath();
    ctx.moveTo(xs[0] * scale + ox, ys[0] * scale + oy);
    if (xs.length === 1) ctx.lineTo(xs[0] * scale + ox + 0.01, ys[0] * scale + oy);
    for (let i = 1; i < xs.length; i++) ctx.lineTo(xs[i] * scale + ox, ys[i] * scale + oy);
    ctx.stroke();
  }
}