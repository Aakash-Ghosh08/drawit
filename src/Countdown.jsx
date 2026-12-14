import { useEffect, useState } from 'react';

const untilMidnight = () => {
  const n = new Date(), m = new Date(n);
  m.setHours(24, 0, 0, 0);
  return m - n;
};

export default function Countdown() {
  const [ms, setMs] = useState(untilMidnight);
  useEffect(() => {
    const t = setInterval(() => {
      const v = untilMidnight();
      if (v > ms) location.reload(); // crossed midnight
      setMs(v);
    }, 1000);
    return () => clearInterval(t);
  }, [ms]);
  const s = Math.floor(ms / 1000);
  const f = n => String(n).padStart(2, '0');
  return <p className="muted">Next doodle in {f(Math.floor(s / 3600))}:{f(Math.floor((s % 3600) / 60))}:{f(s % 60)}</p>;
}