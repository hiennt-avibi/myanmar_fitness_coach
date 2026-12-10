import { expect, test } from 'vitest';
import { fromKg, nameValid, newRow, rowErrors, rowsValid, starterRows, toKg, toRequestRows } from '../src/shared/build-workout';
import { programmeInput } from '../src/server/programmes';
import { buildUi } from '../src/locales/build-ui';

// DEV-PER-09 / DEV-PER-10: Build a workout rows (editable Sets / Reps / weight, Remove) and the Save as programme payload.
test('starter cards follow the demo (Goblet squat 3/10/12 kg, Push-up 3/12/0 kg) only with moves the catalogue has', () => {
  const both = starterRows([{ id: 'a', name: 'Push-up — ဒိုက်ထိုး' }, { id: 'b', name: 'Goblet squat' }, { id: 'c', name: 'Wall push up' }]);
  expect(both).toEqual([{ exerciseId: 'b', sets: '3', reps: '10', weight: '12' }, { exerciseId: 'a', sets: '3', reps: '12', weight: '0' }]);
  expect(starterRows([{ id: 'c', name: 'Wall push up' }])).toEqual([]); // nothing is invented
  expect(starterRows([{ id: 'b', name: 'Goblet squat' }], 'lb')[0].weight).toBe('26.5');
});

test('edited values are validated; Remove of every card leaves nothing to start or save', () => {
  const row = { exerciseId: 'b', sets: '4', reps: '8', weight: '14' };
  expect(rowErrors(row, 'kg')).toEqual({});
  expect(rowErrors({ ...row, sets: '0' }, 'kg')).toEqual({ sets: true });
  expect(rowErrors({ ...row, sets: '9' }, 'kg')).toEqual({ sets: true });
  expect(rowErrors({ ...row, reps: '' }, 'kg')).toEqual({ reps: true });
  expect(rowErrors({ ...row, reps: '999' }, 'kg')).toEqual({ reps: true });
  expect(rowErrors({ ...row, sets: '2.5' }, 'kg')).toEqual({ sets: true });
  expect(rowErrors({ ...row, weight: '12,5' }, 'kg')).toEqual({});
  expect(rowErrors({ ...row, weight: '401' }, 'kg')).toEqual({ weight: true });
  expect(rowErrors({ ...row, weight: '401' }, 'lb')).toEqual({});
  expect(rowsValid([row], 'kg')).toBe(true);
  expect(rowsValid([], 'kg')).toBe(false);
  expect(rowsValid([row, { ...row, exerciseId: 'c', sets: 'x' }], 'kg')).toBe(false);
  expect(nameValid('Morning routine')).toBe(true);
  expect(nameValid(' a ')).toBe(false);
  expect(newRow('z')).toEqual({ exerciseId: 'z', sets: '3', reps: '10', weight: '0' });
});

test('the request rows are what the server accepts, with weight stored in kg', () => {
  const rows = [{ exerciseId: 'b', sets: '4', reps: '8', weight: '14' }, { exerciseId: 'a', sets: '3', reps: '12', weight: '0' }];
  const payload = toRequestRows(rows, 'kg');
  expect(payload[0]).toEqual({ exerciseId: 'b', sets: 4, reps: 8, restSeconds: 60, targetKg: 14 });
  expect(programmeInput.parse({ name: 'Morning routine', exercises: payload }).exercises).toHaveLength(2);
  expect(toKg('22', 'lb')).toBe(10);
  expect(fromKg(10, 'lb')).toBe('22');
  expect(toRequestRows([{ exerciseId: 'b', sets: '3', reps: '10', weight: '22' }], 'lb')[0].targetKg).toBe(10);
});

test('Build a workout texts exist in both languages with the same keys', () => {
  expect(Object.keys(buildUi.my).sort()).toEqual(Object.keys(buildUi.en).sort());
  expect(buildUi.en.empty).toBe('Add at least one exercise.');
  expect(buildUi.en.daysNote).toBe('Uses your training days from Training schedule. 4 weeks.');
  for (const v of Object.values(buildUi.my)) expect(v.trim()).not.toBe('');
});
