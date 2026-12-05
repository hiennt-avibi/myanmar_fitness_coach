// Plausible body numbers (owner report 2026-12-04: any height/weight combination was accepted, e.g. 120 cm + 250 kg).
// Each picker is already range-limited; this rejects combinations no adult body has (BMI outside 12-60).
export const BMI_MIN = 12, BMI_MAX = 60;
export function bodyPlausible(heightCm: number | null | undefined, weightKg: number | null | undefined) {
  if (!heightCm || !weightKg) return true;
  const bmi = weightKg / (heightCm / 100) ** 2;
  return bmi >= BMI_MIN && bmi <= BMI_MAX;
}
