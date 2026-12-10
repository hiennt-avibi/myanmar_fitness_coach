import { prisma } from '@/shared/lib/prisma';

// Storage for LLM-made plans and the generation job (AiMemory rows, owner-scoped by userId).
export type AiExercise = { id: string; workSec?: number; reps?: number; restAfterSec: number; perSide?: boolean };
export type AiBlock = { rounds: number; restBetweenRoundsSec?: number; exercises: AiExercise[] };
export type AiDay = { focus: string; blocks: AiBlock[]; stretches?: string[] };
export type AiPlan = { week: number; location: 'home' | 'gym'; rationale: string; rationaleMy?: string; days: AiDay[]; model: string; createdAt: string };
export type PlanJob = { week: number; location: 'home' | 'gym'; status: 'running' | 'done' | 'failed'; progress: number; stage: 'prepare' | 'thinking' | 'checking' | 'saving' | 'done' | 'failed'; startedAt: string; finishedAt?: string; seen?: boolean; reason?: string; kind: 'first' | 'next' };

export const planKey = (program: string, location: string, week: number) => `aiplan:${program}:${location}:${week}`;
export const JOB_KEY = 'aiplan:job';

export async function readAiPlan(userId: string, program: string, location: string, week: number): Promise<AiPlan | null> {
  const row = await prisma.aiMemory.findUnique({ where: { userId_key: { userId, key: planKey(program, location, week) } } });
  if (!row) return null; try { return JSON.parse(row.content) as AiPlan; } catch { return null; }
}
export async function readJob(userId: string): Promise<PlanJob | null> {
  const row = await prisma.aiMemory.findUnique({ where: { userId_key: { userId, key: JOB_KEY } } });
  if (!row) return null; try { return JSON.parse(row.content) as PlanJob; } catch { return null; }
}
export async function writeJob(userId: string, job: PlanJob) {
  const content = JSON.stringify(job);
  await prisma.aiMemory.upsert({ where: { userId_key: { userId, key: JOB_KEY } }, create: { userId, key: JOB_KEY, content }, update: { content } });
}
