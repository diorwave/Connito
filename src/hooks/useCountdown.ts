import { useEffect, useState } from 'react';

/**
 * Live per-second countdown. Given a number of seconds remaining (e.g. derived
 * from blocks-left × block-time), it anchors a deadline and ticks down once a
 * second so the UI shows a real moving timer between data polls. When the input
 * changes (a new snapshot arrives), the deadline re-anchors to the fresh value.
 *
 * Returns whole seconds remaining (never negative).
 */
export function useCountdown(secondsRemaining: number): number {
  const [deadline, setDeadline] = useState(() => Date.now() + secondsRemaining * 1000);
  const [now, setNow] = useState(() => Date.now());

  // Re-anchor whenever the source estimate changes (each poll).
  useEffect(() => {
    setDeadline(Date.now() + secondsRemaining * 1000);
    setNow(Date.now());
  }, [secondsRemaining]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return Math.max(0, Math.round((deadline - now) / 1000));
}
