import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { ApiError, profileSchema } from './validation';
import { bodyPlausible } from '@/shared/body-check';
import { BIRTH_YEAR_MIN, HEIGHT_CM, WEIGHT_KG, birthYearMax } from '@/shared/body-limits';

// "Profile & body" screen (Me tab, design 2026-12-03 m1/m2): body numbers, health check, clearance and coach notes
// saved together for the signed-in owner only. Weight is appended as a new measurement only when it changed.
export const profileBodyInput = z.object({
  heightCm: z.number().min(HEIGHT_CM.min).max(HEIGHT_CM.max).nullable(),
  birthYear: z.number().int().min(BIRTH_YEAR_MIN).max(birthYearMax()).nullable(),
  weightKg: z.number().min(WEIGHT_KG.min).max(WEIGHT_KG.max).nullable(),
  goalWeightKg: z.number().min(WEIGHT_KG.min).max(WEIGHT_KG.max).nullable(),
  screening: profileSchema.shape.screening.unwrap(),
  healthClearance: z.boolean(),
  limitations: z.string().trim().max(1000),
}).strict();

export async function saveProfileBody(userId: string, raw: unknown) {
  const { weightKg, ...input } = profileBodyInput.parse(raw);
  return prisma.$transaction(async tx => {
    const profile = await tx.fitnessProfile.findUnique({ where: { userId }, select: { heightCm: true, sex: true } });
    if (!profile) throw new ApiError(400, 'COMPLETE_PROFILE_FIRST');
    const height = input.heightCm ?? profile.heightCm;
    if (height && input.goalWeightKg && input.goalWeightKg / (height / 100) ** 2 < 18.5) throw new ApiError(400, 'GOAL_BMI_TOO_LOW');
    const lastWeight = weightKg ?? (await tx.bodyMeasurement.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' }, select: { weightKg: true } }))?.weightKg;
    if (!bodyPlausible(height, lastWeight) || !bodyPlausible(height, input.goalWeightKg)) throw new ApiError(400, 'BODY_IMPLAUSIBLE');
    const screening = profile.sex === 'male' ? { ...input.screening, pregnancy: false } : input.screening;
    // Any ticked risk needs the professional-clearance switch before the profile is saved (DEV-ME-03).
    const anyRisk = Object.values(screening).some(Boolean);
    if (anyRisk && !input.healthClearance) throw new ApiError(400, 'CLEARANCE_REQUIRED');
    const saved = await tx.fitnessProfile.update({ where: { userId }, data: {
      heightCm: input.heightCm, birthYear: input.birthYear, goalWeightKg: input.goalWeightKg, screening,
      healthClearance: anyRisk && input.healthClearance, limitations: input.limitations.normalize('NFC'),
    } });
    let measured = false;
    if (weightKg !== null) {
      const last = await tx.bodyMeasurement.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' }, select: { weightKg: true } });
      if (!last || Math.abs(last.weightKg - weightKg) >= 0.05) { await tx.bodyMeasurement.create({ data: { userId, weightKg } }); measured = true; }
    }
    return { heightCm: saved.heightCm, birthYear: saved.birthYear, goalWeightKg: saved.goalWeightKg, screening: saved.screening, healthClearance: saved.healthClearance, limitations: saved.limitations, measured };
  });
}
