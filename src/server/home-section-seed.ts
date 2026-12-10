import type { Prisma, PrismaClient } from '@prisma/client';
import { FREE_FOCUS } from '../shared/billing';
import { bannersFor, todayBanners } from '../features/home/workout-catalog';
import en from '../locales/training-en';
import my from '../locales/training-my';
import { workoutsUi } from '../locales/workouts-ui';
import { musclesFromFocus } from './section-muscles';

type Writer = PrismaClient | Prisma.TransactionClient;
type Place = 'home' | 'gym';
const PLACES: Place[] = ['home', 'gym'];
const MUSCLES = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'] as const;
const WORKOUT_MINUTES = [10, 15, 20] as const;
// Same posters and index as DiscoverView muscle cards (muscleIndex * 3 + n).
const WORKOUT_POSTERS = ['/images/poster/full-body.webp', '/images/banners/push.webp', '/images/banners/pull.webp', '/images/banners/chest.webp', '/images/banners/upper.webp', '/images/poster/arms.webp', '/images/poster/legs.webp', '/images/poster/core.webp', '/images/banners/cardio.webp'];
const GROUP_EN = en.ux.groupNames;
const GROUP_MY = my.ux.groupNames;
const BANNER_EN = en.ux.home.banners as Record<string, string>;
const BANNER_MY = my.ux.home.banners as Record<string, string>;

type Title = { en: string; my: string };
type Card = {
  slug: string; place: string; title: unknown; imageUrl: string | null; imagePos: string;
  minutes: number; focus: string | null; access: string; showOnToday: boolean; sortOrder: number; status: string;
};

function names(title: Title, n: number): Title {
  return {
    en: workoutsUi.en.workoutName.replace('{group}', title.en).replace('{n}', String(n)),
    my: workoutsUi.my.workoutName.replace('{group}', title.my).replace('{n}', String(n)),
  };
}
function storedTitle(raw: unknown): Title | null {
  const row = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const enTitle = typeof row.en === 'string' ? row.en.trim() : '';
  const myTitle = typeof row.my === 'string' ? row.my.trim() : '';
  return enTitle && myTitle ? { en: enTitle, my: myTitle } : null;
}
function muscleTitle(slug: (typeof MUSCLES)[number]): Title {
  return { en: GROUP_EN[slug], my: GROUP_MY[slug] };
}
function bannerTitle(slug: string): Title | null {
  const enTitle = BANNER_EN[slug]?.trim() ?? '';
  const myTitle = BANNER_MY[slug]?.trim() ?? '';
  return enTitle && myTitle ? { en: enTitle, my: myTitle } : null;
}
function poster(index: number, n: number) {
  return WORKOUT_POSTERS[(index * 3 + n) % WORKOUT_POSTERS.length];
}
function accessOf(focus: string | null, stored?: string): 'free' | 'premium' {
  if (stored === 'free' || stored === 'premium') return stored;
  return focus != null && (FREE_FOCUS as readonly string[]).includes(focus) ? 'free' : 'premium';
}
function chosenFor(cards: Card[], place: Place) {
  const chosen = new Map<string, Card>();
  for (const card of cards) {
    if (card.place !== place && card.place !== 'both') continue;
    const prev = chosen.get(card.slug);
    if (!prev || card.place === place) chosen.set(card.slug, card);
  }
  return chosen;
}

