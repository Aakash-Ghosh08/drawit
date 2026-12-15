import { redis, TTL, validDate, dayNumber, hash } from './_lib.js';
import { CATEGORIES } from './_categories.js';

const BASE = 'https://storage.googleapis.com/quickdraw_dataset/full/simplified/';
const RANGE = 'bytes=0-399999'; // ~150-300 doodles

export default async function handler(req, res) {
  const mode = req.query.mode === 'hard' ? 'hard' : 'easy';
  const random = req.query.random === '1';
  const date = String(req.query.date || '');
  if (!random && !validDate(date)) return res.status(400).json({ error: 'bad date' });

  const key = `doodle:${date}:${mode}`;
  if (!random && redis) {
    try { const cached = await redis.get(key); if (cached) return send(res, cached, false); } catch {}
  }

  try {
    // hard is offset by half the list so easy/hard never share a category on the same day
    const n = CATEGORIES.length;
    const word = random
      ? CATEGORIES[Math.floor(Math.random() * n)]
      : CATEGORIES[(dayNumber(date) + (mode === 'hard' ? Math.floor(n / 2) : 0)) % n];

    const r = await fetch(BASE + encodeURIComponent(word) + '.ndjson', { headers: { Range: RANGE } });
    if (!r.ok) throw new Error(`dataset ${r.status}`);
    const lines = (await r.text()).split('\n');
    lines.pop(); // partial last line

    const pool = [];
    for (const l of lines) {
      try {
        const o = JSON.parse(l);
        if (o.recognized && o.drawing.length >= 2 && o.drawing.length <= 12) pool.push(o.drawing);
      } catch {}
    }
    if (!pool.length) throw new Error('empty pool');

    const drawing = random
      ? pool[Math.floor(Math.random() * pool.length)]
      : pool[hash(date + mode) % pool.length];
    const doodle = { date, mode, word, drawing };

    if (!random && redis) { try { await redis.set(key, doodle, { ex: TTL }); } catch {} }
    send(res, doodle, random);
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
}

function send(res, d, noStore) {
  res.setHeader(
    'Cache-Control',
    noStore ? 'no-store' : 'public, s-maxage=86400, stale-while-revalidate=86400'
  );
  res.status(200).json(d);
}