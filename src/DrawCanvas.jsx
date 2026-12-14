import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { drawStrokes } from './draw.js';

const SIZE = 400;

export default forwardRef(function DrawCanvas(_, ref) {
  const cv = useRef(null);
  const strokes = useRef([]);
  const cur = useRef(null);
  const ctx = () => cv.current.getContext('2d');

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

  const down = e => {
    e.preventDefault();
    cv.current.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    cur.current = [[x], [y]];
    strokes.current.push(cur.current);
    redraw();
  };

  const move = e => {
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

  const up = () => { cur.current = null; };

  useImperativeHandle(ref, () => ({
    undo() { strokes.current.pop(); redraw(); },
    clear() { strokes.current = []; redraw(); },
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
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    />
  );
});