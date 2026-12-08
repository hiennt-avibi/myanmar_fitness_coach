'use client';
import { useEffect, useState } from 'react';
import { trainingApi } from '@/shared/client';
import { bannersFor, todayBanners, type Area, type Banner } from './workout-catalog';

type ApiCard = {
  key: string; title?: { en?: string; my?: string }; img?: string; pos?: string; minutes?: number;
  focus?: string; area?: Area; showOnToday?: boolean;
};
const AREAS: readonly Area[] = ['stretch', 'full', 'upper', 'lower', 'core', 'cardio'];

function toBanner(row: unknown): Banner | null {
  if (!row || typeof row !== 'object') return null;
  const c = row as ApiCard;
  const titleEn = c.title?.en?.trim() ?? '', titleMy = c.title?.my?.trim() ?? '';
  if (!c.key || !c.img || !c.focus || !c.pos || typeof c.minutes !== 'number' || !titleEn || !titleMy) return null;
  if (!AREAS.includes(c.area as Area)) return null;
  return { key: c.key as Banner['key'], img: c.img, focus: c.focus, minutes: c.minutes, pos: c.pos, area: c.area as Area, title: { en: titleEn, my: titleMy } };
}

/** Static cards first (same paint as before), then the published collections. A failed read keeps the static list. */
export function useHomeCollections(place: 'home' | 'gym', today: boolean): Banner[] {
  const token = `${place}:${today ? 1 : 0}`;
  const initial = () => (today ? todayBanners(place) : bannersFor(place));
  const [seen, setSeen] = useState(token);
  const [cards, setCards] = useState<Banner[]>(initial);
  if (seen !== token) { setSeen(token); setCards(initial()); }
  useEffect(() => {
    let cancel = false;
    trainingApi<unknown>(`collections?place=${place}`).then(rows => {
      if (cancel || !Array.isArray(rows)) return;
      setCards((today ? rows.filter(row => !!row && typeof row === 'object' && (row as ApiCard).showOnToday) : rows).flatMap(row => { const b = toBanner(row); return b ? [b] : []; }));
    }).catch(() => {});
    return () => { cancel = true; };
  }, [place, today]);
  return cards;
}
