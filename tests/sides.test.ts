import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { orderedSets } from '../src/shared/workout-sequence';
import { secondsFor } from '../src/shared/plan';
import { workSecondsFor } from '../src/shared/workout-timing';
import { mirrorsSides, mirroredVideo, switchesSideNext, SIDE_SWITCH_SECONDS, ONE_SIDED_CLIPS } from '../src/shared/sides';
import { playbackSource } from '../src/shared/video-source';
import { existsSync } from 'node:fs';
import { availableAt, hasCollectionVideo, HOME_VIDEO_IDS } from '../src/shared/exercise-place';
import { checkPlan, compactCatalog } from '../src/server/ai-plan';
import { saveIntake } from '../src/server/intake';
import { getPlan } from '../src/server/plan';
import { createTraining } from '../src/server/training';
import { logSet } from '../src/server/services';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const prefix = `sides-${Date.now()}`;
afterAll(async () => { await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); });
const NEW = ['vid-front-kicks', 'vid-heel-digs', 'vid-side-steps', 'vid-side-crunch', 'vid-v-step'];

test('new owner clips are real Home moves with video, poster and Myanmar name; one-sided clips are flagged per side', async () => {
  const rows = await prisma.exercise.findMany({ where: { id: { in: [...NEW, 'vid-knee-to-elbow', ...ONE_SIDED_CLIPS] } }, include: { translations: true } });
  for (const id of [...NEW, 'vid-knee-to-elbow']) {
    const e = rows.find(r => r.id === id)!; expect(e, id).toBeTruthy();
    const x = { id, equipment: e.equipment as string[], videoUrl: e.videoUrl };
    expect(availableAt(x, 'home') && hasCollectionVideo(x), id).toBe(true);
    expect(e.videoUrl).toBe(`/media/video/${id}.mp4`); expect(e.thumbnailUrl).toBe(`/media/poster/${id}.webp`);
    expect(e.translations.some(t => t.locale === 'my-MM' && t.name.length > 3), id).toBe(true);
    expect((HOME_VIDEO_IDS as readonly string[]).includes(id)).toBe(true);
  }
  for (const id of ONE_SIDED_CLIPS) expect((rows.find(r => r.id === id)!.guidance as { perSide?: boolean }).perSide, id).toBe(true);
  for (const id of ['vid-front-kicks', 'vid-side-steps', 'vid-side-crunch', 'vid-v-step']) expect(mirrorsSides(id), id).toBe(false);
  expect(mirrorsSides('vid-shadow-boxing')).toBe(true); // filmed in one stance the whole clip
});

test('2026-11-15 owner clips are two-sided Home moves; every one-sided clip has a flipped second-side file', async () => {
  const ids = ['vid-cross-jacks', 'vid-fast-feet', 'vid-forearm-plank', 'vid-half-squat-arm-swing', 'vid-jogging-in-place', 'vid-knee-lift-kick', 'vid-knee-lift-arm-pull', 'vid-lateral-shuffle', 'vid-power-march', 'vid-standing-bicycle-crunch', 'vid-toe-touches', 'vid-step-jacks'];
  const rows = await prisma.exercise.findMany({ where: { id: { in: [...ids, ...ONE_SIDED_CLIPS] } }, include: { translations: true } });
  for (const id of ids) {
    const e = rows.find(r => r.id === id)!; expect(e, id).toBeTruthy();
    expect(availableAt({ id, equipment: e.equipment as string[], videoUrl: e.videoUrl }, 'home'), id).toBe(true);
    expect(e.thumbnailUrl).toBe(`/media/poster/${id}.webp`); expect(mirrorsSides(id), id).toBe(false);
    expect(e.translations.some(t => t.locale === 'my-MM' && t.name.length > 3), id).toBe(true);
    expect(existsSync(`public/media/video/${id}.mp4`) && existsSync(`public/media/video/mobile/${id}.mp4`) && existsSync(`public/media/poster/${id}.webp`), id).toBe(true);
  }
  for (const id of ONE_SIDED_CLIPS) {
    const e = rows.find(r => r.id === id)!; const flipped = mirroredVideo(e.videoUrl);
    expect(flipped, id).toBe(e.videoUrl!.replace('/media/video/', '/media/video/mirror/'));
    expect(existsSync(`public${flipped}`), id).toBe(true);
    const mobile = playbackSource(e.videoUrl, true)!;
    if (mobile !== e.videoUrl) expect(existsSync(`public${mirroredVideo(mobile)}`), id).toBe(true);
  }
  expect(mirroredVideo('/media/video/vid-v-step.mp4')).toBeUndefined();
});

test('timed one-sided moves run side 1 then side 2 back to back in a circuit, with a short switch', () => {
  const rows = [{ exerciseId: 'vid-heel-digs', sets: 4 }, { exerciseId: 'vid-side-steps', sets: 2 }];
  expect(orderedSets(rows, true).map(s => `${s.row.exerciseId}:${s.setIndex}`)).toEqual(['vid-heel-digs:0', 'vid-heel-digs:1', 'vid-side-steps:0', 'vid-heel-digs:2', 'vid-heel-digs:3', 'vid-side-steps:1']);
  expect(switchesSideNext('vid-heel-digs', 0, 'vid-heel-digs')).toBe(true);
  expect(switchesSideNext('vid-heel-digs', 1, 'vid-heel-digs')).toBe(false);
  expect(switchesSideNext('vid-side-steps', 0, 'vid-side-steps')).toBe(false);
  // 30 s left + 5 s switch + 30 s right, one round: 10 s lead-in + 65 s
  expect(secondsFor([{ id: 'vid-heel-digs', sets: 1, target: 30, unit: 'seconds', rest: 20, perSide: true }])).toBe(10 + 30 + SIDE_SWITCH_SECONDS + 30);
});

