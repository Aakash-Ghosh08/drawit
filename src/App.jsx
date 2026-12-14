import { useEffect, useRef, useState } from 'react';
import Doodle from './Doodle.jsx';
import DrawCanvas from './DrawCanvas.jsx';
import Histogram from './Histogram.jsx';
import StatsPanel from './StatsPanel.jsx';
import Countdown from './Countdown.jsx';
import { scoreDrawing } from './score.js';
import * as store from './storage.js';

const MEMORIZE_SECS = 10;

export default function App() {
  const today = store.todayKey();
  const [stats, setStats] = useState(store.loadStats);
  const [doodle, setDoodle] = useState(null);
  const [phase, setPhase] = useState('loading');
  const [mode, setMode] = useState(null);
  const [left, setLeft] = useState(MEMORIZE_SECS);
  const [counts, setCounts] = useState(null);
  const [apiDown, setApiDown] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [copied, setCopied] = useState(false);
  const canvas = useRef(null);
  const entry = stats.history[today];

  const updateEntry = patch =>
    setStats(s => {
      const next = { ...s, history: { ...s.history, [today]: { ...s.history[today], ...patch } } };
      store.saveStats(next);
      return next;
    });

  const sync = async (m, score) => {
    try {
      const r = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, mode: m, score, pid: store.getPid() }),
      });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setCounts(d.counts);
      updateEntry({ pct: store.percentile(d.counts, d.score) });
    } catch {
      setApiDown(true);
    }
  };

  useEffect(() => {
    fetch(`/api/daily?date=${today}`)
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => {
        setDoodle(d);
        const e = store.loadStats().history[today];
        if (e?.score != null) { setMode(e.mode); setPhase('result'); sync(e.mode, e.score); return; }
        const ip = store.readInProgress();
        if (ip?.date === today) { setMode(ip.mode); setPhase('draw'); } // reload mid-game: hard skips memorize
        else setPhase('menu');
      })
      .catch(() => setPhase('error'));
  }, []);

  useEffect(() => {
    if (phase !== 'memorize') return;
    if (left <= 0) { setPhase('draw'); return; }
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, left]);

  const start = m => {
    store.writeInProgress({ date: today, mode: m });
    setMode(m);
    setLeft(MEMORIZE_SECS);
    setPhase(m === 'hard' ? 'memorize' : 'draw');
  };

  const submit = () => {
    const strokes = canvas.current.getStrokes();
    if (!strokes.length) return;
    const score = scoreDrawing(doodle.drawing, strokes);
    updateEntry({ mode, score, word: doodle.word, thumb: canvas.current.thumb() });
    store.clearInProgress();
    setPhase('result');
    sync(mode, score);
  };

  const share = async () => {
    const pct = entry?.pct;
    const text = `drawit ${today}\n${entry.word} · ${entry.mode}\n${entry.score}/100${pct != null ? ` · top ${Math.max(1, 100 - pct)}%` : ''}\n${location.origin}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    } catch {}
  };

  return (
    <div className="app">
      <header>
        <h1>drawit</h1>
        <span className="muted">{today}</span>
        <button className="ghost" onClick={() => setShowStats(true)}>Stats</button>
      </header>

      {phase === 'loading' && <p className="muted center">Loading today's doodle…</p>}
      {phase === 'error' && <p className="center">Couldn't load today's doodle. Try refreshing.</p>}

      {phase === 'menu' && (
        <div className="menu">
          <p>Copy today's doodle as accurately as you can. <b>One attempt, one mode.</b></p>
          <button className="mode" onClick={() => start('easy')}>
            <b>Easy</b><span>Reference stays visible while you draw</span>
          </button>
          <button className="mode" onClick={() => start('hard')}>
            <b>Hard</b><span>See it for {MEMORIZE_SECS}s, then draw from memory</span>
          </button>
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
          <h2 className="center">Draw: {doodle.word} <span className="tag">{mode}</span></h2>
          <div className={mode === 'easy' ? 'pair' : 'single'}>
            {mode === 'easy' && <Doodle strokes={doodle.drawing} />}
            <DrawCanvas ref={canvas} />
          </div>
          <div className="toolbar">
            <button className="ghost" onClick={() => canvas.current.undo()}>Undo</button>
            <button className="ghost" onClick={() => canvas.current.clear()}>Clear</button>
            <button onClick={submit}>Submit</button>
          </div>
        </>
      )}

      {phase === 'result' && entry && (
        <div className="result">
          <p className="score">{entry.score}<small>/100</small></p>
          <p className="muted center">{entry.word} · {entry.mode}</p>
          <div className="pair">
            <figure><Doodle strokes={doodle.drawing} /><figcaption>Original</figcaption></figure>
            <figure><img className="board" src={entry.thumb} alt="your drawing" /><figcaption>Yours</figcaption></figure>
          </div>
          {counts
            ? <Histogram counts={counts} score={entry.score} />
            : <p className="muted center">{apiDown ? 'Percentile unavailable right now.' : 'Loading percentile…'}</p>}
          <div className="toolbar">
            <button onClick={share}>{copied ? 'Copied!' : 'Share'}</button>
            <button className="ghost" onClick={() => setShowStats(true)}>Stats</button>
          </div>
          <Countdown />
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

      <footer className="muted">Doodles from Google's Quick, Draw! dataset (CC BY 4.0)</footer>
    </div>
  );
}