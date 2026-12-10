import { afterAll, beforeAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { effectivePlace, enabledPlaces } from '../src/shared/training-modes';
import { trainingModes, saveTrainingModes, requireTrainingPlace, modeExerciseFilter } from '../src/server/training-modes';
import { previewQuickWorkout } from '../src/server/quick-workout';
import { createTraining } from '../src/server/training';

let original: { home: boolean; gym: boolean };
beforeAll(async () => { original = await trainingModes(); });
afterAll(async () => { await saveTrainingModes(original); await prisma.$disconnect(); });

test('both enabled by default; stale preferences use the enabled place', () => {
  expect(enabledPlaces()).toEqual(['home', 'gym']);
  expect(effectivePlace('gym', { home: true, gym: false })).toBe('home');
  expect(effectivePlace('home', { home: false, gym: true })).toBe('gym');
});
test('CMS rejects no modes and invalid inputs without changing settings', async () => {
  await expect(saveTrainingModes({home:false,gym:false})).rejects.toMatchObject({code:'TRAINING_MODE_REQUIRED'});
  await expect(saveTrainingModes({home:'true',gym:false})).rejects.toThrow();
  expect(await trainingModes()).toEqual(original);
});
test('home-only persists, filters gym moves and rejects direct gym starts/previews', async () => {
  expect(await saveTrainingModes({home:true,gym:false})).toEqual({home:true,gym:false});
  expect(await trainingModes()).toEqual({home:true,gym:false});
  await expect(requireTrainingPlace('home')).resolves.toBeUndefined();
  await expect(requireTrainingPlace('gym')).rejects.toMatchObject({code:'TRAINING_MODE_DISABLED'});
  await expect(previewQuickWorkout('not-a-user',{focus:'all',minutes:20,location:'gym'})).rejects.toMatchObject({code:'TRAINING_MODE_DISABLED'});
  const allowed = await modeExerciseFilter();
  expect(allowed({id:'curated-squat',equipment:['body weight']})).toBe(true);
  expect(allowed({id:'gym-leg-press',equipment:['machine']})).toBe(false);
  await expect(createTraining('not-a-user','free',{name:'Gym bypass',location:'home',exercises:[{exerciseId:'gym-leg-press',sets:1,reps:10,restSeconds:45}]})).rejects.toMatchObject({code:'TRAINING_MODE_DISABLED'});
});
test('gym-only rejects home, restoring both reopens both', async () => {
  await saveTrainingModes({home:false,gym:true});
  await expect(requireTrainingPlace('home')).rejects.toMatchObject({code:'TRAINING_MODE_DISABLED'});
  const allowed = await modeExerciseFilter();
  expect(allowed({id:'curated-squat',equipment:['body weight']})).toBe(false);
  await saveTrainingModes({home:true,gym:true});
  await expect(requireTrainingPlace('home')).resolves.toBeUndefined();
  await expect(requireTrainingPlace('gym')).resolves.toBeUndefined();
});
