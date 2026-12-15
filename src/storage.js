const STATS = 'drawit:v1', PID = 'drawit:pid', IP = 'drawit:inprogress';

const get = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// old shape: history[date] = { mode, score, ... }  ->  new: history[date] = { easy: {...}, hard: {...} }
function migrate(s) {
  const history = {};
  for (const [d, e] of Object.entries(s.history || {})) {
    history[d] = e && e.score != null && e.mode ? { [e.mode]: e } : e;
  }
  return { ...s, history };
}

export const loadStats = () => migrate(get(STATS, { history: {} }));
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
const MODES = ['easy', 'hard'];

export function summarize(history) {
  const played = d => MODES.some(m => history[d]?.[m]?.score != null);
  const days = Object.keys(history).filter(played).sort();

  // streak = consecutive days with at least one daily played
  let run = 0, maxStreak = 0, prev = null;
  for (const d of days) { run = prev && diff(prev, d) === 1 ? run + 1 : 1; maxStreak = Math.max(maxStreak, run); prev = d; }
  const today = todayKey();
  const streak = prev && (prev === today || diff(prev, today) === 1) ? run : 0;

  const all = days.flatMap(d =>
    MODES.filter(m => history[d][m]?.score != null).map(m => ({ ...history[d][m], date: d, mode: m }))
  );

  const modes = {};
  for (const m of MODES) {
    const e = all.filter(x => x.mode === m);
    const pcts = e.map(x => x.pct).filter(p => p != null);
    modes[m] = { played: e.length, avg: avg(e.map(x => x.score)), best: e.length ? Math.max(...e.map(x => x.score)) : '–', avgPct: avg(pcts) };
  }
  return {
    played: all.length,
    avg: avg(all.map(x => x.score)),
    streak, maxStreak, modes,
    recent: all.slice(-7).reverse(),
    recentByMode: Object.fromEntries(
      MODES.map(m => [m, all.filter(x => x.mode === m).slice(-7).reverse()])
    ),
  };
}