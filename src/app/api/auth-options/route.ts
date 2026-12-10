export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json({ google: false, myid: false, phoneOtp: false }, { headers: { 'Cache-Control': 'no-store' } });
}
