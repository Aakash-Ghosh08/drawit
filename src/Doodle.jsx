import { useEffect, useRef } from 'react';
import { drawStrokes } from './draw.js';

const SIZE = 400;

export default function Doodle({ strokes }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current, dpr = window.devicePixelRatio || 1;
    c.width = c.height = SIZE * dpr;
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SIZE, SIZE);
    drawStrokes(ctx, strokes, SIZE, 30, 4);
  }, [strokes]);
  return <canvas ref={ref} className="board" />;
}