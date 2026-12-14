const STATS = 'drawit:v1', PID = 'drawit:pid', IP = 'drawit:inprogress';

const get = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const loadStats = () => get(STATS, { history: {} });
export const saveStats = s => set(STATS, s);

export const readInProgress = () => get(IP, null);
export const writeInProgress = v => set(IP, v);
export const clearInProgress = () => localStorage.removeItem(IP);

export function getPid() {
  let id = localStorage.getItem(PID);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(PID, id); }
  return id;
}

// % of OTHER players you beat (ties count half). null if you're the only one.
export function percentile(counts, score) {
  const total = counts.reduce((a, b) => a + b, 0);
  const others = total - 1;
  if (others <= 0) return null;
  let below = 0;
  for (let i = 0; i < score; i++) below += counts[i];
  const ties = counts[score] - 1;
  return Math.round(((below + ties / 2) / others) * 100);
}

const utc = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const diff = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
const avg = a => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : '–');

export function summarize(history) {
  const days = Object.keys(history).filter(d => history[d].score != null).sort();
  let run = 0, maxStreak = 0, prev = null;
  for (const d of days) { run = prev && diff(prev, d) === 1 ? run + 1 : 1; maxStreak = Math.max(maxStreak, run); prev = d; }
  const today = todayKey();
  const streak = prev && (prev === today || diff(prev, today) === 1) ? run : 0;

  const modes = {};
  for (const m of ['easy', 'hard']) {
    const e = days.map(d => history[d]).filter(x => x.mode === m);
    const pcts = e.map(x => x.pct).filter(p => p != null);
    modes[m] = { played: e.length, avg: avg(e.map(x => x.score)), best: e.length ? Math.max(...e.map(x => x.score)) : '–', avgPct: avg(pcts) };
  }
  return {
    played: days.length,
    avg: avg(days.map(d => history[d].score)),
    streak, maxStreak, modes,
    recent: days.slice(-7).reverse().map(d => ({ date: d, ...history[d] })),
  };
}