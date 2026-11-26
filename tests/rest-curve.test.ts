import { describe, expect, it } from 'vitest';
import { blockRest, fatigueRest } from '../src/shared/workout-timing';
import { suggestWorkout } from '../src/shared/suggest';
import { fillToMinutes } from '../src/shared/plan';

describe('fatigue rest curve', () => {
  it('grows from 10-15 s early to 30-35 s late, 40-45 s for demanding moves', () => {
    expect(fatigueRest(0, false, true)).toBe(10); expect(fatigueRest(0.1, false, false)).toBe(15);
    expect(fatigueRest(0.5, false, true)).toBe(20); expect(fatigueRest(0.5, false, false)).toBe(25);
    expect(fatigueRest(0.9, false, true)).toBe(30); expect(fatigueRest(0.9, false, false)).toBe(35);
    expect(fatigueRest(1, true, false)).toBe(45); expect(fatigueRest(0.8, true, true)).toBe(40);
  });
  it('rep sets (gym lifts) keep their prescribed rest, clamped to 45-120 s; timed moves follow the curve', () => {
    expect(blockRest(90, 1, false, false, false, 0.1, true)).toBe(90);
    expect(blockRest(20, 1, false, false, false, 0.1, false)).toBe(45);
    expect(blockRest(300, 1, false, false, false, 0.9, true)).toBe(120);
    expect(blockRest(90, 1, true, false, false, 0.1, false)).toBe(15);
  });
  it('filling a gym day never goes past 5 sets of one lift', () => {
    const filled = fillToMinutes([{ id: 'gym-smith-squat', sets: 3, target: 6, unit: 'reps', rest: 90, perSide: false }], 45, 4);
    expect(filled[0].sets).toBe(5);
  });
  it('keeps the old rule when no progress is given', () => {
    expect(blockRest(120, 2, false, false)).toBe(20);
    expect(blockRest(10, 0, true, false, false, 0.95, false)).toBe(35);
  });
});

describe('suggested workout (outside the plan)', () => {
  const ex = (id: string, group: string, difficulty = 'beginner', tags: string[] = []) => ({ id, name: id, instructions: '', muscles: [], equipment: ['body weight'], difficulty, source: '', sourceUrl: '', attribution: '', dataLicense: '', mediaStatus: '', primaryMuscles: [group], tags, tracking: 'timed', videoUrl: `/media/video/${id}.mp4`, mediaLicenseStatus: 'verified', translations: [], guidance: { home: [{ en: 'x', my: null }] } });
  it('always returns moves with the standard dose when the plan rules give nothing', () => {
    const lib = [ex('vid-sumo-squat', 'quadriceps'), ex('vid-bicycle-crunch', 'abs'), ex('vid-high-knees', 'quadriceps'), ex('vid-reverse-lunge', 'gluteal', 'advanced'), ex('vid-arm-circles', 'front-deltoids', 'beginner', ['warmup'])] as never[];
    const s = suggestWorkout(lib, { focus: 'all', minutes: 20, location: 'home', level: 'beginner' });
    expect(s.items.length).toBeGreaterThan(0);
    expect(s.items.some(i => i.id === 'vid-arm-circles')).toBe(false);
    expect(s.items.every(i => i.sets >= 1 && i.target > 0)).toBe(true);
  });
});

import { cmsLogin, hasCms } from '../src/server/admin-auth';
describe('admin CMS login', () => {
  it('uses env credentials and a signed, expiring cookie', () => {
    process.env.ADMIN_USERNAME = 'cms-test'; process.env.ADMIN_PASSWORD = 'cms-test-password'; process.env.BETTER_AUTH_SECRET ||= 'test-secret-value';
    expect(() => cmsLogin({ username: 'cms-test', password: 'wrong' }, 'ip-a')).toThrow();
    const cookie = cmsLogin({ username: 'cms-test', password: 'cms-test-password' }, 'ip-b');
    const value = cookie.split(';')[0];
    expect(hasCms(new Request('http://x/api/admin/session', { headers: { cookie: value } }))).toBe(true);
    expect(hasCms(new Request('http://x/api/admin/session', { headers: { cookie: value.replace(/.$/, c => (c === 'A' ? 'B' : 'A')) } }))).toBe(false);
    expect(hasCms(new Request('http://x/api/admin/session'))).toBe(false);
  });
});

import { workCompleted } from '../src/server/gamification';
describe('streak credit for timed sets', () => {
  it('counts a timed set (reps 0, seconds > 0) as completed work', () => {
    const session = { mode: 'free', playerPlan: null, playerIndex: 0, phaseLogs: [], creditTargetSets: 1, day: { exercises: [] },
      prescriptions: [{ exerciseId: 'vid-sumo-squat', sets: 1, skipped: false }], sets: [{ exerciseId: 'vid-sumo-squat', setIndex: 0, completed: true, reps: 0, seconds: 20 }] };
    expect(workCompleted(session as never)).toBe(true);
    expect(workCompleted({ ...session, sets: [{ ...session.sets[0], seconds: 0 }] } as never)).toBe(false);
  });
});
