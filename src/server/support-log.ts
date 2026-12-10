import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';

// Per-account support trail for the CMS (tracing complaints and compensation): purchases, billing refusals,
// AI failures and server errors. Best effort: logging never breaks the user's request. Never stores secrets or
// request bodies, only a short code and a short detail.
export type SupportKind = 'purchase' | 'billing' | 'ai' | 'error';
export async function logSupport(userId: string | null | undefined, kind: SupportKind, code: string, detail = ''): Promise<boolean> {
  if (!userId) return false;
  try { await prisma.supportLog.create({ data: { userId, kind, code: code.slice(0, 60), detail: detail.slice(0, 300) } }); return true; } catch { return false; /* best effort */ }
}
/** Classifies a route error for the trail: billing refusals, AI/gateway trouble and unexpected failures are kept;
 *  ordinary validation errors (bad input, not found, sign-in) are not. */
export async function logRouteError(userId: string | null | undefined, route: string, error: unknown): Promise<boolean> {
  if (error instanceof ApiError) {
    if (['NO_CREDITS', 'PREMIUM_REQUIRED'].includes(error.code)) return logSupport(userId, 'billing', error.code, `${route} ${JSON.stringify(error.details ?? {})}`);
    if (error.status >= 500 || /^LLM|GATEWAY|PHOTO/.test(error.code)) return logSupport(userId, 'ai', error.code, route);
    return false;
  }
  if (error && typeof error === 'object' && 'issues' in error) return false; // zod validation
  return logSupport(userId, 'error', 'REQUEST_FAILED', `${route}: ${error instanceof Error ? error.message : String(error)}`);
}
