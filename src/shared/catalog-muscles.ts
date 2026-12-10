// Muscle ids an owner can set in the CMS (same ids as the exercise data and the plan/LLM selection).
// The first primary muscle is the main one: banners and the LLM banner pick group moves by it.
export const CMS_MUSCLES = ['chest', 'upper-back', 'lower-back', 'trapezius', 'front-deltoids', 'back-deltoids', 'biceps', 'triceps', 'forearm', 'abs', 'obliques', 'quadriceps', 'hamstring', 'gluteal', 'adductor', 'calves'] as const;
export type CmsMuscle = typeof CMS_MUSCLES[number];
export const CMS_MUSCLE_LABELS: Record<CmsMuscle, string> = {
  chest: 'Ngực', 'upper-back': 'Lưng trên', 'lower-back': 'Lưng dưới', trapezius: 'Cầu vai', 'front-deltoids': 'Vai trước', 'back-deltoids': 'Vai sau',
  biceps: 'Tay trước (biceps)', triceps: 'Tay sau (triceps)', forearm: 'Cẳng tay', abs: 'Bụng', obliques: 'Bụng bên (obliques)',
  quadriceps: 'Đùi trước', hamstring: 'Đùi sau', gluteal: 'Mông', adductor: 'Đùi trong', calves: 'Bắp chân',
};
