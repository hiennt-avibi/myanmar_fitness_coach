import type { Prisma, PrismaClient } from '@prisma/client';
import { FREE_FOCUS } from '../shared/billing';
import { bannersFor, todayBanners } from '../features/home/workout-catalog';
import en from '../locales/training-en';
import my from '../locales/training-my';

type Writer = PrismaClient | Prisma.TransactionClient;
export type HomeCollectionSeed = {
  id: string; slug: string; title: { en: string; my: string }; imageUrl: string; imagePos: string;
  minutes: number; place: 'home' | 'gym'; mode: 'auto'; focus: string; access: 'free' | 'premium';
  showOnToday: boolean; sortOrder: number; status: 'published';
};

/** One published auto card per current banner. Missing rows only: a later edit is left in place. */
export function homeCollectionSeedRows(): HomeCollectionSeed[] {
  const free = FREE_FOCUS as readonly string[];
  return (['home', 'gym'] as const).flatMap(place => {
    const today = new Set(todayBanners(place).map(b => b.key));
    return bannersFor(place).map((b, sortOrder) => ({
      id: `hc-${place}-${b.key}`,
      slug: b.key,
      title: { en: en.ux.home.banners[b.key], my: my.ux.home.banners[b.key] },
      imageUrl: b.img,
      imagePos: b.pos,
      minutes: b.minutes,
      place,
      mode: 'auto' as const,
      focus: b.focus,
      access: free.includes(b.focus) ? 'free' as const : 'premium' as const,
      showOnToday: today.has(b.key),
      sortOrder,
      status: 'published' as const,
    }));
  });
}

export async function seedHomeCollections(db: Writer) {
  const existing = await db.homeCollection.findMany({ select: { slug: true, place: true } });
  const have = new Set(existing.map(row => `${row.slug}\t${row.place}`));
  let inserted = 0;
  for (const row of homeCollectionSeedRows()) {
    if (have.has(`${row.slug}\t${row.place}`)) continue;
    await db.homeCollection.create({ data: row });
    inserted += 1;
  }
  return inserted;
}
