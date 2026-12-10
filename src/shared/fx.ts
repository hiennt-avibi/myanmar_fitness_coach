'use client';
import { useEffect } from 'react';

// One-shot micro-interactions: any element with [data-fx] gets `fx-on` the first time it is mostly on screen.
// Re-scans when screens change. Honours reduced motion (CSS turns the animations off).
export function useFxOnView() {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(entries => { for (const e of entries) if (e.isIntersecting) { e.target.setAttribute('data-fx-on', ''); io.unobserve(e.target); } }, { threshold: 0.6 });
    const scan = () => document.querySelectorAll('[data-fx],.app-shell .ds-plan:not(.sk),.app-shell .ds-cat').forEach(el => { if (!seen.has(el)) { seen.add(el); if (!el.hasAttribute('data-fx')) el.setAttribute('data-fx', 'surface'); io.observe(el); } });
    scan();
    let pending = 0; const mo = new MutationObserver(() => { if (pending) return; pending = window.setTimeout(() => { pending = 0; scan(); }, 120); });
    mo.observe(document.body, { childList: true, subtree: true });
    // Touch (pointer down, before any click) or hover replays the card's effect once; ignored while it is still playing.
    const last = new WeakMap<Element, number>();
    const replay = (ev: Event) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const el = (ev.target as Element | null)?.closest?.('[data-fx]'); if (!el) return;
      if (ev.type === 'pointerover' && (ev as PointerEvent).pointerType === 'touch') return;
      if (ev.type === 'pointerover') { const from = (ev as PointerEvent).relatedTarget as Node | null; if (from && el.contains(from)) return; }
      const now = Date.now(); if (now - (last.get(el) ?? 0) < 1900) return; last.set(el, now);
      el.removeAttribute('data-fx-on'); void (el as HTMLElement).offsetWidth; el.setAttribute('data-fx-on', ''); io.unobserve(el);
    };
    document.addEventListener('pointerdown', replay, { passive: true });
    document.addEventListener('pointerover', replay, { passive: true });
    return () => { io.disconnect(); mo.disconnect(); if (pending) clearTimeout(pending); document.removeEventListener('pointerdown', replay); document.removeEventListener('pointerover', replay); };
  }, []);
}
