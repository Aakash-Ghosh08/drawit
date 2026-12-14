import { percentile } from './storage.js';

export default function Histogram({ counts, score }) {
  const total = counts.reduce((a, b) => a + b, 0);
  const bins = Array(10).fill(0);
  counts.forEach((c, i) => { bins[Math.min(9, Math.floor(i / 10))] += c; });
  const mine = Math.min(9, Math.floor(score / 10));
  const max = Math.max(...bins, 1);
  const pct = percentile(counts, score);
  const W = 320, H = 130, bw = W / 10;

  return (
    <div className="hist">
      <p className="hist-head">
        {pct == null
          ? "You're the first player in this mode today"
          : <>Better than <b>{pct}%</b> of {total - 1} other player{total === 2 ? '' : 's'} · top <b>{Math.max(1, 100 - pct)}%</b></>}
      </p>
      <svg viewBox={`0 0 ${W} ${H + 34}`} width="100%">
        {bins.map((b, i) => {
          const h = (b / max) * (H - 16);
          return (
            <g key={i}>
              <rect x={i * bw + 3} y={H - h} width={bw - 6} height={Math.max(h, 1)} rx="3" className={i === mine ? 'bar me' : 'bar'} />
              {i === mine && <text x={i * bw + bw / 2} y={H - h - 4} textAnchor="middle" className="you">you</text>}
              <text x={i * bw + bw / 2} y={H + 14} textAnchor="middle" className="tick">{i * 10}</text>
            </g>
          );
        })}
        <text x={W / 2} y={H + 30} textAnchor="middle" className="tick">score</text>
      </svg>
    </div>
  );
}