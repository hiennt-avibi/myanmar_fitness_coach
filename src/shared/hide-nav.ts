'use client';
import { useLayoutEffect, useState } from 'react';

// Mounted child screens that want the phone bar hidden. The shell reads the count
// so a later render cannot wipe the class, and the last unmount clears it.
let holds = 0;
const listeners = new Set<() => void>();

function publish() {
  const shell = document.querySelector('.app-shell');
  if (holds > 0) shell?.classList.add('nav-hidden');
  else shell?.classList.remove('nav-hidden');
  listeners.forEach(fn => fn());
}

/** Hide `.mobile-nav` while `active` is true. Cleanup runs on unmount and when it turns off. */
export function useHideNav(active: boolean) {
  useLayoutEffect(() => {
    if (!active) return;
    holds += 1;
    publish();
    return () => {
      holds = Math.max(0, holds - 1);
      publish();
    };
  }, [active]);
}

/** True while any child screen is holding the phone bar hidden. */
export function useNavHold() {
  const [n, setN] = useState(holds);
  useLayoutEffect(() => {
    const fn = () => setN(holds);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);
  return n > 0;
}
