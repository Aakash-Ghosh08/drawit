import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { drawStrokes } from './draw.js';

const SIZE = 400;
const ERASE_R = 12;

// distance from point (px,py) to segment (ax,ay)-(bx,by)
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function touches(stroke, x, y) {
  const [xs, ys] = stroke;
  if (xs.length === 1) return Math.hypot(x - xs[0], y - ys[0]) <= ERASE_R;
  for (let i = 1; i < xs.length; i++) {
    if (segDist(x, y, xs[i - 1], ys[i - 1], xs[i], ys[i]) <= ERASE_R) return true;
  }
  return false;
}

export default forwardRef(function DrawCanvas({ tool = 'draw' }, ref) {
  const cv = useRef(null);
  const strokes = useRef([]);
  const hist = useRef([]);       // snapshots of `strokes` for undo
  const cur = useRef(null);
  const erasing = useRef(false);
  const erasedThisDrag = useRef(false);
  const ctx = () => cv.current.getContext('2d');

  const snap = () => hist.current.push([...strokes.current]);

  const redraw = () => {
    const x = ctx();
    x.fillStyle = '#fff';
    x.fillRect(0, 0, SIZE, SIZE);
    x.lineWidth = 4;
    x.lineCap = x.lineJoin = 'round';
    x.strokeStyle = '#111';
    for (const [xs, ys] of strokes.current) {
      x.beginPath();
      x.moveTo(xs[0], ys[0]);
      if (xs.length === 1) x.lineTo(xs[0] + 0.01, ys[0]);
      for (let i = 1; i < xs.length; i++) x.lineTo(xs[i], ys[i]);
      x.stroke();
    }
  };

  useEffect(() => {
    const c = cv.current, dpr = window.devicePixelRatio || 1;
    c.width = c.height = SIZE * dpr;
    ctx().scale(dpr, dpr);
    redraw();
  }, []);

  const pt = e => {
    const r = cv.current.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) * SIZE) / r.width), Math.round(((e.clientY - r.top) * SIZE) / r.height)];
  };

  const eraseAt = (x, y) => {
    const kept = strokes.current.filter(s => !touches(s, x, y));
    if (kept.length === strokes.current.length) return;
    if (!erasedThisDrag.current) { snap(); erasedThisDrag.current = true; } // one undo step per drag
    strokes.current = kept;
    redraw();
  };

  const down = e => {
    e.preventDefault();
    cv.current.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    if (tool === 'eraser') {
      erasing.current = true;
      erasedThisDrag.current = false;
      eraseAt(x, y);
      return;
    }
    snap();
    cur.current = [[x], [y]];
    strokes.current.push(cur.current);
    redraw();
  };

  const move = e => {
    if (erasing.current) { const [x, y] = pt(e); eraseAt(x, y); return; }
    const s = cur.current;
    if (!s) return;
    const [x, y] = pt(e);
    const n = s[0].length;
    if (Math.hypot(x - s[0][n - 1], y - s[1][n - 1]) < 2) return;
    const c = ctx();
    c.beginPath();
    c.moveTo(s[0][n - 1], s[1][n - 1]);
    c.lineTo(x, y);
    c.stroke();
    s[0].push(x);
    s[1].push(y);
  };

  const up = () => { cur.current = null; erasing.current = false; };

  useImperativeHandle(ref, () => ({
    undo() {
      if (!hist.current.length) return;
      strokes.current = hist.current.pop();
      redraw();
    },
    clear() {
      if (!strokes.current.length) return;
      snap();
      strokes.current = [];
      redraw();
    },
    getStrokes: () => strokes.current,
    thumb() {
      const c = document.createElement('canvas');
      c.width = c.height = 200;
      const x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, 200, 200);
      drawStrokes(x, strokes.current, 200, 15, 3);
      return c.toDataURL('image/png');
    },
  }));

  return (
    <canvas
      ref={cv}
      className="board draw"
      style={{ cursor: tool === 'eraser' ? 'cell' : 'crosshair' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    />
  );
});