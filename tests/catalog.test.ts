import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { prisma } from '../src/shared/lib/prisma';
import { activeCatalog, archiveCatalogVideo, saveCatalogExercise, deleteCatalogVideo, saveCatalogVideo, saveTrainer } from '../src/server/catalog';
import { createPlan, exerciseList, startSession } from '../src/server/services';
import { compactCatalog } from '../src/server/ai-plan';
import { availableAt, hasCollectionVideo } from '../src/shared/exercise-place';
import { serveMedia, uploadMedia } from '../src/server/catalog-media';
import { GET, POST } from '../src/app/api/admin/[...path]/route';
import { createTraining } from '../src/server/training';

const exercises: string[] = [], trainers: string[] = [];
let directory: string;
const metadata = { name: 'Local catalog review', primaryMuscles: ['chest'], equipment: ['body weight'], places: ['home'] };
async function exercise() { const row = await saveCatalogExercise(metadata); exercises.push(row.id); return row; }
const video = (exerciseId: string, extra = {}) => ({ exerciseId, title: 'Review video', url: '/media/video/vid-arm-circles.mp4', status: 'published', rightsConfirmed: true, ...extra });
beforeAll(async () => {
  await mkdir(path.resolve('output'), { recursive: true });
  directory = await mkdtemp(path.resolve('output/catalog-media-'));
  vi.stubEnv('MEDIA_STORAGE_DIR', directory);
});
afterAll(async () => {
  await prisma.catalogVideo.deleteMany({ where: { exerciseId: { in: exercises } } });
  await prisma.exercise.deleteMany({ where: { id: { in: exercises } } });
  await prisma.trainer.deleteMany({ where: { id: { in: trainers } } });
  if (directory.startsWith(path.resolve('output') + path.sep)) await rm(directory, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

test('draft → publish → archive → restore reaches the app and LLM without deploying', async () => {
  const e = await exercise();
  const first = await saveCatalogVideo(video(e.id, { status: 'draft', rightsConfirmed: false }));
  expect((await exerciseList()).some(row => row.id === e.id)).toBe(false);
  await expect(saveCatalogVideo(video(e.id, { id: first.id, rightsConfirmed: false }))).rejects.toMatchObject({ code: 'RIGHTS_REQUIRED' });
  await saveCatalogVideo(video(e.id, { id: first.id }));
  const row = (await exerciseList()).find(row => row.id === e.id)!;
  expect(row.videoUrl).toBe('/media/video/vid-arm-circles.mp4');
  expect(row.catalogVideos[0].trainerId).toBeNull();
  expect(row.tracking).toBe('timed');
  expect(hasCollectionVideo({ ...row, equipment: row.equipment as string[] })).toBe(true);
  expect(availableAt({ ...row, equipment: row.equipment as string[] }, 'home')).toBe(true);
  expect(compactCatalog([row])[0]).toMatchObject({ video: true, place: ['home'] });
  await archiveCatalogVideo({ id: first.id });
  expect((await prisma.exercise.findMany({ where: activeCatalog })).some(row => row.id === e.id)).toBe(false);
  expect(await prisma.exercise.findUnique({ where: { id: e.id } })).toMatchObject({ videoUrl: null });
  expect(await prisma.catalogVideo.findUnique({ where: { id: first.id } })).not.toBeNull();
  await expect(createTraining('catalog-local-missing-user', 'free', { name: 'Archived test', exercises: [{ exerciseId: e.id, sets: 1, reps: 10, restSeconds: 30, targetKg: 0 }] })).rejects.toMatchObject({ code: 'UNKNOWN_EXERCISE' });
  await saveCatalogVideo(video(e.id, { id: first.id }));
  expect((await exerciseList()).some(row => row.id === e.id)).toBe(true);
});

test('draft does not replace published media; archiving latest falls back to another published take', async () => {
  const e = await exercise();
  const first = await saveCatalogVideo(video(e.id));
  const draft = await saveCatalogVideo(video(e.id, { url: '/media/video/other.mp4', status: 'draft' }));
  expect((await prisma.exercise.findUniqueOrThrow({ where: { id: e.id } })).videoUrl).toBe(first.url);
  await saveCatalogVideo(video(e.id, { id: draft.id, url: '/media/video/other.mp4' }));
  expect((await prisma.exercise.findUniqueOrThrow({ where: { id: e.id } })).videoUrl).toBe(draft.url);
  await archiveCatalogVideo({ id: draft.id });
  expect((await prisma.exercise.findUniqueOrThrow({ where: { id: e.id } })).videoUrl).toBe(first.url);
});

test('shared inventory can later be assigned a PT without duplicating video or exercise', async () => {
  const e = await exercise(), clip = await saveCatalogVideo(video(e.id));
  const pt = await saveTrainer({ name: 'Local reviewer', bio: 'QA fixture' }); trainers.push(pt.id);
  await saveCatalogVideo(video(e.id, { id: clip.id, trainerId: pt.id }));
  expect(await prisma.catalogVideo.count({ where: { exerciseId: e.id } })).toBe(1);
  await saveTrainer({ id: pt.id, name: pt.name, active: false });
  await expect(saveCatalogVideo(video(e.id, { id: clip.id, trainerId: pt.id }))).rejects.toMatchObject({ code: 'TRAINER_UNAVAILABLE' });
  await saveCatalogVideo(video(e.id, { id: clip.id, trainerId: null }));
});

test('CMS endpoints reject unauthenticated reads/writes and cross-origin uploads', async () => {
  vi.stubEnv('BETTER_AUTH_URL','http://localhost:3000');
  const context = { params: Promise.resolve({ path: ['catalog'] }) };
  expect((await GET(new Request('http://localhost:3000/api/admin/catalog'), context)).status).toBe(401);
  expect((await POST(new Request('http://localhost:3000/api/admin/catalog/save', { method: 'POST', headers: { origin: 'http://localhost:3000' }, body: '{}' }), { params: Promise.resolve({ path: ['catalog','save'] }) })).status).toBe(401);
  expect((await POST(new Request('http://localhost:3000/api/admin/media/upload', { method: 'POST', headers: { origin: 'https://other.example' }, body: 'not media' }), { params: Promise.resolve({ path: ['media','upload'] }) })).status).toBe(403);
});

test('uploads are signature-checked, streamed to generated paths and seekable with ranges', async () => {
  const bytes = Buffer.alloc(64); bytes.write('ftyp',4);
  const result = await uploadMedia(new Request('http://localhost/api/admin/media/upload', { method: 'POST', headers: { 'content-type': 'video/mp4' }, body: bytes }));
  const filename = result.url.split('/').pop()!;
  const response = await serveMedia(new Request('http://localhost'+result.url, { headers: { range: 'bytes=4-7' } }), filename);
  expect(response.status).toBe(206); expect(await response.text()).toBe('ftyp');
  expect(response.headers.get('content-range')).toBe('bytes 4-7/64');
  expect((await serveMedia(new Request('http://localhost'+result.url, { headers: { range: 'bytes=100-200' } }),filename)).status).toBe(416);
  expect((await serveMedia(new Request('http://localhost/x'),'../secret.mp4')).status).toBe(404);
  await expect(uploadMedia(new Request('http://localhost/upload', { method: 'POST', headers: { 'content-type': 'video/mp4' }, body: '<script>fake video</script>' }))).rejects.toMatchObject({ code: 'UNSUPPORTED_MEDIA' });
  await expect(uploadMedia(new Request('http://localhost/upload', { method: 'POST', headers: { 'content-type': 'video/mp4', 'content-length': '200000000' }, body: bytes }))).rejects.toMatchObject({ code: 'MEDIA_TOO_LARGE' });
  expect((await readdir(directory)).filter(name => name.endsWith('.part'))).toHaveLength(0);
});

test('catalog metadata and URLs reject unsupported fields and protocols', async () => {
  const e = await exercise();
  await expect(saveCatalogVideo(video(e.id, { url: 'javascript:alert(1)' }))).rejects.toThrow();
  await expect(saveCatalogVideo(video(e.id, { exerciseId: 'unknown' }))).rejects.toMatchObject({ code: 'UNKNOWN_EXERCISE' });
  await expect(saveCatalogExercise({ ...metadata, equipment: ['barbell'] })).rejects.toMatchObject({ code: 'HOME_EQUIPMENT_ONLY' });
});

test('release seed preserves a CMS-managed published recording', async () => {
  const original = await prisma.exercise.findUniqueOrThrow({ where: { id: 'vid-arm-circles' } });
  const clip = await saveCatalogVideo(video(original.id, { url: '/media/video/catalog-seed-review.mp4' }));
  try {
    await promisify(execFile)(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'prisma/seed.ts'], { env: process.env, timeout: 60000 });
    expect(await prisma.exercise.findUniqueOrThrow({ where: { id: original.id } })).toMatchObject({ cmsManaged: true, videoUrl: clip.url });
  } finally {
    await prisma.catalogVideo.delete({ where: { id: clip.id } });
    await prisma.exercise.update({ where: { id: original.id }, data: { cmsManaged: original.cmsManaged, videoUrl: original.videoUrl, thumbnailUrl: original.thumbnailUrl, mediaType: original.mediaType, mediaStatus: original.mediaStatus, mediaSource: original.mediaSource, mediaLicenseStatus: original.mediaLicenseStatus } });
  }
}, 60000); // runs the full seed in a child process (its own 60 s limit); the 5 s default is too short on slower hosts

test('an archived recording cannot start through an older saved plan; its references remain intact', async () => {
  const e = await exercise(), clip = await saveCatalogVideo(video(e.id)), userId = `catalog-session-${Date.now()}`;
  await prisma.user.create({ data: { id: userId, name: 'Local QA', email: `${userId}@example.test` } });
  try {
    const plan = await createPlan(userId, { name: 'Local saved plan', goal: 'general_fitness', weeks: 1, days: [{ name: 'Day 1', week: 1, weekday: 0, exercises: [{ exerciseId: e.id, sets: 1, reps: 10, restSeconds: 30, targetKg: 0 }] }] });
    await archiveCatalogVideo({ id: clip.id });
    await expect(startSession(userId, plan.days[0].id)).rejects.toMatchObject({ code: 'UNKNOWN_EXERCISE' });
    expect(await prisma.planExercise.count({ where: { exerciseId: e.id } })).toBe(1);
  } finally { await prisma.user.delete({ where: { id: userId } }); }
});

test('muscles set in the video editor update the exercise; delete is permanent, falls back and removes the unused upload', async () => {
  const e = await exercise();
  await saveCatalogVideo(video(e.id, { primaryMuscles: ['triceps', 'chest', 'triceps'] }));
  expect((await prisma.exercise.findUniqueOrThrow({ where: { id: e.id } })).primaryMuscles).toEqual(['triceps', 'chest']);
  await expect(saveCatalogVideo(video(e.id, { primaryMuscles: ['wings'] }))).rejects.toThrow();
  await expect(saveCatalogVideo(video(e.id, { primaryMuscles: [] }))).rejects.toThrow();

  const bytes = Buffer.alloc(64); bytes.write('ftyp', 4);
  const up = await uploadMedia(new Request('http://localhost/api/admin/media/upload', { method: 'POST', headers: { 'content-type': 'video/mp4' }, body: bytes }));
  const older = await saveCatalogVideo(video(e.id));
  const newest = await saveCatalogVideo(video(e.id, { url: up.url }));
  expect((await prisma.exercise.findUniqueOrThrow({ where: { id: e.id } })).videoUrl).toBe(up.url);
  await expect(deleteCatalogVideo({ id: newest.id })).rejects.toThrow();
  await deleteCatalogVideo({ id: newest.id, confirm: true });
  expect(await prisma.catalogVideo.count({ where: { id: newest.id } })).toBe(0);
  expect((await prisma.exercise.findUniqueOrThrow({ where: { id: e.id } })).videoUrl).toBe(older.url);
  expect(await readdir(directory)).not.toContain(up.url.split('/').pop());
  await expect(deleteCatalogVideo({ id: newest.id, confirm: true })).rejects.toMatchObject({ code: 'NOT_FOUND' });
});

const at = (e: { id: string; equipment: unknown; tags: unknown }, l: 'home' | 'gym') => availableAt({ id: e.id, equipment: e.equipment as string[], tags: e.tags }, l);
test('CMS place checklist: home, gym or both; home allows band/dumbbell; editing a seed move keeps other tags and survives seeds', async () => {
  const both = await saveCatalogExercise({ ...metadata, places: ['home', 'gym'] }); exercises.push(both.id);
  expect(at(both, 'home')).toBe(true); expect(at(both, 'gym')).toBe(true);
  const bells = await saveCatalogExercise({ ...metadata, equipment: ['dumbbell', 'band'] }); exercises.push(bells.id);
  expect(at(bells, 'home')).toBe(true); expect(at(bells, 'gym')).toBe(false);
  await expect(saveCatalogExercise({ ...metadata, places: [] })).rejects.toThrow();
  await expect(saveCatalogExercise({ ...metadata, places: ['home', 'gym'], equipment: ['machine'] })).rejects.toMatchObject({ code: 'HOME_EQUIPMENT_ONLY' });

  const original = await prisma.exercise.findUniqueOrThrow({ where: { id: 'curated-squat' } });
  try {
    const edited = await saveCatalogExercise({ ...metadata, id: original.id, name: original.name, places: ['home', 'gym'], primaryMuscles: ['quadriceps', 'gluteal'] });
    expect(edited.cmsManaged).toBe(true); expect(edited.instructions).toBe(original.instructions);
    expect(edited.tags).toEqual(expect.arrayContaining(['catalog:home', 'catalog:gym', ...(original.tags as string[]).filter(t => !t.startsWith('catalog:'))]));
    expect(edited).toMatchObject({ difficulty: original.difficulty, tracking: original.tracking });
    const flagged = await saveCatalogExercise({ ...metadata, id: original.id, name: original.name, places: ['home'], primaryMuscles: ['quadriceps'], tags: ['jumping', 'cardio'] });
    expect(flagged.tags).toEqual(expect.arrayContaining(['jumping', 'cardio', ...(original.tags as string[]).filter(t => !t.startsWith('catalog:'))]));
    const cleared = await saveCatalogExercise({ ...metadata, id: original.id, name: original.name, places: ['home'], primaryMuscles: ['quadriceps'], tags: [] });
    expect(cleared.tags).not.toContain('cardio'); expect(cleared.tags).toEqual(expect.arrayContaining((original.tags as string[]).filter(t => !t.startsWith('catalog:') && t !== 'jumping' && t !== 'cardio')));
    await expect(saveCatalogExercise({ ...metadata, tags: ['knee-loaded'] })).rejects.toThrow();
    expect(at(edited, 'gym')).toBe(true);
    await expect(saveCatalogExercise({ ...metadata, id: 'no-such-move' })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  } finally {
    await prisma.exercise.update({ where: { id: original.id }, data: { name: original.name, instructions: original.instructions, muscles: original.muscles ?? [], primaryMuscles: original.primaryMuscles ?? [], equipment: original.equipment ?? [], difficulty: original.difficulty, tracking: original.tracking, tags: original.tags ?? [], guidance: original.guidance ?? {}, cmsManaged: original.cmsManaged } });
  }
});

test('video trim: saved on the clip, copied to the exercise on publish, cleared with "use whole video", too-short windows refused', async () => {
  const e = await exercise();
  const v = await saveCatalogVideo(video(e.id, { trimStart: 1, trimEnd: 9 }));
  expect(v).toMatchObject({ trimStart: 1, trimEnd: 9 });
  expect(await prisma.exercise.findUnique({ where: { id: e.id }, select: { videoTrimStart: true, videoTrimEnd: true } })).toEqual({ videoTrimStart: 1, videoTrimEnd: 9 });
  await expect(saveCatalogVideo(video(e.id, { id: v.id, trimStart: 4, trimEnd: 4.5 }))).rejects.toThrow();
  await saveCatalogVideo(video(e.id, { id: v.id, trimStart: null, trimEnd: null }));
  expect(await prisma.exercise.findUnique({ where: { id: e.id }, select: { videoTrimStart: true, videoTrimEnd: true } })).toEqual({ videoTrimStart: null, videoTrimEnd: null });
});
