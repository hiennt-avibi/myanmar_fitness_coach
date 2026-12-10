import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { deleteProgramme, listProgrammes, MAX_PROGRAMMES, saveProgramme } from '../src/server/programmes';
import { plansForUser } from '../src/server/services';
import { activeCatalog } from '../src/server/catalog';

// DEV-PER-10: Build a workout > Save as programme creates an owner-scoped programme that My programmes lists.
const prefix = `programme-${Date.now()}`;
afterAll(async () => { await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); });
const user = async (name: string) => { const id = `${prefix}-${name}`; await prisma.user.create({ data: { id, name, email: `${id}@example.test` } }); return id; };

test('a saved programme is listed for its owner only, keeps edited sets, reps and weight, and is not an active plan', async () => {
  const [a, b] = [await user('a'), await user('b')];
  const [e1, e2] = await prisma.exercise.findMany({ where: activeCatalog, take: 2, orderBy: { id: 'asc' } });
  const saved = await saveProgramme(a, { name: '  Morning routine  ', exercises: [
    { exerciseId: e1.id, sets: 4, reps: 8, targetKg: 14 }, { exerciseId: e2.id, sets: 3, reps: 12, restSeconds: 45, targetKg: 0 }] });
  expect(saved).toMatchObject({ name: 'Morning routine', exerciseCount: 2 });
  const list = await listProgrammes(a);
  expect(list).toHaveLength(1);
  expect(list[0].exercises).toEqual([{ exerciseId: e1.id, sets: 4, reps: 8, restSeconds: 60, targetKg: 14 }, { exerciseId: e2.id, sets: 3, reps: 12, restSeconds: 45, targetKg: 0 }]);
  expect(await listProgrammes(b)).toEqual([]);
  expect(await plansForUser(a)).toHaveLength(0); // never an active plan: it must not change today's mission
  await expect(deleteProgramme(b, { id: saved.id })).rejects.toMatchObject({ status: 404 });
  expect(await listProgrammes(a)).toHaveLength(1);
  await deleteProgramme(a, { id: saved.id });
  expect(await listProgrammes(a)).toEqual([]);
});

test('invalid programmes are rejected before anything is stored; a request userId is never trusted', async () => {
  const a = await user('invalid'), [e1, e2] = await prisma.exercise.findMany({ where: activeCatalog, take: 2, orderBy: { id: 'asc' } });
  const ok = { exerciseId: e1.id, sets: 3, reps: 10, targetKg: 0 };
  await expect(saveProgramme(a, { name: 'x', exercises: [ok] })).rejects.toThrow(); // name too short
  await expect(saveProgramme(a, { name: 'Empty', exercises: [] })).rejects.toThrow(); // Add at least one exercise
  await expect(saveProgramme(a, { name: 'Zero', exercises: [{ ...ok, sets: 0 }] })).rejects.toThrow();
  await expect(saveProgramme(a, { name: 'Many', exercises: [{ ...ok, reps: 999 }] })).rejects.toThrow();
  await expect(saveProgramme(a, { name: 'Heavy', exercises: [{ ...ok, targetKg: 500 }] })).rejects.toThrow();
  await expect(saveProgramme(a, { name: 'Twice', exercises: [ok, ok] })).rejects.toThrow();
  await expect(saveProgramme(a, { name: 'Unknown', exercises: [{ ...ok, exerciseId: 'no-such-move' }] })).rejects.toMatchObject({ code: 'UNKNOWN_EXERCISE' });
  await expect(saveProgramme(a, { name: 'Other', userId: 'someone-else', exercises: [ok] })).rejects.toThrow();
  expect(await listProgrammes(a)).toEqual([]);
  expect(e2).toBeTruthy();
});

test('one account keeps at most the allowed number of programmes', async () => {
  const a = await user('limit'), e = await prisma.exercise.findFirstOrThrow({ where: activeCatalog, orderBy: { id: 'asc' } });
  for (let i = 0; i < MAX_PROGRAMMES; i++) await saveProgramme(a, { name: `Routine ${i}`, exercises: [{ exerciseId: e.id, sets: 3, reps: 10, targetKg: 0 }] });
  await expect(saveProgramme(a, { name: 'One more', exercises: [{ exerciseId: e.id, sets: 3, reps: 10, targetKg: 0 }] })).rejects.toMatchObject({ code: 'TOO_MANY_PROGRAMMES' });
  expect(await listProgrammes(a)).toHaveLength(MAX_PROGRAMMES);
});
