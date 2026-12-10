import { publicBilling } from '@/server/billing';
export const dynamic = 'force-dynamic';
export async function GET() {
  try { return Response.json(await publicBilling(), { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return Response.json({ error: 'CATALOG_UNAVAILABLE' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
}
