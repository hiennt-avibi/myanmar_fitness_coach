'use client';
import dynamic from 'next/dynamic';
import { Dumbbell, ChartNoAxesCombined, Home, UserRound, Droplets, CalendarCheck } from '@/shared/app-icons';
import { track, setAnalyticsSignedIn } from '@/shared/analytics';
import { authRequest } from '@/shared/auth-request';
import { isMember, needsOnboarding, MEMBER_DESTINATIONS, SIGN_IN_DESTINATION } from '@/shared/member-access';
import { PublicApp } from './home/public-home';
import { usePressFeedback } from '@/shared/use-press-feedback';
import { warmApp } from '@/shared/warmup';
import { BeeTip } from './gamification/bee-tip';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Activity, ArrowLeft, BookOpen, CalendarDays, LogOut, MessageCircle, ArrowUpRight, Compass, Target } from 'lucide-react';
import { useFxOnView } from '@/shared/fx';
import { HomeView } from './home/home-view';
import { LanguageProvider, useLanguage, errorText } from '@/shared/language';
import { AppContext, type View, type TrainPreset } from '@/shared/app-context';
import { api } from '@/shared/client';
import type { Bootstrap, Workout } from '@/shared/types';
import { Logo, Empty } from '@/shared/ui';
import { LockedPanel, PlansSheet } from './billing/plans-sheet';
import { openPlans, useBilling } from './billing/use-billing';
import { GameView,CompletionCelebration } from './gamification/game-view';
import { useTrainingLanguage } from '@/shared/training-language';
import { useNavHold } from '@/shared/hide-nav';
import { Award } from 'lucide-react';

// Screens other than Today load on demand (owner request 2026-12-03: lighter first load).
function ViewLoading() { return <div className="view-loading" role="status" aria-busy="true"/>; }
const TargetView = dynamic(() => import('./target/target-view').then(m => m.TargetView), { loading: ViewLoading });
const OnboardingStart = dynamic(() => import('./onboarding/welcome').then(m => m.OnboardingStart), { loading: ViewLoading });
const AiPlanOverlay = dynamic(() => import('./plan/ai-plan-overlay').then(m => m.AiPlanOverlay), { loading: ViewLoading });
const PlanScreen = dynamic(() => import('./plan/plan-screen').then(m => m.PlanScreen), { loading: ViewLoading });
const PlanView = dynamic(() => import('./plan/plan-view').then(m => m.PlanView), { loading: ViewLoading });
const GuidedPlayer = dynamic(() => import('./plan/guided-player').then(m => m.GuidedPlayer), { loading: ViewLoading });
const DiscoverView = dynamic(() => import('./discover/discover-view').then(m => m.DiscoverView), { loading: ViewLoading });
const WaterView = dynamic(() => import('./water/water-view').then(m => m.WaterView), { loading: ViewLoading });
const MeView = dynamic(() => import('./me/me-view').then(m => m.MeView), { loading: ViewLoading });
const JourneyView = dynamic(() => import('./me/journey-view').then(m => m.JourneyView), { loading: ViewLoading });
const ProfileView = dynamic(() => import('./profile/profile-view').then(m => m.ProfileView), { loading: ViewLoading });
const ExerciseView = dynamic(() => import('./exercises/exercise-view').then(m => m.ExerciseView), { loading: ViewLoading });
const PlansView = dynamic(() => import('./workout-planner/plans-view').then(m => m.PlansView), { loading: ViewLoading });
const SessionView = dynamic(() => import('./workout-session/session-view').then(m => m.SessionView), { loading: ViewLoading });
const CoachView = dynamic(() => import('./ai-coach/coach-view').then(m => m.CoachView), { loading: ViewLoading });
const InboxView = dynamic(() => import('./gamification/inbox-view').then(m => m.InboxView), { loading: ViewLoading });
const TrainingHub = dynamic(() => import('./training/training-hub').then(m => m.TrainingHub), { loading: ViewLoading });
const ProgressCharts = dynamic(() => import('./progress/progress-charts').then(m => m.ProgressCharts), { loading: ViewLoading });
const CreditsView = dynamic(() => import('./credits-view').then(m => m.CreditsView), { loading: ViewLoading });
const PublicBilling = dynamic(() => import('./billing/public-billing').then(m => m.PublicBilling), { loading: ViewLoading });

