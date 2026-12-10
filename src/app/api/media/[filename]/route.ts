import { serveMedia } from '@/server/catalog-media';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, context: { params: Promise<{ filename: string }> }) { return serveMedia(request, (await context.params).filename); }
export const HEAD = GET;
