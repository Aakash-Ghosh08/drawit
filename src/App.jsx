import { useEffect, useRef, useState } from 'react';
import Doodle from './Doodle.jsx';
import DrawCanvas from './DrawCanvas.jsx';
import Histogram from './Histogram.jsx';
import StatsPanel from './StatsPanel.jsx';
import Countdown from './Countdown.jsx';
import { scoreDrawing } from './score.js';
import * as store from './storage.js';
import { drawStrokes } from './draw.js';

const MEMORIZE_SECS = 10;
const SEEN_KEY = 'drawit:seen-instructions';

function loadImg(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

async function makeShareImage(doodle, entry, label, pct) {
  const c = document.createElement('canvas');
  c.width = 900; c.height = 600;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 900, 600);
  ctx.fillStyle = '#111'; ctx.textAlign = 'center';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText(`drawit ${label}`, 450, 55);
  ctx.font = '24px sans-serif';
  ctx.fillText(`${entry.word} · ${entry.mode}`, 450, 95);
  ctx.strokeStyle = '#ccc'; ctx.lineWidth = 2;
  ctx.strokeRect(50, 130, 380, 380); ctx.strokeRect(470, 130, 380, 380);
  ctx.save();
  ctx.translate(50, 130);
  drawStrokes(ctx, doodle.drawing, 380, 30, 4);
  ctx.restore();
  const img = await loadImg(entry.thumb);
  ctx.drawImage(img, 470, 130, 380, 380);
  ctx.fillStyle = '#666'; ctx.font = '18px sans-serif';
  ctx.fillText('Original', 240, 535); ctx.fillText('Mine', 660, 535);
  ctx.fillStyle = '#111'; ctx.font = 'bold 32px sans-serif';
  ctx.fillText(
  `${scoreEmoji(entry.score)} ${entry.score}/100${pct != null ? ` · top ${Math.max(1, 100 - pct)}%` : ''}`,
    450, 580
  );
  return new Promise(res => c.toBlob(res, 'image/png'));
}

const scoreEmoji = s =>
  s >= 90 ? '🏆' : s >= 75 ? '🔥' : s >= 60 ? '😎' : s >= 40 ? '🙂' : s >= 20 ? '😅' : '💀';

const shareText = (label, entry, pct, origin) =>
  `drawit ${label}\n${entry.word} · ${entry.mode}\n${scoreEmoji(entry.score)} ${entry.score}/100` +
  `${pct != null ? ` · top ${Math.max(1, 100 - pct)}%` : ''}\n${origin}`;

function Streak({ streak, playedToday }) {
  if (!streak) return null;
  return (
    <div className={`streak ${playedToday ? '' : 'risk'}`}>
      🔥 <b>{streak}</b> day streak
      {!playedToday && <span> · play today to keep it</span>}
    </div>
  );
}

