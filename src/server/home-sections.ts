import en from '@/locales/training-en';
import my from '@/locales/training-my';
import { workoutsUi } from '@/locales/workouts-ui';
import { areaForFocus, bannersFor, todayBanners, type Area } from '@/features/home/workout-catalog';
import { FREE_FOCUS } from '@/shared/billing';
import { prisma } from '@/shared/lib/prisma';
import { DEFAULT_SECTION_WEIGHT_KG, estimateSectionKcal, sectionIntensity, type SectionWorkoutMeta } from '@/shared/section-meta';
import { collectionLocked } from './home-collections';
import { featureOpen } from './billing';
import { workoutFocusFromMuscles } from './section-muscles';
import { userModes } from './training-modes';
import { ApiError, yangonDay } from './validation';

const GUEST = '__home_collections_guest__';
const MUSCLES = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'] as const;
const WORKOUT_MINUTES = [10, 15, 20] as const;
const WORKOUT_POSTERS = ['/images/poster/full-body.webp', '/images/banners/push.webp', '/images/banners/pull.webp', '/images/banners/chest.webp', '/images/banners/upper.webp', '/images/poster/arms.webp', '/images/poster/legs.webp', '/images/poster/core.webp', '/images/banners/cardio.webp'];
const GROUP_EN = en.ux.groupNames;
const GROUP_MY = my.ux.groupNames;
const BANNER_EN = en.ux.home.banners as Record<string, string>;
const BANNER_MY = my.ux.home.banners as Record<string, string>;

export type HomeSectionWorkout = {
  id: string; title: { en: string; my: string }; img: string; pos: string;
  minutes: number; mode: 'auto' | 'curated'; itemCount: number; focus: string;
};

export type HomeSectionCard = {
  id: string; slug: string; title: { en: string; my: string }; focus: string; area: Area;
  todayImg: string; todayPos: string; todayMinutes: number | null;
  showOnToday: boolean; showOnWorkouts: boolean; workoutsOrder: number; todayOrder: number;
  access: 'free' | 'premium'; locked: boolean; todayWorkoutId: string | null;
  workouts: HomeSectionWorkout[];
  kcal: number | null; seriesCount: number; intensity: 'intense' | 'moderate';
};

type Named = { id: string; title: { en: string; my: string } };

function textPair(raw: unknown, slug: string): { en: string; my: string } | null {
  const row = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const enTitle = (typeof row.en === 'string' ? row.en.trim() : '') || BANNER_EN[slug] || GROUP_EN[slug as keyof typeof GROUP_EN] || '';
  const myTitle = (typeof row.my === 'string' ? row.my.trim() : '') || BANNER_MY[slug] || GROUP_MY[slug as keyof typeof GROUP_MY] || '';
  return enTitle && myTitle ? { en: enTitle, my: myTitle } : null;
}

/** Temporary day rotation (Asia/Yangon day number, same offset as quick-plan). Replace with the suggestion algorithm later. Skips a workout finished today when another published workout remains. */
export function pickTodayWorkout(workouts: Named[], done: Set<string>, now = new Date()) {
  if (!workouts.length) return null;
  const day = Math.floor((now.getTime() + 6.5 * 3600000) / 86400000);
  const start = day % workouts.length;
  const used = (workout: Named) => done.has(workout.title.en) || done.has(workout.title.my);
  const ordered = [...workouts.slice(start), ...workouts.slice(0, start)];
  return (ordered.find(workout => !used(workout)) ?? ordered[0]).id;
}

function workoutName(title: { en: string; my: string }, n: number): { en: string; my: string } {
  return {
    en: workoutsUi.en.workoutName.replace('{group}', title.en).replace('{n}', String(n)),
    my: workoutsUi.my.workoutName.replace('{group}', title.my).replace('{n}', String(n)),
  };
}

function tagsOf(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((tag): tag is string => typeof tag === 'string') : [];
}

function sectionMeta(workouts: SectionWorkoutMeta[], weightKg: number) {
  return {
    seriesCount: workouts.length,
    intensity: sectionIntensity(workouts),
    kcal: estimateSectionKcal({ workouts, weightKg }),
  };
}

