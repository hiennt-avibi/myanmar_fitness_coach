'use client';
import { useEffect } from 'react';

/** Pointer feedback only: scrolling, cancelled gestures and keyboard actions stay immediate. */
export function usePressFeedback() {
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let pressed: HTMLElement | null = null, pointer = -1, x = 0, y = 0;
    const release = () => { pressed?.removeAttribute('data-ui-pressed'); pressed = null; pointer = -1; };
    const down = (event: PointerEvent) => {
      release();
      if (reduced.matches || !event.isPrimary || event.button !== 0) return;
      const button = (event.target as Element | null)?.closest<HTMLElement>('button, summary, a[href], [role="button"]');
      if (!button?.closest('.app-shell, .auth-page') || button.matches(':disabled, [aria-disabled="true"]')) return;
      // The water card has separate open/add actions: press the card only for its main action.
      pressed = button.matches('.ds-stat-main') ? button.closest<HTMLElement>('.ds-stat') ?? button : button;
      pointer = event.pointerId; x = event.clientX; y = event.clientY;
      pressed.setAttribute('data-ui-pressed', '');
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId === pointer && Math.hypot(event.clientX - x, event.clientY - y) > 8) release();
    };
    const up = (event: PointerEvent) => { if (event.pointerId === pointer) release(); };
    const hidden = () => { if (document.hidden) release(); };
    document.addEventListener('pointerdown', down, { passive: true });
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerup', up, { passive: true });
    document.addEventListener('pointercancel', up, { passive: true });
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('blur', release);
    reduced.addEventListener('change', release);
    return () => {
      release();
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('blur', release);
      reduced.removeEventListener('change', release);
    };
  }, []);
}