export default function App() {
  const today = store.todayKey();
  const [stats, setStats] = useState(store.loadStats);
  const [doodles, setDoodles] = useState({});        // { easy, hard } daily doodles
  const [pDoodle, setPDoodle] = useState(null);      // practice doodle
  const [pResult, setPResult] = useState(null);      // practice result (not saved)
  const [practice, setPractice] = useState(false);
  const [phase, setPhase] = useState('loading');
  const [mode, setMode] = useState(null);
  const [left, setLeft] = useState(MEMORIZE_SECS);
  const [counts, setCounts] = useState(null);
  const [apiDown, setApiDown] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showHelp, setShowHelp] = useState(() => !localStorage.getItem(SEEN_KEY));
  const [tool, setTool] = useState('draw');
  const [runId, setRunId] = useState(0);             // remounts the canvas for a fresh game
  const [copied, setCopied] = useState(false);
  const [imgCopied, setImgCopied] = useState(false);
  const canvas = useRef(null);

  const doodle = practice ? pDoodle : doodles[mode];
  const entry = practice ? pResult : stats.history[today]?.[mode];
  const dailyDone = m => stats.history[today]?.[m]?.score != null;
  const { streak, maxStreak } = store.summarize(stats.history);
  const playedToday = dailyDone('easy') || dailyDone('hard');

  // NOTE: history[date] is now { easy: {...}, hard: {...} } instead of one flat entry
  const updateEntry = (m, patch) =>
    setStats(s => {
      const day = s.history[today] || {};
      const next = { ...s, history: { ...s.history, [today]: { ...day, [m]: { ...day[m], ...patch } } } };
      store.saveStats(next);
      return next;
    });

  const sync = async (m, score) => {
    setCounts(null); setApiDown(false);
    try {
      const r = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, mode: m, score, pid: store.getPid() }),
      });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setCounts(d.counts);
      updateEntry(m, { pct: store.percentile(d.counts, d.score) });
    } catch {
      setApiDown(true);
    }
  };

  const getDaily = m =>
    fetch(`/api/daily?date=${today}&mode=${m}`).then(r => (r.ok ? r.json() : Promise.reject()));

  useEffect(() => {
    Promise.all([getDaily('easy'), getDaily('hard')])
      .then(([easy, hard]) => {
        setDoodles({ easy, hard });
        const ip = store.readInProgress();
        if (ip?.date === today && !dailyDone(ip.mode)) {
          setMode(ip.mode); setPhase('draw'); // reload mid-game: hard skips memorize
        } else setPhase('menu');
      })
      .catch(() => setPhase('error'));
  }, []);

  useEffect(() => {
    if (phase !== 'memorize') return;
    if (left <= 0) { setPhase('draw'); return; }
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, left]);

  const begin = (m, isPractice) => {
    setPractice(isPractice);
    setMode(m);
    setTool('draw');
    setRunId(n => n + 1);
    setLeft(MEMORIZE_SECS);
    setPhase(m === 'hard' ? 'memorize' : 'draw');
  };

  const startDaily = m => {
    if (dailyDone(m)) { // already played: just show the result again
      setPractice(false); setMode(m); setPhase('result'); sync(m, stats.history[today][m].score);
      return;
    }
    store.writeInProgress({ date: today, mode: m });
    begin(m, false);
  };

  const startPractice = async m => {
    try {
      const r = await fetch(`/api/daily?random=1&mode=${m}&_=${Date.now()}`);
      if (!r.ok) throw new Error();
      setPDoodle(await r.json());
      setPResult(null);
      begin(m, true);
    } catch { alert("Couldn't load a practice doodle."); }
  };

  const submit = () => {
    const strokes = canvas.current.getStrokes();
    if (!strokes.length) return;
    const score = scoreDrawing(doodle.drawing, strokes);
    const data = { mode, score, word: doodle.word, thumb: canvas.current.thumb() };
    if (practice) { setPResult(data); setCounts(null); setApiDown(false); }
    else { updateEntry(mode, data); store.clearInProgress(); sync(mode, score); }
    setPhase('result');
  };

  const share = async () => {
    const pct = practice ? null : entry?.pct;
    const label = practice ? 'practice' : today;
    const text = shareText(label, entry, pct, location.origin);

    try {
      if (window.matchMedia('(pointer: coarse)').matches) {
        const blob = await (await fetch(entry.thumb)).blob();
        const file = new File([blob], `drawit-${label}-${mode}.png`, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], text });
          return;
        }
      }
      await navigator.clipboard.writeText(text);
      setCopied(true); setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const copyImage = async () => {
    try {
      const blob = await (await fetch(entry.thumb)).blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setImgCopied(true); setTimeout(() => setImgCopied(false), 1500);
    } catch {}
  };

  const closeHelp = () => { localStorage.setItem(SEEN_KEY, '1'); setShowHelp(false); };

  return (
    <div className="app">
      <header>
        <h1>drawit</h1>
        <span className="muted">{today}</span>
        <div className="header-actions">
          <button className="ghost" onClick={() => setShowHelp(true)}>?</button>
          <button className="ghost" onClick={() => setShowStats(true)}>Stats</button>
        </div>
      </header>

      {phase === 'loading' && <p className="muted center">Loading today's doodles…</p>}
      {phase === 'error' && <p className="center">Couldn't load today's doodles. Try refreshing.</p>}

      {phase === 'menu' && (
        <div className="menu">
          <p>Copy the doodle as accurately as you can. <b>One daily attempt per mode.</b></p>
          <button className="mode" onClick={() => startDaily('easy')}>
            <b>Easy {dailyDone('easy') && `· ${stats.history[today].easy.score}/100`}</b>
            <span>Reference stays visible while you draw</span>
          </button>
          <button className="mode" onClick={() => startDaily('hard')}>
            <b>Hard {dailyDone('hard') && `· ${stats.history[today].hard.score}/100`}</b>
            <span>See it for {MEMORIZE_SECS}s, then draw from memory</span>
          </button>
          <Streak streak={streak} playedToday={playedToday} />
          <p className="muted center">Want more? Practice doesn't count toward stats.</p>
          <div className="toolbar">
            <button className="ghost" onClick={() => startPractice('easy')}>Practice easy</button>
            <button className="ghost" onClick={() => startPractice('hard')}>Practice hard</button>
          </div>
        </div>
      )}

      {phase === 'memorize' && (
        <div className="single">
          <h2>Memorize: {doodle.word}</h2>
          <Doodle strokes={doodle.drawing} />
          <p className="timer">{left}</p>
        </div>
      )}

      {phase === 'draw' && (
        <>
          <h2 className="center">
            Draw: {doodle.word} <span className="tag">{practice ? `practice ${mode}` : mode}</span>
          </h2>
          <div className={mode === 'easy' ? 'pair' : 'single'}>
            {mode === 'easy' && <Doodle strokes={doodle.drawing} />}
            <DrawCanvas key={runId} ref={canvas} tool={tool} />
          </div>
          <div className="toolbar">
            <button className={tool === 'draw' ? '' : 'ghost'} onClick={() => setTool('draw')}>Draw</button>
            <button className={tool === 'eraser' ? '' : 'ghost'} onClick={() => setTool('eraser')}>Eraser</button>
            <button className="ghost" onClick={() => canvas.current.undo()}>Undo</button>
            <button className="ghost" onClick={() => canvas.current.clear()}>Clear</button>
            <button onClick={submit}>Submit</button>
          </div>
        </>
      )}

      {phase === 'result' && entry && (
        <div className="result">
          <p className="score">{entry.score}<small>/100</small></p>
          {!practice && <Streak streak={streak} playedToday={playedToday} />}
          <p className="muted center">{entry.word} · {practice ? `practice ${entry.mode}` : entry.mode}</p>
          <div className="pair">
            <figure><Doodle strokes={doodle.drawing} /><figcaption>Original</figcaption></figure>
            <figure><img className="board" src={entry.thumb} alt="your drawing" /><figcaption>Yours</figcaption></figure>
          </div>
          {!practice && (counts
            ? <Histogram counts={counts} score={entry.score} />
            : <p className="muted center">{apiDown ? 'Percentile unavailable right now.' : 'Loading percentile…'}</p>)}
          <div className="toolbar">
            <button onClick={share}>{copied ? 'Copied!' : 'Share'}</button>
            <button className="ghost" onClick={copyImage}>{imgCopied ? 'Copied!' : 'Copy image'}</button>
            <button className="ghost" onClick={() => setPhase('menu')}>Menu</button>
            {practice && <button className="ghost" onClick={() => startPractice(mode)}>Another</button>}
          </div>
          {!practice && <Countdown />}
        </div>
      )}

      {showStats && (
        <div className="modal" onClick={() => setShowStats(false)}>
          <div className="modal-body" onClick={e => e.stopPropagation()}>
            <h2>Your stats</h2>
            <StatsPanel history={stats.history} />
            <button className="ghost" onClick={() => setShowStats(false)}>Close</button>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="modal" onClick={closeHelp}>
          <div className="modal-body" onClick={e => e.stopPropagation()}>
            <h2>How to play</h2>
            <ol>
              <li>Each day there's a new doodle for <b>Easy</b> and a different one for <b>Hard</b>.</li>
              <li><b>Easy:</b> the reference stays on screen while you draw.</li>
              <li><b>Hard:</b> you see it for {MEMORIZE_SECS} seconds, then draw it from memory.</li>
              <li>Use Undo, Clear, or the Eraser (tap a line to remove it), then Submit.</li>
              <li>You get a score out of 100 based on how close your drawing is.</li>
              <li>You get one daily attempt per mode. Use Practice for unlimited extra tries.</li>
            </ol>
            <button onClick={closeHelp}>Got it</button>
          </div>
        </div>
      )}

      <footer className="muted">Doodles from Google's Quick, Draw! dataset (CC BY 4.0)</footer>
    </div>
  );
}