function staticSections(place: 'home' | 'gym', groupsOpen: boolean, weightKg: number): HomeSectionCard[] {
  const today = new Set(todayBanners(place).map(banner => banner.key));
  const banners = bannersFor(place);
  const slugs = [...MUSCLES, ...banners.map(banner => banner.key).filter(key => !(MUSCLES as readonly string[]).includes(key))];
  return slugs.flatMap((slug, index) => {
    const banner = banners.find(item => item.key === slug);
    const focus = banner?.focus ?? slug;
    const title = textPair(banner?.title, slug);
    if (!title) return [];
    const access = (FREE_FOCUS as readonly string[]).includes(focus) ? 'free' as const : 'premium' as const;
    const muscleIndex = (MUSCLES as readonly string[]).indexOf(slug);
    const posterIndex = muscleIndex >= 0 ? muscleIndex : MUSCLES.length + index;
    const groupTitle = muscleIndex >= 0 ? { en: GROUP_EN[slug as keyof typeof GROUP_EN], my: GROUP_MY[slug as keyof typeof GROUP_MY] } : title;
    const workouts: HomeSectionWorkout[] = WORKOUT_MINUTES.map((minutes, n) => ({
      id: `static-${place}-${slug}-${n + 1}`,
      title: workoutName(groupTitle, n + 1),
      img: WORKOUT_POSTERS[(posterIndex * 3 + n) % WORKOUT_POSTERS.length],
      pos: '50% 40%', minutes, mode: 'auto' as const, itemCount: 0, focus,
    }));
    const metas: SectionWorkoutMeta[] = workouts.map(workout => ({ minutes: workout.minutes, mode: 'auto', focus }));
    return [{
      id: `static-${place}-${slug}`, slug, title, focus, area: banner?.area ?? areaForFocus(focus),
      todayImg: banner?.img ?? '', todayPos: banner?.pos ?? '50% 40%', todayMinutes: banner?.minutes ?? null,
      showOnToday: today.has(slug), showOnWorkouts: true, workoutsOrder: index, todayOrder: banner ? banners.indexOf(banner) : 100 + index,
      access, locked: collectionLocked(access, focus, groupsOpen), todayWorkoutId: pickTodayWorkout(workouts, new Set()),
      workouts, ...sectionMeta(metas, weightKg),
    }];
  });
}

async function doneToday(userId: string | null, now = new Date()) {
  if (!userId) return new Set<string>();
  const start = new Date(`${yangonDay(now)}T00:00:00+06:30`);
  const sessions = await prisma.workoutSession.findMany({
    where: { userId, status: 'completed', endedAt: { gte: start } },
    select: { plan: { select: { name: true } } },
  });
  return new Set(sessions.map(session => session.plan.name));
}

/** Published sections for one place. Draft sections and draft workouts are left out. An empty table returns the static groups. userId comes from the server session. */
export async function listHomeSections(userId: string | null, place: 'home' | 'gym'): Promise<HomeSectionCard[]> {
  const [modes, groupsOpen, count, weightRow] = await Promise.all([
    userModes(userId ?? undefined),
    featureOpen(userId || GUEST, 'workout_groups'),
    prisma.homeSection.count(),
    userId ? prisma.bodyMeasurement.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' }, select: { weightKg: true } }) : Promise.resolve(null),
  ]);
  const weightKg = weightRow?.weightKg ?? DEFAULT_SECTION_WEIGHT_KG;
  if (!modes[place]) return [];
  if (count === 0) return staticSections(place, groupsOpen, weightKg);
  const [rows, done] = await Promise.all([
    prisma.homeSection.findMany({
      where: { place, status: 'published' },
      orderBy: [{ workoutsOrder: 'asc' }, { slug: 'asc' }],
      include: {
        workouts: {
          where: { status: 'published' }, orderBy: { position: 'asc' },
          include: { _count: { select: { items: true } }, items: { select: { exercise: { select: { id: true, tags: true } } } } },
        },
      },
    }),
    doneToday(userId),
  ]);
  const cards: HomeSectionCard[] = [];
  for (const row of rows) {
    const title = textPair(row.title, row.slug);
    const focus = row.focus?.trim() || '';
    if (!title || !focus || row.workouts.length === 0) continue;
    const access = row.access === 'free' ? 'free' as const : 'premium' as const;
    const workouts: HomeSectionWorkout[] = [];
    const metas: SectionWorkoutMeta[] = [];
    for (const workout of row.workouts) {
      const workoutTitle = textPair(workout.title, row.slug);
      if (!workoutTitle) continue;
      const mode = workout.mode === 'curated' ? 'curated' as const : 'auto' as const;
      const workoutFocus = workoutFocusFromMuscles(mode, focus, row.muscles, workout.muscles);
      workouts.push({
        id: workout.id, title: workoutTitle, img: workout.imageUrl?.trim() || '', pos: workout.imagePos || '50% 40%',
        minutes: workout.minutes, mode, itemCount: mode === 'curated' ? workout._count.items : 0, focus: workoutFocus,
      });
      metas.push({
        minutes: workout.minutes, mode, focus: workoutFocus,
        exercises: workout.items.map(item => ({ id: item.exercise.id, tags: tagsOf(item.exercise.tags) })),
      });
    }
    if (!workouts.length) continue;
    cards.push({
      id: row.id, slug: row.slug, title, focus, area: areaForFocus(focus),
      todayImg: row.todayImageUrl?.trim() || '', todayPos: row.todayImagePos || '50% 40%', todayMinutes: row.todayMinutes,
      showOnToday: row.showOnToday, showOnWorkouts: true,
      workoutsOrder: row.workoutsOrder, todayOrder: row.todayOrder, access,
      locked: collectionLocked(access, focus, groupsOpen),
      todayWorkoutId: pickTodayWorkout(workouts, done),
      workouts, ...sectionMeta(metas, weightKg),
    });
  }
  return cards;
}

/** A published workout in a published section. Drafts are not visible to a member. */
export async function loadPublishedHomeWorkout(id: string) {
  const workout = await prisma.homeWorkout.findUnique({
    where: { id },
    include: { section: true, items: { orderBy: { position: 'asc' }, include: { exercise: true, catalogVideo: true } } },
  });
  if (!workout || workout.status !== 'published' || workout.section.status !== 'published') throw new ApiError(404, 'NOT_FOUND');
  return workout;
}
