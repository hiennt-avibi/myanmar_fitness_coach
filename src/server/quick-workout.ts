import { requireTrainingPlace, modeExerciseFilter } from './training-modes';
import { activeCatalog } from './catalog';
import {getPlan} from './plan';
import {recommendFor,ISOLATION,patternOf} from '@/shared/program';
import {llmBannerPick,bannerPickCached} from './banner-llm';
import {featureOpen,libraryFilter,refundCredits,requireFeature,reserveCredits,stretchAccess} from './billing';
import {FREE_FOCUS,FREE_MOVES} from '@/shared/billing';
import {progressionFor} from './progression';
import {trimToMinutes,minutesFor,applyIntensity,fitMinutes,FIT_SLACK} from '@/shared/plan';
import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';
import { availableAt, cmsPlaced, hasCollectionVideo } from '@/shared/exercise-place';
import { suggestedItem, suggestWorkout } from '@/shared/suggest';
import type { Exercise } from '@/shared/types';
import { buildWeek, bmiOf, secondsFor, MAX_STEP, type DaySplit } from '@/shared/plan';
import { readBodyPreferences, focusMuscles } from '@/shared/body-preferences';
import { startingStep } from '@/shared/training-profile';
import type { Level } from '@/shared/dose';
import { stretchItem, stretchPool } from '@/shared/stretch';
import { exerciseCountFor, workoutMinutesSchema } from '@/shared/workout-length';
import { GROUP_FOCUS, publishedGroupSlug } from './catalog-groups';
import { collectionLocked } from './home-collections';
import { loadPublishedHomeWorkout } from './home-sections';
import { assertFocus, workoutFocusFromMuscles } from './section-muscles';

