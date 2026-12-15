import { useState } from 'react';
import { summarize, todayKey } from './storage.js';

const MODES = ['easy', 'hard'];
const DAYS = 30;
const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };

const Stat = ({ n, l }) => <div className="stat"><b>{n}</b><span>{l}</span></div>;

// chart geometry
const VW = 340, VH = 180, PL = 28, PR = 10, PT = 10, PB = 22;
const CW = VW - PL - PR, CH = VH - PT - PB;

function Trend({ history }) {
  const [tip, setTip] = useState(null);
  const todayN = dayNum(todayKey());
  const series = Object.fromEntries(MODES.map(m => [
    m,
    Object.keys(history)
      .filter(d => history[d]?.[m]?.score != null)
      .map(d => ({ off: dayNum(d) - todayN, date: d, score: history[d][m].score, word: history[d][m].word, mode: m }))
      .filter(p => p.off > -DAYS && p.off <= 0)
      .sort((a, b) => a.off - b.off),
  ]));

  if (!MODES.some(m => series[m].length)) {
    return <p className="muted">Play a few days to see your trend.</p>;
  }

  const x = off => PL + ((off + DAYS - 1) / (DAYS - 1)) * CW;
  const y = score => PT + (1 - score / 100) * CH;
  const fmt = d => { const [yy, mm, dd] = d.split('-').map(Number); return new Date(yy, mm - 1, dd).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };

  return (
    <>
      <div className="trend-wrap">
        <svg
          className="trend"
          viewBox={`0 0 ${VW} ${VH}`}
          role="img"
          aria-label="Score trend over the last 30 days"
          onPointerDown={() => setTip(null)}
        >
          {[0, 25, 50, 75, 100].map(g => (
            <g key={g}>
              <line className="grid" x1={PL} x2={VW - PR} y1={y(g)} y2={y(g)} />
              <text x={PL - 6} y={y(g) + 3} textAnchor="end">{g}</text>
            </g>
          ))}
          <text x={PL} y={VH - 6} textAnchor="start">30 days ago</text>
          <text x={VW - PR} y={VH - 6} textAnchor="end">today</text>

          {MODES.map(m => (
            <g key={m}>
              {series[m].length > 1 && (
                <polyline className={`line ${m}`} points={series[m].map(p => `${x(p.off)},${y(p.score)}`).join(' ')} />
              )}
              {series[m].map(p => {
                const cx = x(p.off), cy = y(p.score);
                const active = tip?.date === p.date && tip?.mode === m;
                return (
                  <g key={p.date}>
                    <circle className={`dot ${m}`} cx={cx} cy={cy} r={active ? 5 : 3} />
                    <circle
                      className="hit"
                      cx={cx} cy={cy} r="10"
                      onPointerEnter={() => setTip({ ...p, cx, cy })}
                      onPointerLeave={e => { if (e.pointerType === 'mouse') setTip(null); }}
                      onPointerDown={e => { e.stopPropagation(); setTip({ ...p, cx, cy }); }}
                    />
                  </g>
                );
              })}
            </g>
          ))}
        </svg>

        {tip && (
          <div
            className="tip"
            style={{
              left: `${Math.min(Math.max((tip.cx / VW) * 100, 16), 84)}%`,
              top: `${(tip.cy / VH) * 100}%`,
            }}
          >
            <b>{tip.score}</b> <span>{tip.mode}</span>
            <small>{fmt(tip.date)}{tip.word ? ` · ${tip.word}` : ''}</small>
          </div>
        )}
      </div>

      <div className="legend">
        <span><i className="easy" />Easy</span>
        <span><i className="hard" />Hard</span>
      </div>
    </>
  );
}

function Overview({ s }) {
  const [tab, setTab] = useState('easy');
  const items = s.recentByMode[tab];
  return (
    <>
      <div className="stat-grid">
        <Stat n={s.played} l="Played" />
        <Stat n={s.avg} l="Avg score" />
        <Stat n={s.streak} l="Streak" />
        <Stat n={s.maxStreak} l="Max streak" />
      </div>
      <table>
        <thead><tr><th>Mode</th><th>Played</th><th>Avg</th><th>Best</th><th>Avg %ile</th></tr></thead>
        <tbody>
          {MODES.map(m => (
            <tr key={m}><td>{m}</td><td>{s.modes[m].played}</td><td>{s.modes[m].avg}</td><td>{s.modes[m].best}</td><td>{s.modes[m].avgPct}</td></tr>
          ))}
        </tbody>
      </table>

      <div className="tabs">
        {MODES.map(m => (
          <button key={m} className={`tab ${tab === m ? 'on' : ''}`} onClick={() => setTab(m)}>
            {m === 'easy' ? 'Easy' : 'Hard'}
          </button>
        ))}
      </div>

      {items.length > 0 ? (
        <div className="recent">
          {items.map(r => (
            <div key={`${r.date}-${r.mode}`} className="recent-item" title={`${r.date} · ${r.word}`}>
              {r.thumb && <img src={r.thumb} alt={r.word} />}
              <span>{r.score}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">No {tab} drawings yet.</p>
      )}
    </>
  );
}

export default function StatsPanel({ history }) {
  const s = summarize(history);
  const [view, setView] = useState('overview');
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const lines = [
      'drawit stats',
      `${s.streak > 0 ? `🔥 ${s.streak} day streak · ` : ''}${s.played} played · avg ${s.avg}`,
      `Easy avg ${s.modes.easy.avg} · Hard avg ${s.modes.hard.avg}`,
      location.origin,
    ];
    const text = lines.join('\n');
    try {
      if (window.matchMedia('(pointer: coarse)').matches && navigator.share) {
        await navigator.share({ text });          // phones: native share sheet
      } else {
        await navigator.clipboard.writeText(text); // desktop: straight to clipboard
        setCopied(true); setTimeout(() => setCopied(false), 1500);
      }
    } catch {}
  };

  return (
    <div className="stats">
      <div className="tabs">
        <button className={`tab ${view === 'overview' ? 'on' : ''}`} onClick={() => setView('overview')}>Overview</button>
        <button className={`tab ${view === 'trend' ? 'on' : ''}`} onClick={() => setView('trend')}>Trend</button>
      </div>

      {view === 'overview' ? <Overview s={s} /> : <Trend history={history} />}

      {s.played > 0 && (
        <div className="stats-actions">
          <button className="ghost" onClick={share}>{copied ? 'Copied!' : 'Share stats'}</button>
        </div>
      )}
    </div>
  );
}