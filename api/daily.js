import { redis, TTL, validDate, dayNumber, hash } from './_lib.js';
import { CATEGORIES } from './_categories.js';

const BASE = 'https://storage.googleapis.com/quickdraw_dataset/full/simplified/';
const RANGE = 'bytes=0-399999'; // ~150-300 doodles

export default async function handler(req, res) {
  const date = String(req.query.date || '');
  if (!validDate(date)) return res.status(400).json({ error: 'bad date' });

  const key = `doodle:${date}`;
  if (redis) {
    try { const cached = await redis.get(key); if (cached) return send(res, cached); } catch {}
  }

  try {
    const word = CATEGORIES[dayNumber(date) % CATEGORIES.length];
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

    const doodle = { date, word, drawing: pool[hash(date) % pool.length] };
    if (redis) { try { await redis.set(key, doodle, { ex: TTL }); } catch {} }
    send(res, doodle);
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
}

function send(res, d) {
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=86400');
  res.status(200).json(d);
}