test('work time follows intensity: hard shorter, light longer, one-sided per side', () => {
  expect(workSecondsFor('vid-mountain-climbers', 40, ['jumping'])).toBe(30);
  expect(workSecondsFor('vid-side-steps', 40, ['warmup'])).toBe(50);
  expect(workSecondsFor('vid-side-crunch', 40, [])).toBe(40);
  expect(workSecondsFor('vid-heel-digs', 40, ['warmup'], true)).toBe(30); // 50 * 0.6
  expect(workSecondsFor('vid-knee-to-elbow', 20, ['warmup'], true)).toBe(15);
});

test('LLM catalogue explains sides and intensity; thin check keeps per-side only for one-sided clips', async () => {
  const catalog = compactCatalog(await prisma.exercise.findMany());
  const heel = catalog.find(c => c.id === 'vid-heel-digs')!, lunge = catalog.find(c => c.id === 'vid-reverse-lunge')!;
  expect(heel).toMatchObject({ oneSidedVideo: true, perSide: true, intensity: 'light', video: true });
  expect(lunge.oneSidedVideo).toBe(false);
  expect(catalog.find(c => c.id === 'vid-mountain-climbers')!.intensity).toBe('hard');
  const ids = ['vid-heel-digs', 'vid-reverse-lunge', 'vid-side-steps', 'vid-v-step', 'vid-front-kicks', 'vid-side-crunch', 'vid-knee-to-elbow', 'curated-squat', 'vid-sumo-squat', 'vid-arm-circles'];
  const day = { focus: 'full', blocks: [{ rounds: 3, restBetweenRoundsSec: 30, exercises: ids.map(id => ({ id, workSec: 45, restAfterSec: 15 })) }] };
  const { plan, problems } = checkPlan({ rationale: 'x', days: [day] }, { days: 1, minutes: 30, location: 'home', catalog, health: [], protectedTags: new Set() });
  const ex = plan.days[0].blocks[0].exercises;
  expect(ex).toHaveLength(10);
  expect(ex.find(e => e.id === 'vid-heel-digs')!.perSide).toBe(true);
  expect(ex.find(e => e.id === 'vid-reverse-lunge')!.perSide).toBe(false);
  // only the muscle-group rule speaks: this full day has no chest / back move (owner rule 2026-12-04)
  expect(problems.filter(p => !/has no (chest|back) move; add one/.test(p))).toEqual([]); expect(problems.some(p => p.includes('has no chest move'))).toBe(true);
  // a rep-tracked move at Home becomes timed (Home days are circuits), per side when its clip is one-sided
  const home = checkPlan({ rationale: 'x', days: [{ focus: 'full', blocks: [{ rounds: 2, exercises: [{ id: 'curated-knee-push', reps: 12, restAfterSec: 15 }, { id: 'curated-bird-dog', reps: 10, restAfterSec: 15 }, { id: 'vid-v-step', workSec: 45, restAfterSec: 15 }, { id: 'vid-side-steps', workSec: 45, restAfterSec: 15 }, { id: 'vid-sumo-squat', workSec: 40, restAfterSec: 15 }, { id: 'curated-squat', workSec: 40, restAfterSec: 15 }] }] }] }, { days: 1, minutes: 10, location: 'home', catalog, health: [], protectedTags: new Set() });
  const hx = home.plan.days[0].blocks[0].exercises;
  expect(hx.find(e => e.id === 'curated-knee-push')).toMatchObject({ workSec: 36, perSide: false });
  expect(hx.find(e => e.id === 'curated-bird-dog')).toMatchObject({ workSec: 30, perSide: true });
  expect(hx.every(e => e.reps === undefined)).toBe(true);
});

test('rule plan at Home: per side only for one-sided clips; a heel-digs day starts with even sets; odd sets are refused', async () => {
  const id = `${prefix}-u`; await prisma.user.create({ data: { id, name: 'S', email: `${id}@example.test` } });
  await saveIntake(id, { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 30, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false });
  const plan = await getPlan(id, 'home');
  for (const d of plan.days) for (const i of d.items) expect(i.perSide, i.id).toBe(mirrorsSides(i.id));
  await expect(createTraining(id, 'free', { name: 'Odd sets', location: 'home', exercises: [{ exerciseId: 'vid-heel-digs', sets: 3, reps: 30, restSeconds: 15, targetKg: 0, timed: true }] })).rejects.toMatchObject({ code: 'INVALID_SET' });
  const ok = await createTraining(id, 'free', { name: 'Heel digs', location: 'home', exercises: [{ exerciseId: 'vid-heel-digs', sets: 4, reps: 30, restSeconds: 15, targetKg: 0, timed: true }, { exerciseId: 'vid-v-step', sets: 2, reps: 45, restSeconds: 15, targetKg: 0, timed: true }] });
  expect(ok.prescriptions.map(p => `${p.exerciseId}x${p.sets}`)).toEqual(['vid-heel-digs x4'.replace(' ', ''), 'vid-v-stepx2']);
  // side 1 is logged with the short switch rest before side 2
  const logged = await logSet(id, ok.id, { exerciseId: 'vid-heel-digs', setIndex: 0, reps: 0, weight: 0, unit: 'kg', restSeconds: SIDE_SWITCH_SECONDS, seconds: 30 });
  expect(logged).toBeTruthy();
});