export function FitnessApp({ billingPage = false }: { billingPage?: boolean }) { return <LanguageProvider><Shell billingPage={billingPage}/></LanguageProvider>; }
function Shell({ billingPage }: { billingPage: boolean }) {
  usePressFeedback();
  useFxOnView(); // one-shot micro-interactions on cards when they scroll into view
  const trainText=useTrainingLanguage();
  const [celebration,celebrate]=useState<{awarded:boolean;xp:number;streak?:number}|null>(null);
  const { t, locale } = useLanguage();
  const [data, setData] = useState<Bootstrap | null>(null), [loading, setLoading] = useState(true), [view, setView] = useState<View>('home');
  const [exerciseId, setExerciseId] = useState(''), [coachDraft, setCoachDraft] = useState(''), [trainPreset, setTrainPreset] = useState<TrainPreset | null>(null);
  const [sessionId, setSessionId] = useState(''), [plannerOpen, setPlanner] = useState(false), [notice, setNotice] = useState('');
  const notify = useCallback((message: string) => { setNotice(message); setTimeout(() => setNotice(''), 6000); }, []);
  // Ask Better Auth first (200 with null when signed out) so a signed-out visit makes no 401 calls.
  const refresh = useCallback(async (requireSession = false) => { try {
    const { response, body: session } = await authRequest<{ user?: { isAnonymous?: boolean } } | null>('/api/auth/get-session', {}, billingPage ? 5000 : 15000);
    if (!response.ok) throw Error('SESSION_UNAVAILABLE');
    if (!isMember(session?.user)) { setData(null); setAnalyticsSignedIn(false); if (requireSession) throw Error('SESSION_UNAVAILABLE'); return; }
    const { response: bootstrapResponse, body: result } = await authRequest<Bootstrap & { error?: string }>('/api/fitness/bootstrap');
    if (!bootstrapResponse.ok) throw Error(result.error ?? 'REQUEST_FAILED');
    setData(result); setAnalyticsSignedIn(true);
  } catch(error) { if(error instanceof Error&&error.message==='UNAUTHORIZED') { setData(null); setAnalyticsSignedIn(false); } if (requireSession) throw error; } finally { setLoading(false); } }, [billingPage]);
  useEffect(() => { try { if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js'); } catch { /* optional */ } }, []);
  const navHold = useNavHold();
  // Keep the clearance variable equal to the bar that is actually on screen. Hidden bars (player, onboarding, billing, child screens, desktop) contribute 0.
  useLayoutEffect(() => {
    const nav = document.querySelector<HTMLElement>('.app-shell .mobile-nav');
    if (!nav) return;
    const root = document.documentElement;
    const apply = () => {
      const shown = getComputedStyle(nav).display !== 'none';
      root.style.setProperty('--mf-nav-h', shown ? `${Math.ceil(nav.getBoundingClientRect().height)}px` : '0px');
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(nav);
    addEventListener('resize', apply);
    return () => { observer.disconnect(); removeEventListener('resize', apply); };
  }, [loading, data?.user.id, view, navHold]);
  useEffect(() => { if (data) warmApp(); }, [!!data]);
  // After the first screen is idle, fetch the three other bottom-nav tabs so switching tabs is instant.
  useEffect(() => { if (!data) return; const go = () => { void import('./discover/discover-view'); void import('./me/journey-view'); void import('./me/me-view'); };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 2500); }, [!!data]);
  const go = useCallback((next: View) => {
    const order: View[] = ['home', 'myplan', 'discover', 'journey', 'me'];
    if (next === view) { window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); return; }
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!doc.startViewTransition || reduced || next === view) { setView(next); return; }
    const a = order.indexOf(view), b = order.indexOf(next);
    // Material motion: tab <-> tab = fade through; tab -> inner screen = shared axis forward; inner -> tab = back.
    document.documentElement.dataset.navKind = a >= 0 && b >= 0 ? 'tab' : b < 0 ? 'push' : 'pop';
    document.documentElement.dataset.navDir = a >= 0 && b >= 0 ? (b > a ? 'forward' : 'back') : b < 0 ? 'forward' : 'back';
    // an interrupted transition (rotation, resize, fast taps) is harmless: swallow its rejected promises
    const vt = doc.startViewTransition(() => flushSync(() => setView(next))) as { ready?: Promise<void>; finished?: Promise<void> } | undefined;
    vt?.ready?.catch(() => {}); vt?.finished?.catch(() => {});
  }, [view]);
  useEffect(() => { if (!data) return; try { const next = sessionStorage.getItem(SIGN_IN_DESTINATION) as View; if (MEMBER_DESTINATIONS.includes(next)) { sessionStorage.removeItem(SIGN_IN_DESTINATION); go(next); } } catch { /* optional */ } }, [data?.user.id]);
  const screenStart = useRef<{ view: View; at: number } | null>(null);
  useEffect(() => {
    if (!data) return;
    const prev = screenStart.current;
    if (prev && prev.view !== view) { const s = Math.round((Date.now() - prev.at) / 1000); if (s >= 1) track({ name: 'screen_time', screen: prev.view, props: { s: Math.min(s, 1800) } }); }
    if (!prev || prev.view !== view) { screenStart.current = { view, at: Date.now() }; track({ name: 'screen_view', screen: view }); }
  }, [view, !!data]);
  useEffect(() => {
    const onVisibility = () => { const cur = screenStart.current; if (!cur) return;
      if (document.visibilityState === 'hidden') { const s = Math.round((Date.now() - cur.at) / 1000); if (s >= 1) track({ name: 'screen_time', screen: cur.view, props: { s: Math.min(s, 1800) } }); }
      cur.at = Date.now(); };
    addEventListener('visibilitychange', onVisibility); return () => removeEventListener('visibilitychange', onVisibility);
  }, []);
  useEffect(() => { void refresh();const requested = new URLSearchParams(window.location.search).get('view') as View; if (MEMBER_DESTINATIONS.includes(requested)) go(requested); }, [refresh]);
  useEffect(() => { if (!data?.profile?.onboarded) return; try { if (sessionStorage.getItem('mingalar-link-google')) { sessionStorage.removeItem('mingalar-link-google'); sessionStorage.setItem('mingalar-focus-google', '1'); go('profile'); } } catch { /* optional */ } }, [data?.profile?.onboarded]);
  const [listMode, setListMode] = useState(false);
  const workoutOrigin = useRef<View>('home');
  const openWorkout = (id: string) => { if (view !== 'workout') workoutOrigin.current = view; setSessionId(id); setListMode(false); go('workout'); };
  const start = async (dayId: string) => { try { const result = await api<{id: string}>('sessions', { dayId }); await refresh(); openWorkout(result.id); } catch (e) { notify(errorText(e, t)); } };
  // Four tabs (DESIGN.md section 6): Today, Workouts, Progress, Me. Other screens are reached from these.
// Five tabs (owner-approved prototype 2026-12-03): Today, Personal (plan), Workouts, Progress, Me.
const navigation = [{id:'home', icon:Home}, {id:'myplan', icon:CalendarCheck}, {id:'discover', icon:Dumbbell}, {id:'journey', icon:ChartNoAxesCombined}, {id:'me', icon:UserRound}] as const;
const TAB_OF: Partial<Record<View, View>> = { water: 'home', target: 'myplan', coach: 'home', train: 'discover', exercises: 'discover', plans: 'myplan', progress: 'journey', achievements: 'journey', inbox: 'me', profile: 'me', credits: 'me' };
  const customLocked = useBilling(!!data).locked('custom_workout'); // package benefit (open to all unless the CMS limits it)
  if (loading) return <div className="loading-screen skeleton-shell" aria-busy="true" aria-label={t.loading}><div className="sk-top"><Logo/></div><div className="sk sk-title"/><div className="sk sk-hero"/><div className="sk-row"><div className="sk sk-card"/><div className="sk sk-card"/></div><div className="sk sk-line"/><div className="sk sk-line short"/><div className="sk-tabbar">{[0,1,2,3,4].map(i => <span key={i} className="sk sk-tab"/>)}</div></div>;
  if (!data) return billingPage ? <PublicBilling signedIn={() => refresh(true)}/> : <PublicApp signedIn={() => refresh(true)}/>;
  const needsSetup = needsOnboarding(data.profile);
  return <AppContext.Provider value={{data,refresh,go,start,openWorkout,notify,celebrate,newPlan:()=>{go('plans');setPlanner(true);},exerciseId,openExercise:(id:string)=>{track({name:'exercise_opened'});setExerciseId(id);go('exercises');},openCoach:(draft:string)=>{setCoachDraft(draft);go('coach');},coachDraft,clearCoachDraft:()=>setCoachDraft(''),trainPreset,openTrain:(p:TrainPreset)=>{if(customLocked){openPlans('custom_workout');return;}setTrainPreset(p);go('train');},clearTrainPreset:()=>setTrainPreset(null),workoutOrigin:workoutOrigin.current}}><div className={`app-shell ${billingPage && !needsSetup ? 'billing-route' : ''} ${needsSetup?'onboarding-mode':''} ${view==='workout'?'focus-mode':''} ${view==='home'&&!needsSetup&&!billingPage?'home-route':''} ${(TAB_OF[view] || navHold) ? 'nav-hidden' : ''}`}><aside className="sidebar"><Logo/><p className="sidebar-label">{t.subtitle}</p><nav>{navigation.map(({id,icon:Icon})=><button key={id} className={(TAB_OF[view]??view)===id?'active':''} onClick={()=>go(id)}><Icon size={20}/>{trainText.ux.nav[id]}</button>)}</nav><div className="sidebar-bottom"><button onClick={()=>go('profile')}><UserRound size={19}/>{t.profile}</button>{!data.user.isAnonymous&&<button onClick={async()=>{await fetch('/api/auth/sign-out',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});await refresh();}}><LogOut size={19}/>{t.logout}</button>}</div></aside><div className="main-column"><main className="page-transition">{needsSetup ? <OnboardingStart doneView={view}/> : billingPage ? <PlansSheet/> :view==='profile'?<ProfileView/>:view==='home'?<HomeView/>:view==='myplan'?<PlanScreen/>:view==='discover'?<DiscoverView/>:view==='water'?<WaterView/>:view==='target'?<TargetView/>:view==='me'?<MeView/>:view==='journey'?<JourneyView/>:view==='train'?(customLocked?<><button type="button" className="text-button back-link" onClick={()=>go('discover')}><ArrowLeft size={18}/>{trainText.back}</button><LockedPanel feature="custom_workout"/></>:<TrainingHub/>):view==='exercises'?<ExerciseView/>:view==='plans'?<PlansView plannerOpen={plannerOpen} closePlanner={()=>setPlanner(false)}/>:view==='workout'?(listMode?<SessionView sessionId={sessionId}/>:<GuidedPlayer sessionId={sessionId} listView={()=>setListMode(true)}/>):view==='coach'?<CoachView/>:view==='achievements'?<GameView screen={view}/>:view==='inbox'?<InboxView/>:view==='credits'?<CreditsView/>:<Overview progress={view==='progress'} data={data} go={go} openWorkout={openWorkout} notify={notify} refresh={refresh}/>}</main></div><nav className="mobile-nav">{navigation.map(({id,icon:Icon})=><button key={id} className={(TAB_OF[view]??view)===id?'active':''} onClick={()=>go(id)}><Icon size={20}/><span>{trainText.ux.nav[id]}</span></button>)}</nav>{!billingPage&&data.profile?.onboarded&&data.profile.intakeVersion===1&&<AiPlanOverlay hold={view==='workout'}/>}{celebration&&<CompletionCelebration reward={celebration} close={()=>celebrate(null)}/>} {notice&&<div className="toast" role="status">{notice}</div>}</div></AppContext.Provider>;
}
function Overview({progress,data,go,openWorkout,notify,refresh}:{progress:boolean;data:Bootstrap;go:(v:View)=>void;openWorkout:(id:string)=>void;notify:(s:string)=>void;refresh:()=>Promise<void>}) {
  const {t,locale}=useLanguage(); const [history,setHistory]=useState<Workout[]>([]),[weight,setWeight]=useState(''),[waist,setWaist]=useState('');
  const tt=useTrainingLanguage();
  useEffect(()=>{api<Workout[]>('history').then(setHistory).catch(()=>{});},[data.stats.completed]);
  const unit=data.profile?.weightUnit??'kg';
  return <>{progress&&<button type="button" className="text-button back-link" onClick={()=>go('journey')}><ArrowLeft size={18}/>{tt.back}</button>}<div className="page-heading"><span className="overline">{progress?t.progress:t.today}</span><h1>{progress?t.progressTitle:t.heroTitle}</h1><p>{t.heroBody}</p></div>{progress&&<BeeTip context="progress"/>}{progress&&<ProgressCharts/>}{!progress&&<section className="hero panel"><div><span className="eyebrow">{t.welcomeTag}</span><h2>{t.yourPlans}</h2><p>{t.noPlansHint}</p><button className="button lime" onClick={()=>go('plans')}>{t.startPlan}<ArrowUpRight size={18}/></button>{data.activeSession&&<button className="button ghost" onClick={()=>openWorkout(data.activeSession!.id)}>{t.resume}</button>}</div><svg className="hero-art" viewBox="0 0 240 180" aria-hidden="true"><circle cx="120" cy="90" r="78" fill="none" stroke="currentColor" opacity=".2"/><path d="M30 110h40l22-55 30 85 22-62 20 32h46" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/></svg></section>}<div className="stats-grid">{[[t.workouts,data.stats.completed],[t.streak,data.stats.streak],[t.loggedSets,data.stats.sets]].map(([label,value])=><div className="panel stat" key={label}><span>{label}</span><strong>{value}</strong><Activity size={20}/></div>)}</div><div className="dashboard-grid"><section className="panel"><div className="section-heading"><h2>{t.yourWeek}</h2><span className="muted small">{t.weeklyHint.replace('Asia/Yangon',data.profile?.timezone??'Asia/Yangon')}</span></div><div className="week-chart">{data.stats.week.map(day=><div key={day.date}><strong>{day.count}</strong><div className="bar-track"><div style={{height:`${Math.max(3,day.count/Math.max(1,...data.stats.week.map(x=>x.count))*100)}%`}}/></div><small>{new Date(`${day.date}T12:00:00+06:30`).toLocaleDateString(locale,{weekday:'short',timeZone:data.profile?.timezone??'Asia/Yangon'})}</small></div>)}</div></section><section className="panel body-weight"><h2>{t.bodyTracking}</h2><strong>{data.measurements[0]?`${(data.measurements[0].weightKg*(unit==='lb'?2.2046226218:1)).toFixed(1)} ${unit}`:'—'}</strong><p className="muted small">{data.measurements[0]?t.latestWeight:t.noWeight}{data.measurements.find(m=>m.waistCm)?` · ${tt.waistLatest}: ${data.measurements.find(m=>m.waistCm)!.waistCm} cm`:''}</p><form onSubmit={async e=>{e.preventDefault();try{await api('measurements',{weight:Number(weight),unit,waistCm:waist?Number(waist):null});setWeight('');setWaist('');await refresh();notify(t.savedNotice);}catch(e){notify(errorText(e,t));}}}><label>{t.weight} ({unit})<input type="number" min={unit==='kg'?20:45} max={unit==='kg'?350:770} step="0.1" value={weight} onChange={e=>setWeight(e.target.value)} required/></label><label>{tt.waistLabel}<input type="number" min={40} max={200} step="0.5" value={waist} onChange={e=>setWaist(e.target.value)} placeholder={tt.waistHint}/></label><button className="button secondary">{t.addWeight}</button></form></section></div><section className="panel history-panel"><div className="section-heading"><h2>{t.history}</h2><span className="badge">{data.stats.completed}</span></div>{!history.length?<Empty title={t.noHistory}/>:history.map(workout=><button className="history-row" key={workout.id} onClick={()=>openWorkout(workout.id)}><span className="history-icon"><CalendarDays size={20}/></span><span><strong>{workout.plan.name}</strong><small>{new Date(workout.startedAt).toLocaleDateString(locale,{timeZone:data.profile?.timezone??'Asia/Yangon'})} · {workout.sets.length} {t.loggedSets}</small></span><span className="badge">{workout.status==='completed'?t.completed:t.active}</span><ArrowUpRight size={18}/></button>)}</section></>;
}

