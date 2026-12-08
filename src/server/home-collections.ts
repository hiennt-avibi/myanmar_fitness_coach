import en from '@/locales/training-en';
import my from '@/locales/training-my';
import { FREE_FOCUS } from '@/shared/billing';
import { prisma } from '@/shared/lib/prisma';
import { areaForFocus, bannersFor, todayBanners, type Area } from '@/features/home/workout-catalog';
import { featureOpen } from './billing';
import { userModes } from './training-modes';

const MINUTES = [10, 15, 20, 30] as const;
type Minutes = (typeof MINUTES)[number];
const COPY = { en: en.ux.home.banners as Record<string, string>, my: my.ux.home.banners as Record<string, string> };
const GUEST = '__home_collections_guest__';

export type HomeCollectionCard = {
  id: string; key: string; title: { en: string; my: string }; img: string; pos: string;
  minutes: Minutes; focus: string; area: Area; access: 'free' | 'premium'; showOnToday: boolean;
  locked: boolean; mode: 'auto' | 'curated';
};

export function collectionLocked(access: string, focus: string | null, groupsOpen: boolean) {
  if (access === 'free' || (focus != null && (FREE_FOCUS as readonly string[]).includes(focus))) return false;
  return !groupsOpen;
}

function titleOf(slug: string, raw: unknown): { en: string; my: string } | null {
  const row = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const enTitle = (typeof row.en === 'string' ? row.en.trim() : '') || COPY.en[slug] || '';
  const myTitle = (typeof row.my === 'string' ? row.my.trim() : '') || COPY.my[slug] || '';
  return enTitle && myTitle ? { en: enTitle, my: myTitle } : null;
}

function staticCards(place: 'home' | 'gym', groupsOpen: boolean): HomeCollectionCard[] {
  const today = new Set(todayBanners(place).map(b => b.key));
  return bannersFor(place).map(b => {
    const access = (FREE_FOCUS as readonly string[]).includes(b.focus) ? 'free' as const : 'premium' as const;
    return {
      id: `static-${place}-${b.key}`, key: b.key,
      title: { en: COPY.en[b.key], my: COPY.my[b.key] },
      img: b.img, pos: b.pos, minutes: b.minutes as Minutes, focus: b.focus, area: b.area, access,
      showOnToday: today.has(b.key), locked: collectionLocked(access, b.focus, groupsOpen), mode: 'auto',
    };
  });
}

/** Published cards for one place. userId comes from the server session (null = signed-out catalogue). An empty table returns the static banners. */
export async function listHomeCollections(userId: string | null, place: 'home' | 'gym'): Promise<HomeCollectionCard[]> {
  const [modes, groupsOpen, count] = await Promise.all([
    userModes(userId ?? undefined),
    featureOpen(userId || GUEST, 'workout_groups'),
    prisma.homeCollection.count(),
  ]);
  if (!modes[place]) return [];
  if (count === 0) return staticCards(place, groupsOpen);
  const rows = await prisma.homeCollection.findMany({
    where: { status: 'published', OR: [{ place }, { place: 'both' }] },
    orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }],
  });
  const known = new Map<string, ReturnType<typeof bannersFor>[number]>(bannersFor(place).map(b => [b.key, b]));
  const chosen = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const prev = chosen.get(row.slug);
    if (!prev || row.place === place) chosen.set(row.slug, row);
  }
  const cards: HomeCollectionCard[] = [];
  for (const row of [...chosen.values()].sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug))) {
    const minutes = (MINUTES as readonly number[]).includes(row.minutes) ? row.minutes as Minutes : null;
    const title = titleOf(row.slug, row.title);
    const focus = row.focus?.trim() || '';
    const img = row.imageUrl?.trim() || known.get(row.slug)?.img || '';
    if (!minutes || !title || !focus || !img) continue;
    const access = row.access === 'free' ? 'free' as const : 'premium' as const;
    cards.push({
      id: row.id, key: row.slug, title, img, pos: row.imagePos || known.get(row.slug)?.pos || '50% 40%',
      minutes, focus, area: known.get(row.slug)?.area ?? areaForFocus(focus), access, showOnToday: row.showOnToday,
      locked: collectionLocked(access, focus, groupsOpen), mode: row.mode === 'curated' ? 'curated' : 'auto',
    });
  }
  return cards;
}
