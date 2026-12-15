import { summarize } from './storage.js';

const Stat = ({ n, l }) => <div className="stat"><b>{n}</b><span>{l}</span></div>;

export default function StatsPanel({ history }) {
  const s = summarize(history);
  return (
    <div className="stats">
      <div className="stat-grid">
        <Stat n={s.played} l="Played" />
        <Stat n={s.avg} l="Avg score" />
        <Stat n={s.streak} l="Streak" />
        <Stat n={s.maxStreak} l="Max streak" />
      </div>
      <table>
        <thead><tr><th>Mode</th><th>Played</th><th>Avg</th><th>Best</th><th>Avg %ile</th></tr></thead>
        <tbody>
          {['easy', 'hard'].map(m => (
            <tr key={m}><td>{m}</td><td>{s.modes[m].played}</td><td>{s.modes[m].avg}</td><td>{s.modes[m].best}</td><td>{s.modes[m].avgPct}</td></tr>
          ))}
        </tbody>
      </table>
      {s.recent.length > 0 && (
        <div className="recent">
          {s.recent.map(r => (
            <div key={`${r.date}-${r.mode}`} className="recent-item" title={`${r.date} · ${r.word} · ${r.mode}`}>
              {r.thumb && <img src={r.thumb} alt={r.word} />}
              <span>{r.score}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}