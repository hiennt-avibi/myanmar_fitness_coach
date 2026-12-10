import { saveTrainingModes, trainingModes } from '@/server/training-modes';
import { ApiError } from '@/server/validation';
import { analyticsCsv, analyticsInsights } from '@/server/analytics';
import { cmsActor, cmsConfigured, cmsLogin, cmsLogout, grantAdmin, hasCms, listGrants, requireCms, requireSameOrigin, revokeAdmin } from '@/server/admin-auth';
import { readPurchases } from '@/server/purchase-log';
import { aiAdmin, saveAiSettings, testAiConnection } from '@/server/llm-config';
import { persistDatabase } from '@/server/durability';
import { deleteUser, listUsers } from '@/server/admin-users';
import { prizeAdmin, savePrizeSettings } from '@/server/prize';
import { adjustWallet, billingAdmin, deleteBillingPackage, grantPackage, reversePurchase, saveBillingPackage, saveBillingSettings, walletAdmin } from '@/server/billing';
import { archiveCatalogVideo, deleteCatalogVideo, catalogContents, saveCatalogExercise, saveCatalogVideo, saveTrainer } from '@/server/catalog';
import { uploadMedia } from '@/server/catalog-media';
import { deleteHomeCollection, listAdminCollections, reorderHomeCollections, saveHomeCollection } from '@/server/home-collection-admin';
import { deleteHomeSection, deleteHomeWorkout, listAdminSections, previewHomeWorkout, reorderHomeSections, reorderHomeWorkouts, saveHomeSection, saveHomeWorkout } from '@/server/home-section-admin';
import { deleteCatalogGroup, listCatalogGroups, saveCatalogGroup } from '@/server/catalog-groups';
export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'private, no-store' };
const fail = (error: unknown) => error instanceof ApiError ? Response.json({ error: error.code, ...(error.details ?? {}) }, { status: error.status, headers: noStore })
  : error instanceof Error && error.name === 'ZodError' ? Response.json({ error: 'INVALID_INPUT' }, { status: 400, headers: noStore })
  : Response.json({ error: 'REQUEST_FAILED' }, { status: 500, headers: noStore });

// /admin CMS API. Login is the CMS username/password from server env (not a product account).
export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  try {
    const key = (await context.params).path.join('/'); const q = new URL(request.url).searchParams;
    if (key === 'session') return Response.json({ configured: cmsConfigured(), signedIn: hasCms(request) }, { headers: noStore });
    requireCms(request);
    if (key === 'training-modes') return Response.json(await trainingModes(), { headers: noStore });
    if (key === 'catalog') return Response.json(await catalogContents(), { headers: noStore });
    if (key === 'billing') return Response.json(await billingAdmin(), { headers: noStore });
    if (key === 'billing/prize') return Response.json(await prizeAdmin(q.get('month')), { headers: noStore });
    if (key === 'billing/wallet') { const u = new URL(request.url).searchParams.get('userId') ?? ''; if (!u || u.length > 100) throw new ApiError(400, 'INVALID_INPUT'); return Response.json(await walletAdmin(u), { headers: noStore }); }
    if (key === 'analytics') return Response.json(await analyticsInsights(q.get('days')), { headers: noStore });
    if (key === 'analytics.csv') return new Response(await analyticsCsv(q.get('days')), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="mingalar-fit-usage.csv"', ...noStore } });
    if (key === 'users') return Response.json(await listUsers(q.get('q')), { headers: noStore });
    if (key === 'billing/purchases') return Response.json(await readPurchases({ q: q.get('q')?.slice(0, 100), status: q.get('status'), limit: 300 }), { headers: noStore });
    if (key === 'ai') return Response.json(await aiAdmin(), { headers: noStore });
    if (key === 'admins') return Response.json(await listGrants(), { headers: noStore });
    if (key === 'collections') return Response.json(await listAdminCollections(), { headers: noStore });
    if (key === 'sections') { const place = q.get('place'); if (place !== 'home' && place !== 'gym') throw new ApiError(400, 'INVALID_INPUT'); return Response.json(await listAdminSections(place), { headers: noStore }); }
    if (key === 'sections/workout-preview') {
      const sectionId = q.get('sectionId')?.trim() || undefined;
      const focus = q.get('focus')?.trim() || undefined;
      const place = q.get('place')?.trim() || undefined;
      return Response.json(await previewHomeWorkout({ ...(sectionId ? { sectionId } : {}), minutes: q.get('minutes'), ...(focus ? { focus } : {}), ...(place ? { place } : {}) }), { headers: noStore });
    }
    if (key === 'groups') return Response.json(await listCatalogGroups(), { headers: noStore });
    throw new ApiError(404, 'NOT_FOUND');
  } catch (error) { return fail(error); }
}
export async function POST(request: Request, context: { params: Promise<{ path: string[] }> }) {
  try {
    requireSameOrigin(request);
    const key = (await context.params).path.join('/');
    if (key === 'media/upload') { requireCms(request); return Response.json(await uploadMedia(request), { headers: noStore }); }
    const raw = await request.text(); if (raw.length > (key === 'ai/settings' ? 65536 : 16384)) throw new ApiError(413, 'REQUEST_TOO_LARGE');
    let body: unknown = {}; try { body = raw ? JSON.parse(raw) : {}; } catch { throw new ApiError(400, 'INVALID_INPUT'); }
    if (key === 'login') {
      const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
      return Response.json({ ok: true }, { headers: { ...noStore, 'Set-Cookie': cmsLogin(body, ip) } });
    }
    if (key === 'logout') return Response.json({ ok: true }, { headers: { ...noStore, 'Set-Cookie': cmsLogout() } });
    requireCms(request);
    if (key === 'training-modes') { const r = await saveTrainingModes(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'billing/settings') { const r = await saveBillingSettings(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'billing/package') { const r = await saveBillingPackage(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'billing/prize') { const r = await savePrizeSettings(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'billing/adjust') { const r = await adjustWallet(body, cmsActor(request)); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'billing/grant') { const r = await grantPackage(body, cmsActor(request)); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'billing/reverse') { const r = await reversePurchase(body, cmsActor(request)); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'ai/settings') return Response.json(await saveAiSettings(body, cmsActor(request)), { headers: noStore });
    if (key === 'ai/test') return Response.json(await testAiConnection(), { headers: noStore });
    if (key === 'billing/package/delete') { const r = await deleteBillingPackage(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'catalog/save') { const r = await saveCatalogVideo(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'catalog/archive') { const r = await archiveCatalogVideo(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'catalog/delete') { const r = await deleteCatalogVideo(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'catalog/exercise') { const r = await saveCatalogExercise(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'trainers/save') { const r = await saveTrainer(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'admins/grant') { const r = await grantAdmin(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'users/delete') { const r = await deleteUser(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'admins/revoke') { const r = await revokeAdmin(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'collections/save') { const r = await saveHomeCollection(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'collections/delete') { const r = await deleteHomeCollection(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'collections/reorder') { const r = await reorderHomeCollections(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'sections/save') { const r = await saveHomeSection(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'sections/delete') { const r = await deleteHomeSection(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'sections/reorder') { const r = await reorderHomeSections(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'workouts/save') { const r = await saveHomeWorkout(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'workouts/delete') { const r = await deleteHomeWorkout(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'workouts/reorder') { const r = await reorderHomeWorkouts(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'groups/save') { const r = await saveCatalogGroup(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    if (key === 'groups/delete') { const r = await deleteCatalogGroup(body); await persistDatabase(); return Response.json(r, { headers: noStore }); }
    throw new ApiError(404, 'NOT_FOUND');
  } catch (error) { return fail(error); }
}
