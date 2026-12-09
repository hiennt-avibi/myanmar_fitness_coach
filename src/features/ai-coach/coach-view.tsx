'use client';
import { useBilling } from '../billing/use-billing';
import { LockedPanel } from '../billing/plans-sheet';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, ChevronLeft, Lightbulb, Settings } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { api, localExercise, trainingApi } from '@/shared/client';
import type { Exercise } from '@/shared/types';
import { errorText, useLanguage } from '@/shared/language';
import type { PlanInput } from '@/server/validation';
import { CoachChat } from './coach-chat';
import { fill, useTrainingLanguage } from '@/shared/training-language';
import { BeeAvatar } from '../gamification/mascot';
import { Modal } from '@/shared/ui';

type CoachExtras = { proposals: { id: string; payload: PlanInput }[]; memories: { id: string; key: string; content: string }[] };
const MEMORY_KEYS = ['injuries', 'preferences', 'schedule', 'user_note'] as const;
type Sheet = 'insights' | 'settings' | null;

export function CoachView() {
  const [library, setLibrary] = useState<Exercise[]>([]);
  const { t, locale } = useLanguage(); const { notify, refresh, go, coachDraft, clearCoachDraft } = useApp();
  const [extras, setExtras] = useState<CoachExtras | null>(null); const [memory, setMemory] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const [savedMemory, setSavedMemory] = useState<Record<string, string>>({}); const [savingMemory, setSavingMemory] = useState(false);
  const changedKeys = MEMORY_KEYS.filter(k => (memory[k] ?? '').trim() !== (savedMemory[k] ?? '').trim());
  const coachLocked = useBilling().locked('ai_coach'); // Premium flag
  const [draft] = useState(coachDraft); const tt = useTrainingLanguage();
  const [insights, setInsights] = useState<{ code: string; values?: Record<string, string | number> }[]>([]);
  const [sheet, setSheet] = useState<Sheet>(null);
  const insightsBtn = useRef<HTMLButtonElement>(null);
  const settingsBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { trainingApi<typeof insights>('insights').then(setInsights).catch(() => {}); }, []);
  async function load() { try { const value = await api<CoachExtras>('coach'); setExtras(value); const notes = Object.fromEntries(MEMORY_KEYS.map(k => [k, value.memories.find(m => m.key === k)?.content ?? ''])); setMemory(notes); setSavedMemory(notes); } catch (error) { notify(errorText(error, t), true); } }
  useEffect(() => { if (coachDraft) clearCoachDraft(); void load(); void api<Exercise[]>('exercises').then(setLibrary).catch(() => {}); }, []);
  async function approve(id: string) {
    if (!confirm(t.approvalConfirm)) return;
    setBusy(true);
    try { await api(`proposals/${id}/approve`, { confirm: true }); await refresh(); await load(); notify(t.savedNotice); go('plans'); }
    catch (error) { notify(errorText(error, t), true); } finally { setBusy(false); }
  }
  async function saveMemory(event: FormEvent) { event.preventDefault(); if (savingMemory || !extras || !changedKeys.length) return; setSavingMemory(true); try { for (const k of changedKeys) { const content = (memory[k] ?? '').trim(); await api('coach/memory', { key: k, content }); setSavedMemory(previous => ({ ...previous, [k]: content })); } notify(t.savedNotice); } catch (error) { notify(errorText(error, t), true); } finally { setSavingMemory(false); } }
  const name = (id: string) => { const e = library.find(x => x.id === id); return e ? localExercise(e, locale).name : t.exercises; };
  function closeSheet() {
    const which = sheet;
    setSheet(null);
    requestAnimationFrame(() => (which === 'insights' ? insightsBtn : settingsBtn).current?.focus());
  }
  const header = <header className="mf-ch-hd">
    <span><button type="button" className="mf-ch-ico" aria-label={t.backToday} onClick={() => go('home')}><ChevronLeft size={22}/></button></span>
    <span className="mf-ch-bee"><h1 className="sr-only">{t.coach}</h1><BeeAvatar mood="happy" size={40} label=""/></span>
    <span className="mf-ch-ac">
      <button type="button" ref={insightsBtn} className="mf-ch-ico" aria-haspopup="dialog" aria-label={t.coachInsights} onClick={() => setSheet('insights')}><Lightbulb size={22}/></button>
      <button type="button" ref={settingsBtn} className="mf-ch-ico" aria-haspopup="dialog" aria-label={t.coachSettings} onClick={() => setSheet('settings')}><Settings size={22}/></button>
    </span>
  </header>;
  const sheets = <>
    {sheet === 'settings' && <Modal title={t.coachSettings} close={closeSheet}>
      <div className="mf-ch-sh">
        <p className="mf-ch-lead">{t.memoryHint}</p>
        <form onSubmit={saveMemory} className="form-stack">{MEMORY_KEYS.map(k => <label key={k}>{tt.memoryFields[k]}<textarea disabled={!extras || savingMemory} aria-label={tt.memoryFields[k]} value={memory[k] ?? ''} onChange={event => setMemory({ ...memory, [k]: event.target.value })} maxLength={500} rows={2} placeholder={tt.memoryHints[k]}/></label>)}
          <button type="submit" className="button primary" disabled={!extras || savingMemory || !changedKeys.length}>{savingMemory ? t.working : t.saveMemory}</button></form>
      </div>
    </Modal>}
    {sheet === 'insights' && <Modal title={t.coachInsights} close={closeSheet}>
      <div className="mf-ch-sh">
        <h2>{t.coachTitle}</h2>
        <p className="mf-ch-lead">{t.coachBody}</p>
        <h3><BeeAvatar mood="happy" size={28} label=""/>{tt.insightsTitle}</h3>
        {insights.length
          ? <ul className="cue-list">{insights.map(i => <li key={i.code}>{fill(tt.insights[i.code as keyof typeof tt.insights] ?? i.code, i.values ?? {})}</li>)}</ul>
          : <p className="mf-ch-empty">{tt.insightsEmpty}</p>}
      </div>
    </Modal>}
  </>;
  if (coachLocked) return <section className="mf-ch">{header}<div className="mf-ch-locked"><LockedPanel feature="ai_coach"/></div>{sheets}</section>;
  const proposals = extras?.proposals.map(proposal => <article className="proposal-card" key={proposal.id}><span className="overline">{t.proposedPlan}</span><h3>{proposal.payload.name}</h3><p>{proposal.payload.goal}</p><p>{proposal.payload.weeks} {t.weeks} · {proposal.payload.days.length} {t.weekdays}</p><details><summary>{t.details}</summary>{proposal.payload.days.map((day, index) => <p key={index}>{t.week} {day.week} · {t.weekdaysShort[day.weekday]}: {day.exercises.map(item => `${name(item.exerciseId)} (${item.sets}×${item.reps})`).join(', ')}</p>)}</details><button className="button primary" disabled={busy} onClick={() => void approve(proposal.id)}><Check size={16}/>{t.approve}</button></article>);
  return <section className="mf-ch">{header}
    <CoachChat layout="screen" onAnswered={() => void load()} initialMessage={draft}>{proposals}</CoachChat>
    {sheets}
  </section>;
}