const SPLIT_OF:Record<string,DaySplit>={all:'full',chest:'chest_focus',back:'back_focus',upperCore:'upper_core'};
const MULTI_FOCUS = /^multi:(?:[a-z]+|group:[a-z0-9-]{1,30})(?:,(?:[a-z]+|group:[a-z0-9-]{1,30})){0,4}$/;
const FOCUS = z.union([z.enum(['stretch','warmup','all','upper','legs','core','abs','glutes','cardio','push','pull','chest','back','arms','upperCore','shoulders']), z.string().regex(GROUP_FOCUS), z.string().regex(MULTI_FOCUS)]);
const MINUTES = workoutMinutesSchema;
function asMove(row: { id: string; name: string; difficulty: string; tracking: string; equipment: unknown; primaryMuscles: unknown; secondaryMuscles: unknown; tags: unknown; guidance: unknown; cmsManaged: boolean; videoUrl: string | null }): Exercise {
  const list = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  const guidance = row.guidance && typeof row.guidance === 'object' ? row.guidance as Exercise['guidance'] : {};
  return { id: row.id, name: row.name, instructions: '', muscles: list(row.primaryMuscles), equipment: list(row.equipment), difficulty: row.difficulty, source: '', sourceUrl: '', attribution: '', dataLicense: '', mediaStatus: '', primaryMuscles: list(row.primaryMuscles), secondaryMuscles: list(row.secondaryMuscles), tags: list(row.tags), tracking: row.tracking, guidance, translations: [], cmsManaged: row.cmsManaged, videoUrl: row.videoUrl };
}
// Curated workouts keep the saved order. Hidden videos and moves the package cannot play are left out.
// The 48 h rotation and the difficulty shift stay on automatic workouts only.
async function curatedQuickWorkout(userId: string, location: 'home' | 'gym', workout: Awaited<ReturnType<typeof loadPublishedHomeWorkout>>) {
  await requireTrainingPlace(location, userId);
  const profile = await prisma.fitnessProfile.findUnique({ where: { userId } });
  if (!profile?.onboarded || profile.intakeVersion !== 1) throw new ApiError(400, 'COMPLETE_PROFILE_FIRST');
  const focus = workout.section.focus?.trim() || null;
  if (collectionLocked(workout.section.access, focus, await featureOpen(userId, 'workout_groups'))) await requireFeature(userId, 'workout_groups');
  const [allowed, modeAllowed] = await Promise.all([libraryFilter(userId), modeExerciseFilter()]);
  const level = (profile.experience === 'intermediate' || profile.experience === 'advanced' ? profile.experience : 'beginner') as Level;
  const items = [];
  for (const row of workout.items) {
    const video = row.catalogVideo;
    if (row.catalogVideoId && (!video || video.status !== 'published' || !video.rightsConfirmed || video.exerciseId !== row.exerciseId)) continue;
    if (!row.catalogVideoId && (row.exercise.cmsManaged || !row.exercise.videoUrl)) continue;
    const move = asMove(row.exercise);
    if (!modeAllowed({ ...move, equipment: move.equipment }) || !allowed(move)) continue;
    if (cmsPlaced(move) && !availableAt(move, location)) continue;
    items.push(suggestedItem(move, level));
  }
  if (!items.length) throw new ApiError(422, 'NOT_ENOUGH_EXERCISES');
  let moreLocked = 0, kept = items;
  if (kept.length > FREE_MOVES && !(await featureOpen(userId, 'full_workout'))) { moreLocked = kept.length - FREE_MOVES; kept = kept.slice(0, FREE_MOVES); }
  const step = profile.planStep >= 0 ? profile.planStep : startingStep(level, {});
  kept = fitMinutes(kept, workout.minutes, Math.max(step, 2), [], true);
  const seconds = secondsFor(kept);
  return { day: 1, week: 1, split: 'full' as const, items: kept, minutes: minutesFor(kept) || Math.max(1, Math.round(seconds / 60)), seconds, requestedMinutes: workout.minutes, location, picker: 'rules' as const, planOverlap: false, moreLocked, mode: 'curated' as const, workoutId: workout.id };
}
export async function previewQuickWorkout(userId: string, raw: unknown) {
  const parsed = z.object({ focus: FOCUS, minutes: MINUTES, location: z.enum(['home','gym']), exerciseId:z.string().max(100).optional(), single:z.boolean().optional(), intensity:z.enum(['light','medium','hard']).optional(), shuffle:z.number().int().min(0).max(5).optional(), exclude:z.array(z.string().max(100)).max(20).optional(), level:z.enum(['beginner','intermediate','advanced']).optional(), workoutId:z.string().trim().min(1).max(100).optional() }).strict().parse(raw);
  let variety = 0, groupCleared = false, input = parsed;
  if (parsed.workoutId) {
    const workout = await loadPublishedHomeWorkout(parsed.workoutId);
    if (workout.section.place !== parsed.location) throw new ApiError(400, 'INVALID_INPUT');
    if (workout.mode === 'curated') return curatedQuickWorkout(userId, parsed.location, workout);
    const sectionFocus = workout.section.focus?.trim() || '';
    if (collectionLocked(workout.section.access, sectionFocus || null, await featureOpen(userId, 'workout_groups'))) await requireFeature(userId, 'workout_groups');
    groupCleared = true;
    const focus = workoutFocusFromMuscles(workout.mode, sectionFocus, workout.section.muscles, workout.muscles);
    const checked = z.object({ focus: FOCUS, minutes: MINUTES }).parse({ focus, minutes: workout.minutes });
    input = { ...parsed, focus: checked.focus, minutes: checked.minutes };
    variety = Math.max(0, workout.position);
  }
  await requireTrainingPlace(input.location, userId);
  const [profile, measurement, all] = await Promise.all([prisma.fitnessProfile.findUnique({where:{userId}}),
    prisma.bodyMeasurement.findFirst({where:{userId},orderBy:{recordedAt:'desc'}}), prisma.exercise.findMany({ where: activeCatalog })]);
  if (!profile?.onboarded || profile.intakeVersion !== 1) throw new ApiError(400, 'COMPLETE_PROFILE_FIRST');
  // Premium moves need the package's full library: an explicit Try is refused, automatic picks leave them out
  const allowed = await libraryFilter(userId);
  if (input.exerciseId) { const ex = all.find(e => e.id === input.exerciseId); if (ex && !allowed(ex)) throw new ApiError(403, 'PREMIUM_REQUIRED', { feature: 'full_library' }); }
  // Premium flags; an explicit "Try" of one exercise stays free
  if(!groupCleared&&!input.exerciseId&&!FREE_FOCUS.includes(input.focus))await requireFeature(userId,'workout_groups');
  if((input.shuffle??0)>0||input.intensity==='light'||input.intensity==='hard'||input.level)await requireFeature(userId,'workout_options');
  const main=await getPlan(userId,input.location);
  const selectedStep=main.adaptive.todayChoice?.lighter?Math.max(0,main.step-1):main.step;
  const body = readBodyPreferences(profile.bodyPreferences), screening = profile.screening as Record<string,boolean>;
  const factors = {age: profile.birthYear ? new Date().getUTCFullYear()-profile.birthYear : null, goal:profile.goal, weightGoal:profile.weightGoal, activityLevel:profile.activityLevel, screened:Object.values(screening).some(Boolean),fatigue:main.tired};
  const lowImpact = factors.screened || (factors.age ?? 0)>=65;
  const modeAllowed = await modeExerciseFilter();
  let library = all.filter(allowed).filter(e => modeAllowed({...e,equipment:e.equipment as string[]})).map(e=>({...e,equipment:e.equipment as string[],primaryMuscles:e.primaryMuscles as string[],secondaryMuscles:e.secondaryMuscles as string[],tags:e.tags as string[],guidance:e.guidance as {perSide?:boolean;home?:unknown[]}}))
;
  // Free workouts (banners, quick, exercise detail) are open to everyone: no level or profile filter on the server.
  // Only the personal plan keeps its rules; the client shows an AI-coach note for moves above the user's level.
  // No restriction on free workouts: prefer moves for the chosen place with video; if that leaves nothing, use any move.
  // a place set in the CMS (Home / Gym / both) is respected here too; only untagged seed moves may borrow from the other place.
  // whole: an exercise the user opened explicitly (Try) is always allowed as the anchor.
  const whole=library, everything=library.filter(e=>!cmsPlaced(e)||availableAt(e,input.location));
  const inPlace=library.filter(e=>availableAt(e,input.location)&&hasCollectionVideo(e));
  library=inPlace;
  // Stretching card: the package's open "Giãn cơ" videos, capped at the length table, repeated in rounds to about
  // the chosen minutes. moreLocked stays 0 so this card never shows "See N more moves".
  if(input.focus==='stretch'&&!input.exerciseId){
    const all=stretchPool(whole), ok=await stretchAccess(userId), open=all.filter(ok);
    if(!open.length)throw new ApiError(422,'NO_EXERCISE_MATCH');
    const picked=open.slice(0,Math.min(exerciseCountFor(input.minutes),open.length));
    const withSets=(sets:number)=>picked.map(e=>({...stretchItem(e),sets}));
    let items=withSets(1);for(let s=2;s<=4&&secondsFor(withSets(s))<=input.minutes*60+FIT_SLACK;s++)items=withSets(s);
    return {day:1,week:1,split:'full' as DaySplit,items,minutes:minutesFor(items),stretches:[],seconds:secondsFor(items),requestedMinutes:input.minutes,location:input.location,picker:'rules' as const,planOverlap:false,moreLocked:0};
  }
  if(input.exerciseId){
    const base=library.find(e=>e.id===input.exerciseId)??whole.find(e=>e.id===input.exerciseId);
    if(!base)throw new ApiError(404,'NOT_FOUND');
    if(!library.some(e=>e.id===base.id))library=[base,...library];
    const rec=recommendFor(base,library,input.location,profile.experience as Level);
    const ids=new Set([base.id,...(input.single?[]:[...rec.sameMuscle,...rec.complementary].map(x=>x.id))]);
    library=library.filter(e=>ids.has(e.id)).map(e=>e.id===input.exerciseId?{...e,tags:e.tags.filter(t=>t!=='warmup'&&t!=='cooldown')}:e); // Explicit Try includes preparation moves; automatic strength selection still excludes them.
  }
  // "Workouts for you" changes every day (Asia/Yangon day number); moves done in the last 48 h are left out first.
  const seed=Math.floor((Date.now()+6.5*3600000)/86400000);
  const recent=await prisma.workoutSet.findMany({where:{session:{userId,status:'completed',endedAt:{gte:new Date(Date.now()-2*86400000)}},completed:true},select:{exerciseId:true},orderBy:{loggedAt:'desc'},take:400});
  // Custom group: only published group:<slug> moves, in place, with video, at the user's level, skipping the last 48 h.
  // Too few of those returns a message instead of an empty session or moves from another group.
  if(GROUP_FOCUS.test(input.focus)&&!input.exerciseId){
    if(!await publishedGroupSlug(input.focus.slice('group:'.length)))throw new ApiError(400,'FOCUS_UNKNOWN');
    const avoid=new Set(recent.map(x=>x.exerciseId));
    const fresh=inPlace.filter(e=>!avoid.has(e.id)&&(e.tags as string[]).includes(input.focus));
    const level=profile.experience as Level;
    const s=suggestWorkout(fresh as unknown as Exercise[],{focus:input.focus,minutes:input.minutes,location:input.location,level});
    if(!s.items.length)throw new ApiError(422,'NOT_ENOUGH_EXERCISES');
    return {...s,requestedMinutes:input.minutes,location:input.location};
  }
  // multi: focuses skip the weekly plan builder and use the suggestion pool for every listed key.
  if(input.focus.startsWith('multi:')&&!input.exerciseId){
    await assertFocus(input.focus);
    const avoid=new Set(recent.map(x=>x.exerciseId));
    const fresh=inPlace.filter(e=>!avoid.has(e.id));
    const level=profile.experience as Level;
    let s=suggestWorkout(fresh as unknown as Exercise[],{focus:input.focus,minutes:input.minutes,location:input.location,level});
    if(!s.items.length)s=suggestWorkout(everything as unknown as Exercise[],{focus:input.focus,minutes:input.minutes,location:input.location,level,anyPlace:true});
    if(!s.items.length)throw new ApiError(422,'NOT_ENOUGH_EXERCISES');
    return {...s,requestedMinutes:input.minutes,location:input.location};
  }
  // banners: body-weight moves with video are passed too, so a thin gym group (beginner chest/back) can add push-ups
  const bodyweight=input.exerciseId?[]:everything.filter(e=>availableAt(e,'home')&&hasCollectionVideo(e)&&!library.includes(e));
  // free-workout choices: lighter/harder moves the step one down/up (never harder for health-screened or 65+ users);
  // "Change moves" (shuffle) treats the moves just shown as done so different ones come first
  // Workouts level chips (owner check 2026-12-03): a chosen level moves the step into that level's band (beginner 0-3,
  // intermediate 4-6, advanced 7-8), so its moves can appear; health-screened or 65+ users are never raised above their own step.
  const BAND:Record<string,[number,number]>={beginner:[0,3],intermediate:[4,6],advanced:[7,MAX_STEP]};
  const levelStep=input.level?(()=>{const [lo,hi]=BAND[input.level];const s=Math.min(hi,Math.max(lo,selectedStep));return lowImpact?Math.min(s,selectedStep):s;})():selectedStep;
  const step=Math.max(0,Math.min(MAX_STEP,levelStep+(input.intensity==='light'?-1:input.intensity==='hard'&&!lowImpact?1:0)));
  // workoutId on an automatic workout keeps Workout 1/2/3 apart (position * 13) without counting as Change moves.
  const daySeed=seed+(input.shuffle??0)*13+variety*13;
  // moves of today's open plan day are left out, so the free workout adds something different from the plan
  const yangon=(d:Date|string)=>new Date(d).toLocaleDateString('en-CA',{timeZone:'Asia/Yangon'}), today=yangon(new Date());
  const planToday=input.exerciseId?[]:main.days.filter(d=>(d.day===main.current&&d.open)||(d.done&&d.doneOn&&yangon(d.doneOn)===today));
  const avoid=[...recent.map(x=>x.exerciseId),...planToday.flatMap(d=>d.items.map(i=>i.id)),...(input.exclude??[])];
  const split=SPLIT_OF[input.focus]??input.focus as DaySplit, full=[...library,...bodyweight];
  const build=(pick?:string[],onPool?:Parameters<typeof buildWeek>[0]['onPool'])=>buildWeek({program:'personal',daysPerWeek:1,library:full,location:input.location,step,bmi:bmiOf(measurement?.weightKg,profile.heightCm),week:profile.planWeek,sessionMinutes:input.minutes,lowImpact,priorityMuscles:focusMuscles(body),factors,splitOverride:split,seed:daySeed,recentExerciseIds:avoid,pick,onPool})[0];
  let pool:{id:string;fresh:boolean}[]=[],want=0,keep:string[]=[];
  let day=build(undefined,(p,w,k)=>{pool=p;want=w;keep=k;}), picker:'llm'|'rules'='rules';
  // speed (owner 2026-12-04): opening a card uses the rules pick at once; the AI coach arranges moves only when the user
  // taps "Change moves" (Premium workout_options; spends the CMS workout_pick credits, refunded when the AI does not answer)
  if(!input.exerciseId&&day&&(input.shuffle??0)>0){
    const byId=new Map(full.map(e=>[e.id,e]));
    const key=[userId,input.focus,input.location,input.minutes,step,daySeed,[...new Set(avoid)].sort().join(',')].join('|');
    // AI arrangement spends its CMS credit cost (0 by default: workouts are free); without credits the rules pick
    const cached=bannerPickCached(key);
    const hold=cached?null:await reserveCredits(userId,'workout_pick').catch(()=>undefined);
    const pick=hold===undefined?null:await llmBannerPick({userId,key,day:seed,focus:input.focus,location:input.location,want,keep,pool:pool.map(p=>({...p,name:byId.get(p.id)?.name,level:byId.get(p.id)?.difficulty,muscles:byId.get(p.id)?.primaryMuscles??[],compound:!ISOLATION.has(patternOf(byId.get(p.id)??{id:p.id}))}))});
    if(pick){const d=build(pick);if(d?.items.length){day=d;picker='llm';}}
    if(hold&&picker!=='llm')await refundCredits(hold);
  }
  // the plan already trained these muscles today: the intro says these are extra, different moves
  const planMuscles=new Set(planToday.filter(d=>d.done).flatMap(d=>d.items.flatMap(i=>library.find(e=>e.id===i.id)?.primaryMuscles.slice(0,1)??[])));
  const planOverlap=!!day?.items.some(i=>full.find(e=>e.id===i.id)?.primaryMuscles.some(m=>planMuscles.has(m)));
  if(input.exerciseId && day){const base=library.find(e=>e.id===input.exerciseId)!;const anchor=buildWeek({program:'personal',daysPerWeek:1,library:[base],location:input.location,step:selectedStep,bmi:null,week:profile.planWeek,sessionMinutes:input.minutes,factors})[0]?.items[0]??suggestedItem(base as unknown as Exercise,profile.experience as Level);day.items=trimToMinutes([anchor,...day.items.filter(i=>i.id!==input.exerciseId)],input.minutes);day.minutes=minutesFor(day.items);}
  if(input.location==='gym'&&day?.items.length){const loads=await progressionFor(userId,day.items.map(i=>i.id));day.items=day.items.map(i=>({...i,weightKg:(main.adaptive.decision.change!=='same'&&loads[i.id]?.suggestion?.note==='ADD_LOAD')?Math.max(0,...(loads[i.id]?.suggestion?.previous??[]).map(s=>s.weightKg)):loads[i.id]?.suggestion?.weightKg??0}));day.items=trimToMinutes(day.items,input.minutes);day.minutes=minutesFor(day.items);}
  // Light / Hard: one set less or more per move, shorter or longer work, more or less rest (the length can change);
  // never harder for health-screened or 65+ users
  // Light / Hard change each set (work or reps, rest); every free workout then plays within +-1.5 min of the chosen
  // length: more rounds, then extra moves of the same focus (a second pick without today's moves), never harder for
  // health-screened or 65+ users
  if(day?.items.length&&!input.exerciseId){const it=input.intensity==='hard'&&lowImpact?'medium':input.intensity??'medium';
    const want=exerciseCountFor(input.minutes);
    const extras=day.items.length<want?(buildWeek({program:'personal',daysPerWeek:1,library:full,location:input.location,step,bmi:bmiOf(measurement?.weightKg,profile.heightCm),week:profile.planWeek,sessionMinutes:input.minutes,lowImpact,priorityMuscles:focusMuscles(body),factors,splitOverride:split,seed:daySeed+7,recentExerciseIds:[...avoid,...day.items.map(i=>i.id),...day.items.map(i=>i.id)]})[0]?.items??[]).filter(x=>!day!.items.some(i=>i.id===x.id)):[];
    const seen=new Set(day.items.map(i=>i.id));
    for(const extra of extras){if(day.items.length>=want)break;if(seen.has(extra.id))continue;seen.add(extra.id);day.items.push(extra);}
    if(day.items.length>want)day.items=day.items.slice(0,want);
    day.items=applyIntensity(day.items,it,input.minutes,Math.max(step,2),[]);day.minutes=minutesFor(day.items);}
  // Free package (when the CMS limits full_workout): the first FREE_MOVES moves (one per named group comes first), refitted
  // to the chosen length; the client shows a locked "See more" row for the rest
  let moreLocked=0;
  if(day?.items.length&&!input.exerciseId&&day.items.length>FREE_MOVES&&!(await featureOpen(userId,'full_workout'))){moreLocked=day.items.length-FREE_MOVES;day.items=fitMinutes(day.items.slice(0,FREE_MOVES),input.minutes,step);day.minutes=minutesFor(day.items);}
  if (!day?.items.length) {
    // the plan builder found nothing (e.g. gym core/cardio): build the session from suggestions, any place if needed
    const level=profile.experience as Level, focus=input.focus, minutes=input.minutes;
    const anchor=input.exerciseId?whole.find(e=>e.id===input.exerciseId) as unknown as Exercise|undefined:undefined;
    let s=suggestWorkout(inPlace as unknown as Exercise[],{focus,minutes,location:input.location,level,anchor});
    if(!s.items.length)s=suggestWorkout(everything as unknown as Exercise[],{focus,minutes,location:input.location,level,anchor,anyPlace:true});
    if(!s.items.length)throw new ApiError(422,'NO_EXERCISE_MATCH');
    return {...s,requestedMinutes:minutes,location:input.location};
  }
  // free workouts have no closing stretches (owner 2026-12-04: only plan sessions end with stretching)
  return {...day,seconds:secondsFor(day.items),requestedMinutes:input.minutes,location:input.location,picker,planOverlap,moreLocked};
}