/** Missing sections only. A later CMS edit is left in place. Every workout is auto. */
export async function seedHomeSections(db: Writer) {
  const cards = await db.homeCollection.findMany({
    select: { slug: true, place: true, title: true, imageUrl: true, imagePos: true, minutes: true, focus: true, access: true, showOnToday: true, sortOrder: true, status: true },
  });
  let inserted = 0;
  for (const place of PLACES) {
    const chosen = chosenFor(cards, place);
    const used = new Set<string>();
    for (let index = 0; index < MUSCLES.length; index += 1) {
      const slug = MUSCLES[index];
      const card = chosen.get(slug);
      used.add(slug);
      const banner = bannersFor(place).find(item => item.key === slug);
      const title = (card && storedTitle(card.title)) || muscleTitle(slug);
      const focus = card?.focus?.trim() || slug;
      const showOnToday = card ? card.status === 'published' && card.showOnToday : todayBanners(place).some(item => item.key === slug);
      inserted += await ensure(db, {
        id: `hs-${place}-${slug}`, slug, place, title, focus,
        workoutsOrder: index, todayOrder: card?.sortOrder ?? 100 + index,
        showOnWorkouts: true, showOnToday,
        todayImageUrl: card?.imageUrl?.trim() || banner?.img || null,
        todayImagePos: card?.imagePos || banner?.pos || '50% 40%',
        todayMinutes: card?.minutes ?? banner?.minutes ?? null,
        access: accessOf(focus, card?.access),
        status: 'published',
        posterIndex: index, workoutTitle: muscleTitle(slug),
      });
    }
    const extras = [...chosen.values()].filter(card => !used.has(card.slug)).sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
    let extra = 0;
    for (const card of extras) {
      const focus = card.focus?.trim() || '';
      if ((MUSCLES as readonly string[]).includes(focus)) continue;
      const title = storedTitle(card.title) || bannerTitle(card.slug);
      if (!title || !focus) { extra += 1; continue; }
      inserted += await ensure(db, {
        id: `hs-${place}-${card.slug}`, slug: card.slug, place, title, focus,
        workoutsOrder: 100 + card.sortOrder, todayOrder: card.sortOrder,
        showOnWorkouts: true, showOnToday: card.status === 'published' && card.showOnToday,
        todayImageUrl: card.imageUrl?.trim() || bannersFor(place).find(item => item.key === card.slug)?.img || null,
        todayImagePos: card.imagePos || '50% 40%',
        todayMinutes: card.minutes,
        access: accessOf(focus, card.access),
        status: card.status === 'published' ? 'published' : 'draft',
        posterIndex: MUSCLES.length + extra, workoutTitle: title,
      });
      extra += 1;
    }
    if (cards.length === 0) {
      for (const [index, banner] of bannersFor(place).entries()) {
        if ((MUSCLES as readonly string[]).includes(banner.key)) continue;
        const title = bannerTitle(banner.key);
        if (!title) continue;
        inserted += await ensure(db, {
          id: `hs-${place}-${banner.key}`, slug: banner.key, place, title, focus: banner.focus,
          workoutsOrder: 100 + index, todayOrder: index,
          showOnWorkouts: true, showOnToday: todayBanners(place).some(item => item.key === banner.key),
          todayImageUrl: banner.img, todayImagePos: banner.pos, todayMinutes: banner.minutes,
          access: accessOf(banner.focus), status: 'published',
          posterIndex: MUSCLES.length + index, workoutTitle: title,
        });
      }
    }
  }
  return inserted;
}

async function ensure(db: Writer, row: {
  id: string; slug: string; place: Place; title: Title; focus: string;
  workoutsOrder: number; todayOrder: number; showOnWorkouts: boolean; showOnToday: boolean;
  todayImageUrl: string | null; todayImagePos: string; todayMinutes: number | null;
  access: 'free' | 'premium'; status: 'draft' | 'published'; posterIndex: number; workoutTitle: Title;
}) {
  const hit = await db.homeSection.findUnique({ where: { slug_place: { slug: row.slug, place: row.place } }, select: { id: true } });
  if (hit) return 0;
  await db.homeSection.create({
    data: {
      id: row.id, slug: row.slug, place: row.place, title: row.title, focus: row.focus,
      muscles: musclesFromFocus(row.focus),
      workoutsOrder: row.workoutsOrder, todayOrder: row.todayOrder,
      showOnWorkouts: row.showOnWorkouts, showOnToday: row.showOnToday,
      todayImageUrl: row.todayImageUrl, todayImagePos: row.todayImagePos, todayMinutes: row.todayMinutes,
      access: row.access, status: row.status,
      workouts: {
        create: WORKOUT_MINUTES.map((minutes, n) => ({
          id: `hw-${row.place}-${row.slug}-${n + 1}`,
          title: names(row.workoutTitle, n + 1),
          imageUrl: poster(row.posterIndex, n),
          imagePos: '50% 40%',
          minutes, mode: 'auto', position: n, status: 'published' as const,
        })),
      },
    },
  });
  return 1;
}
