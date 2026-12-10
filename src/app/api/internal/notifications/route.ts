import { timingSafeEqual } from 'node:crypto';
import { tickNotifications } from '@/server/notifications';
import { dailyBackup } from '@/server/backup';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function POST(request:Request){
  const expected=process.env.NOTIFICATION_CRON_TOKEN;
  const received=request.headers.get('authorization')??'';
  const target='Bearer '+expected;
  if(!expected||Buffer.byteLength(received)!==Buffer.byteLength(target)||!timingSafeEqual(Buffer.from(received),Buffer.from(target)))return Response.json({error:'UNAUTHORIZED'},{status:401});
  // daily backup rides on the hourly tick (once a day); a backup failure never blocks notifications
  const backup=await dailyBackup().catch(e=>{console.error('daily backup failed',(e as Error).name);return {error:'BACKUP_FAILED'};});
  try{return Response.json({...await tickNotifications(),backup});}catch{return Response.json({error:'STORAGE_UNAVAILABLE'},{status:503});}
}
