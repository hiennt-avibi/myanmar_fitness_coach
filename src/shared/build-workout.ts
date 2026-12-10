// Build a workout: row state (text fields, as typed), validation and the request payload. Ranges match the server
// (src/server/programmes.ts and the free workout schema): sets 1-8, reps 1-50, weight 0-400 kg (880 lb), rest 60 s.
export type BuildRow = { exerciseId: string; sets: string; reps: string; weight: string };
export type RowErrors = { sets?: true; reps?: true; weight?: true };
export const MAX_ROWS = 20;
export const MAX_PROGRAMMES = 20; // saved programmes per account (server: src/server/programmes.ts)
export type SavedProgramme = { id: string; name: string; exerciseCount: number; exercises: { exerciseId: string; sets: number; reps: number; restSeconds: number; targetKg: number }[] };
export const maxWeight = (unit: 'kg' | 'lb') => (unit === 'lb' ? 880 : 400);
const whole = (v: string, min: number, max: number) => /^\d+$/.test(v.trim()) && Number(v) >= min && Number(v) <= max;
const decimal = (v: string, min: number, max: number) => /^\d+([.,]\d+)?$/.test(v.trim()) && Number(v.replace(',', '.')) >= min && Number(v.replace(',', '.')) <= max;

export function rowErrors(row: BuildRow, unit: 'kg' | 'lb'): RowErrors {
  return { ...(whole(row.sets, 1, 8) ? {} : { sets: true as const }), ...(whole(row.reps, 1, 50) ? {} : { reps: true as const }), ...(decimal(row.weight, 0, maxWeight(unit)) ? {} : { weight: true as const }) };
}
export const rowsValid = (rows: BuildRow[], unit: 'kg' | 'lb') => rows.length > 0 && rows.length <= MAX_ROWS && rows.every(r => Object.keys(rowErrors(r, unit)).length === 0);
export const nameValid = (name: string) => name.trim().length >= 2 && name.trim().length <= 60;
/** The weight is stored in kg (the profile may show lb). */
export const toKg = (weight: string, unit: 'kg' | 'lb') => Math.round(Number(weight.replace(',', '.')) * (unit === 'lb' ? 0.45359237 : 1) * 10) / 10;
export const toRequestRows = (rows: BuildRow[], unit: 'kg' | 'lb') => rows.map(r => ({ exerciseId: r.exerciseId, sets: Number(r.sets), reps: Number(r.reps), restSeconds: 60, targetKg: toKg(r.weight, unit) }));
export const fromKg = (kg: number, unit: 'kg' | 'lb') => String(Math.round(kg * (unit === 'lb' ? 2.20462262 : 1) * 10) / 10);
export const newRow = (exerciseId: string): BuildRow => ({ exerciseId, sets: '3', reps: '10', weight: '0' });

/** Starter cards like the reference demo (Goblet squat 3 x 10 x 12 kg, Push-up 3 x 12 x 0 kg), looked up by name in the
 *  real catalogue the user may use; a move the catalogue does not have is skipped (no invented exercises). */
const STARTERS = [{ match: /goblet squat/i, sets: '3', reps: '10', weight: '12' }, { match: /^push[- ]?up\b/i, sets: '3', reps: '12', weight: '0' }];
export function starterRows(choices: { id: string; name: string }[], unit: 'kg' | 'lb' = 'kg'): BuildRow[] {
  return STARTERS.flatMap(s => { const e = choices.find(c => s.match.test(c.name.split('—')[0].trim())); return e ? [{ exerciseId: e.id, sets: s.sets, reps: s.reps, weight: fromKg(Number(s.weight), unit) }] : []; });
}
