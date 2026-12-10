'use client';
import { useEffect, useRef, useState } from 'react';

/** Number that counts from its previous value to `value` (ease-out, ~650 ms). Shows the final value at once when the
 *  user prefers reduced motion. DESIGN.md section 5: motion answers a change, it never loops. */
export function useCountUp(value: number, ms = 650) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !Number.isFinite(value)) { setShown(value); from.current = value; return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms), e = 1 - Math.pow(1 - t, 3);
      const next = a + (value - a) * e;
      from.current = next;
      setShown(next);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); };
  }, [value, ms]);
  return shown;
}
