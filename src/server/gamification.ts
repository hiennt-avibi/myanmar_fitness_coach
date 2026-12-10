import { Prisma } from '@prisma/client';
import { prisma } from '@/shared/lib/prisma';
import { z } from 'zod';
import { ApiError } from './validation';
import { isAdminUser } from './admin-auth';
import { effectiveWaterMl } from './plan';
import { TEN_WORKOUTS, WATER_BADGE_DAYS } from '@/shared/badges';
import { addDay, calculateStreak, civilDay, flameTier, weekOf, weekday } from './streak';
type Tx=Prisma.TransactionClient;
export const timezoneSchema=z.string().max(100).refine(value=>{try{new Intl.DateTimeFormat('en',{timeZone:value});return true;}catch{return false;}});
export const gameSettingsSchema=z.object({timezone:timezoneSchema,weekdays:z.array(z.number().int().min(0).max(6)).min(1).max(6).refine(x=>new Set(x).size===x.length),weeklyGoal:z.number().int().min(1).max(6),protectionEnabled:z.boolean(),recoveryDays:z.number().int().min(0).max(30).default(0)}).strict().refine(x=>x.weeklyGoal<=x.weekdays.length);

export async function syncDays(tx:Tx,userId:string,now=new Date()) {
  const profile=await tx.fitnessProfile.findUnique({where:{userId}});
  let state=await tx.gameState.findUnique({where:{userId}});
  if(!state) {
    const zone=profile?.timezone??'Asia/Yangon';
    state=await tx.gameState.create({data:{userId,timezone:zone,cursor:civilDay(now,zone),weekdays:[0,2,4],weeklyGoal:Math.min(3,profile?.daysPerWeek??3)}});
  }
  // Catch up under the old zone before activating a delayed zone change.
  const today=civilDay(now,state.timezone);
  let day=state.cursor;
  for(let count=0;day<=today&&count<4000;day=addDay(day,1),count++) {
    const planned=(state.weekdays as number[]).includes(weekday(day));
    let existing=await tx.gameDay.findUnique({where:{userId_day:{userId,day}}});
    if(!existing)existing=await tx.gameDay.create({data:{userId,day,week:weekOf(day),timezone:state.timezone,planned,weeklyGoal:state.weeklyGoal,kind:state.recoveryUntil&&day<=state.recoveryUntil?'recovery':planned?'open':'rest'}});
    if(day<today&&existing.kind==='open') {
      const protect=state.protectionEnabled&&state.shields>0;
      await tx.gameDay.update({where:{id:existing.id},data:{kind:protect?'protected':'missed'}});
      if(protect)state=await tx.gameState.update({where:{userId},data:{shields:{decrement:1}}});
    }
  }
  state=await tx.gameState.update({where:{userId},data:{cursor:today>state.cursor?today:state.cursor}});
  if(state.pendingTimezone&&state.timezoneEffectiveAt&&state.timezoneEffectiveAt<=now) {
    const nextToday=civilDay(now,state.pendingTimezone);
    state=await tx.gameState.update({where:{userId},data:{timezone:state.pendingTimezone,pendingTimezone:null,timezoneEffectiveAt:null,lastTimezoneChange:now,cursor:nextToday>state.cursor?nextToday:state.cursor}});
    await tx.gameDay.upsert({where:{userId_day:{userId,day:nextToday}},create:{userId,day:nextToday,week:weekOf(nextToday),timezone:state.timezone,planned:false,weeklyGoal:state.weeklyGoal,kind:'transition'},update:{}});
    await tx.fitnessProfile.updateMany({where:{userId},data:{timezone:state.timezone}});
  }
  return state;
}
export async function gameSummary(userId:string,now=new Date()) {
  const adminPreview = await isAdminUser(userId);
  return prisma.$transaction(async tx=>{
    const state=await syncDays(tx,userId,now),today=civilDay(now,state.timezone);
    const days=await tx.gameDay.findMany({where:{userId},orderBy:{day:'asc'}});
    const streak=calculateStreak(days,today);
    const week=weekOf(today),weeklyGoal=days.find(d=>d.week===week)?.weeklyGoal??state.weeklyGoal;
    const calendar=Array.from({length:7},(_,i)=>{
      const day=addDay(week,i);return days.find(d=>d.day===day)??{day,week,planned:(state.weekdays as number[]).includes(i),kind:state.recoveryUntil&&day<=state.recoveryUntil?'recovery':(state.weekdays as number[]).includes(i)?'open':'rest',weeklyGoal:state.weeklyGoal};
    });
    const credits=await tx.workoutCredit.aggregate({where:{userId},_sum:{xp:true},_count:true});
    const completedWeek=days.filter(d=>d.week===week&&d.kind==='complete').length;
    const activePlan=await tx.workoutPlan.findFirst({where:{userId,status:'active'},orderBy:{createdAt:'desc'},include:{days:{where:{weekday:weekday(today)},orderBy:{order:'asc'},take:1}}});
    return {adminPreview,state,today,streak,tier:flameTier(streak.current).key,xp:credits._sum.xp??0,totalCredits:credits._count,completedWeek,weeklyGoal,calendar,achievements:await tx.achievement.findMany({where:{userId},orderBy:{createdAt:'desc'}}),mission:{kind:calendar.find(d=>d.day===today)?.kind??'open',dayId:activePlan?.days[0]?.id??null,planName:activePlan?.name??null}};
  },{timeout:20000});
}
export async function updateGameSettings(userId:string,raw:unknown,now=new Date()) {
  const input=gameSettingsSchema.parse(raw);
  return prisma.$transaction(async tx=>{
    const state=await syncDays(tx,userId,now);
    if(input.timezone!==state.timezone&&state.lastTimezoneChange&&now.getTime()-state.lastTimezoneChange.getTime()<7*86400000)throw new ApiError(409,'TIMEZONE_COOLDOWN');
    if(input.recoveryDays)await tx.gameDay.updateMany({where:{userId,day:civilDay(now,state.timezone),kind:'open'},data:{kind:'recovery'}});
    // Existing calendar snapshots never change; schedule changes affect unmaterialized days only.
    return tx.gameState.update({where:{userId},data:{weekdays:input.weekdays,scheduleChosen:true,weeklyGoal:input.weeklyGoal,protectionEnabled:input.protectionEnabled,recoveryUntil:input.recoveryDays?addDay(civilDay(now,state.timezone),input.recoveryDays-1):null,...(input.timezone!==state.timezone?{pendingTimezone:input.timezone,timezoneEffectiveAt:new Date(now.getTime()+86400000)}:{pendingTimezone:null,timezoneEffectiveAt:null})}});
  });
}
type CreditSession={mode:string;creditTargetSets:number;playerPlan:unknown;playerIndex:number;sets:{exerciseId:string;setIndex:number;completed:boolean;reps:number;seconds?:number}[];prescriptions:{exerciseId:string;sets:number;skipped:boolean}[];phaseLogs:{kind:string;status:string}[];day:{exercises:{exerciseId:string;sets:number}[]}};
// Follow Along: routine finished and >=80% of exercise phases actually completed (timed or with logged reps).
// Free/plan workouts: >=80% of the prescribed sets actually logged with reps; skipped exercises still count in the target.
export function workCompleted(session:CreditSession){
  if(session.mode==='follow'){
    const routine=session.playerPlan as {phases:{kind:string}[];criteria?:{minimumFraction?:number}}|null;
    if(!routine)return false;
    const planned=routine.phases.filter(p=>p.kind==='exercise').length,done=session.phaseLogs.filter(p=>p.kind==='exercise'&&p.status==='completed').length;
    return planned>0&&session.playerIndex>=routine.phases.length&&done>=Math.ceil(planned*(routine.criteria?.minimumFraction??0.8));
  }
  const items=session.prescriptions.length?session.prescriptions:session.day.exercises.map(p=>({...p,skipped:false}));
  const target=session.creditTargetSets||items.reduce((n,p)=>n+p.sets,0);
  const logged=items.filter(p=>!p.skipped).reduce((n,p)=>n+Array.from({length:p.sets},(_,i)=>session.sets.some(s=>s.exerciseId===p.exerciseId&&s.setIndex===i&&s.completed&&(s.reps>0||(s.seconds??0)>0))).filter(Boolean).length,0);
  return target>0&&logged>=Math.ceil(target*0.8);
}
// PO decision 10/12: one verified workout credit = 20 XP (level step 250 XP is the demo default, still unconfirmed).
export const WORKOUT_XP=20;
export async function grantWorkoutCredit(tx:Tx,userId:string,sessionId:string,now=new Date()) {
  const state=await syncDays(tx,userId,now),today=civilDay(now,state.timezone);
  const session=await tx.workoutSession.findFirstOrThrow({where:{id:sessionId,userId},include:{sets:true,prescriptions:true,phaseLogs:true,day:{include:{exercises:true}}}});
  // Server-observed start/completion and actually completed work, never caller dates, planned work or app opens.
  const complete=workCompleted(session);
  const elapsed=now.getTime()-session.startedAt.getTime();
  if(session.status!=='completed'||!complete||elapsed<60000||elapsed>48*3600000)return {awarded:false,xp:0,reason:'criteria'};
  if(await tx.workoutCredit.findUnique({where:{sessionId}})||await tx.workoutCredit.findUnique({where:{userId_day:{userId,day:today}}}))return {awarded:false,xp:0,reason:'already_credited'};
  // A workout begun before a zone switch keeps its old zone and earns no shifted-day reward.
  if(session.creditTimezone!==state.timezone)return {awarded:false,xp:0,reason:'timezone_transition'};
  const last=await tx.workoutCredit.findFirst({where:{userId},orderBy:{createdAt:'desc'}});
  if(last&&last.timezone!==state.timezone&&now.getTime()-last.createdAt.getTime()<20*3600000)return {awarded:false,xp:0,reason:'timezone_transition'};
  await tx.workoutCredit.create({data:{userId,sessionId,day:today,timezone:state.timezone,xp:WORKOUT_XP,createdAt:now}});
  // PO decision (DEV-PRG-02): only a workout on a planned training day counts toward Weekly goal and the streaks.
  // The 20 XP credit above is unaffected. Rest/recovery/transition days (and any other non-open snapshot) are never overwritten.
  const dayRow=await tx.gameDay.findUnique({where:{userId_day:{userId,day:today}}});
  const onSchedule=!!dayRow&&dayRow.planned&&dayRow.kind==='open';
  if(onSchedule)await tx.gameDay.update({where:{id:dayRow.id},data:{kind:'complete'}});
  const days=await tx.gameDay.findMany({where:{userId}}),streak=calculateStreak(days,today);
  const thisWeek=days.filter(d=>d.week===weekOf(today)).sort((a,b)=>a.day.localeCompare(b.day));
  const weekKey=thisWeek.filter(d=>d.kind==='complete').length>=(thisWeek[0]?.weeklyGoal??state.weeklyGoal)?'week:'+weekOf(today):null;
  const unlocked=await awardBadges(tx,userId,state,today,streak.weekly,sessionId,weekKey);
  return {awarded:true,xp:WORKOUT_XP,onSchedule,unlocked,streak:streak.current};
}
async function awardKey(tx:Tx,userId:string,key:string,today:string,shields:number){
  if(await tx.achievement.findUnique({where:{userId_key:{userId,key}}}))return false;
  await tx.achievement.create({data:{userId,key}});
  if(key.startsWith('week:')&&shields<2)await tx.gameState.update({where:{userId},data:{shields:Math.min(2,shields+1)}});
  await tx.notificationJob.upsert({where:{userId_key:{userId,key:'achievement:'+key}},create:{userId,key:'achievement:'+key,type:'milestone',day:today},update:{}});
  return true;
}
// Evaluates the six badges (shared/badges.ts) from server-recorded data; 'week:*' stays an internal shield-replenish marker, not a badge.
export async function awardBadges(tx:Tx,userId:string,state:{shields:number},today:string,weeklyStreak:number,sessionId:string|null,weekKey:string|null=null){
  const earned:string[]=[],keys:string[]=[];
  const total=await tx.workoutCredit.count({where:{userId}});
  if(total>=1)keys.push('first');
  if(total>=TEN_WORKOUTS)keys.push('ten');
  if(weeklyStreak>=4)keys.push('week4');
  if(weeklyStreak>=8)keys.push('week8');
  if(sessionId&&await hasNewRecord(tx,userId,sessionId))keys.push('record');
  if(await waterBadgeDays(tx,userId)>=WATER_BADGE_DAYS)keys.push('water7');
  if(weekKey)keys.push(weekKey);
  for(const key of keys)if(await awardKey(tx,userId,key,today,state.shields))earned.push(key);
  return earned;
}
// New record: a completed set heavier than anything logged for that exercise in this user's earlier sessions (needs an earlier weighted set).
export async function hasNewRecord(tx:Tx,userId:string,sessionId:string){
  const sets=await tx.workoutSet.findMany({where:{sessionId,completed:true,weightKg:{gt:0}}});
  for(const s of sets){
    const prev=await tx.workoutSet.aggregate({where:{exerciseId:s.exerciseId,completed:true,weightKg:{gt:0},sessionId:{not:sessionId},session:{userId}},_max:{weightKg:true}});
    if(prev._max.weightKg!==null&&s.weightKg>prev._max.weightKg)return true;
  }
  return false;
}
// Days on which the water goal was met (same goal rule as the Water screen).
export async function waterBadgeDays(tx:Tx,userId:string){
  const [logs,profile,weight,credits]=await Promise.all([tx.waterLog.findMany({where:{userId},select:{day:true,ml:true}}),tx.fitnessProfile.findUnique({where:{userId},select:{waterGoalMl:true}}),tx.bodyMeasurement.findFirst({where:{userId},orderBy:{recordedAt:'desc'},select:{weightKg:true}}),tx.workoutCredit.findMany({where:{userId},select:{day:true}})]);
  const worked=new Set(credits.map(c=>c.day)),byDay=new Map<string,number>();
  for(const l of logs)byDay.set(l.day,(byDay.get(l.day)??0)+l.ml);
  return [...byDay].filter(([d,ml])=>ml>=effectiveWaterMl(profile?.waterGoalMl,weight?.weightKg??null,worked.has(d))).length;
}

// User picks training days directly (Today card). Weekly goal is clamped to the chosen days; profile days/week follows.
export const scheduleSchema=z.object({weekdays:z.array(z.number().int().min(0).max(6)).min(1).max(6).refine(x=>new Set(x).size===x.length)}).strict();
export async function updateSchedule(userId:string,raw:unknown,now=new Date()){
  const input=scheduleSchema.parse(raw);const weekdays=[...input.weekdays].sort((a,b)=>a-b);
  return prisma.$transaction(async tx=>{
    const state=await syncDays(tx,userId,now);
    await tx.fitnessProfile.updateMany({where:{userId},data:{daysPerWeek:weekdays.length}});
    return tx.gameState.update({where:{userId},data:{weekdays,scheduleChosen:true,weeklyGoal:Math.min(state.weeklyGoal,weekdays.length)}});
  });
}
