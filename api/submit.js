import { redis, TTL, validDate } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!redis) return res.status(503).json({ error: 'db not configured' });

  const { date, mode, score, pid } = req.body || {};
  if (
    !validDate(String(date)) ||
    !['easy', 'hard'].includes(mode) ||
    !Number.isInteger(score) || score < 0 || score > 100 ||
    typeof pid !== 'string' || !/^[\w-]{8,64}$/.test(pid)
  ) return res.status(400).json({ error: 'bad input' });

  // one submission per player per day (any mode); idempotent re-calls return stored result
  const subKey = `sub:${date}:${pid}`;
  let sub = { mode, score };
  const fresh = await redis.set(subKey, sub, { nx: true, ex: TTL });
  if (fresh) {
    const hk = `hist:${date}:${mode}`;
    await redis.hincrby(hk, String(score), 1);
    await redis.expire(hk, TTL);
  } else {
    sub = (await redis.get(subKey)) || sub;
  }

  const h = (await redis.hgetall(`hist:${date}:${sub.mode}`)) || {};
  const counts = Array(101).fill(0);
  for (const [k, v] of Object.entries(h)) counts[Number(k)] = Number(v);

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ mode: sub.mode, score: sub.score, counts });
}