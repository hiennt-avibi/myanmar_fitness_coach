'use client';
import { useEnglishServerVoice } from '@/shared/voice';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUp, Square, Volume2 } from 'lucide-react';
import { useRef as useAudioRef } from 'react';
import { api, trainingApi } from '@/shared/client';
import { useApp } from '@/shared/app-context';
import { coachActions } from '@/locales/coach-actions';
import type { CoachAction } from '@/server/agent';
import { errorText, useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { BeeAvatar, BeeFigure } from '../gamification/mascot';
import { loadBilling, openPlans } from '../billing/use-billing';
import { CreditCost } from '../billing/plans-sheet';
import { BillingCoachNotice } from '../billing/billing-notice';
import { plansUi } from '@/locales/plans-ui';

type Message = { id: string; role: string; content: string; pending?: boolean; failed?: boolean; actions?: CoachAction[] };
export type CoachState = { configured: boolean; messages: Message[] };

// Optimistic chat: the user's message appears immediately, then the Bee "thinking" row,
// then the answer. Enter sends, Shift+Enter adds a line, IME composition never sends.
export function CoachChat({ exerciseId, quickActions = [], compact = false, layout = 'default', onAnswered, initialMessage = '', children }: { exerciseId?: string; quickActions?: string[]; compact?: boolean; layout?: 'default' | 'screen'; onAnswered?: () => void; initialMessage?: string; children?: ReactNode }) {
  const { t, locale } = useLanguage(); const tt = useTrainingLanguage();
  const [noCredits, setNoCredits] = useState(false);
  const [state, setState] = useState<CoachState | null>(null); const [message, setMessage] = useState(initialMessage); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  // one-tap actions from the coach: nothing is saved until the user taps (same endpoints as Personal / Me)
  const { go, notify, refresh } = useApp(), ca = coachActions[locale === 'my-MM' ? 'my' : 'en'];
  const [doneActs, setDoneActs] = useState<string[]>([]), [actBusy, setActBusy] = useState('');
  async function runAction(key: string, a: CoachAction) {
    if (a.kind === 'open') { go(a.screen); return; }
    if (actBusy) return; setActBusy(key);
    try { if (a.kind === 'swap') await trainingApi('plan/swap', { from: a.from, to: a.to, location: a.location }); else await trainingApi('prefs', { sessionMinutes: a.minutes });
      setDoneActs(d => [...d, key]); notify(ca.saved); void refresh(); }
    catch { notify(ca.failed, true); } finally { setActBusy(''); }
  }
  // Read coach answers aloud: Burmese answers use the server voice; English uses the device speech engine.
  const audio = useAudioRef<HTMLAudioElement | null>(null); const [speaking, setSpeaking] = useState('');
  const stopVoice = () => { audio.current?.pause(); audio.current = null; if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); setSpeaking(''); };
  const enVoice = useEnglishServerVoice();
  const speak = (m: Message) => {
    if (speaking === m.id) { stopVoice(); return; }
    stopVoice(); setSpeaking(m.id);
    if (m.id.startsWith('answer-') || (!/[က-႟]/.test(m.content) && !enVoice)) {
      if (typeof speechSynthesis === 'undefined') { setSpeaking(''); return; }
      const u = new SpeechSynthesisUtterance(m.content.slice(0, 1500)); u.lang = /[က-႟]/.test(m.content) ? 'my-MM' : 'en-US'; u.onend = () => setSpeaking(''); speechSynthesis.speak(u); return;
    }
    const a = new Audio(`/api/training/tts/message/${encodeURIComponent(m.id)}`); audio.current = a;
    a.onended = () => setSpeaking(''); a.onerror = () => { setSpeaking(''); setError(tt.voiceUnavailable); };
    void a.play().catch(() => setSpeaking(''));
  };
  const path = exerciseId ? `coach?exerciseId=${encodeURIComponent(exerciseId)}` : 'coach';
  const load = async () => { try { const value = await api<CoachState>(path); setState(value); } catch (e) { setError(errorText(e, t)); } };
  useEffect(() => { void load(); }, [exerciseId]);
  useEffect(() => {
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    end.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [state?.messages.length, busy]);
  async function send(text: string) {
    const content = text.trim(); if (busy || !state?.configured || !content) return;
    setBusy(true); setError(''); setNoCredits(false); setMessage('');
    const temp: Message = { id: `pending-${Date.now()}`, role: 'user', content, pending: true };
    setState(s => s && { ...s, messages: [...s.messages, temp] });
    try {
      const { answer, id, actions } = await api<{ answer: string; id?: string; actions?: CoachAction[] }>('coach/chat', { message: content, locale, ...(exerciseId ? { exerciseId } : {}) });
      setState(s => s && { ...s, messages: [...s.messages.map(m => m.id === temp.id ? { ...m, pending: false } : m), { id: id ?? `answer-${Date.now()}`, role: 'assistant', content: answer, actions }] });
      onAnswered?.(); void loadBilling(true);
    } catch (e) {
      setState(s => s && { ...s, messages: s.messages.map(m => m.id === temp.id ? { ...m, pending: false, failed: true } : m) });
      const code = e instanceof Error ? e.message : '', pu = plansUi[locale === 'my-MM' ? 'my' : 'en'];
      // out of credits: the coach says so in the chat with a Buy credits button (no jump to another page)
      setMessage(content); setNoCredits(code === 'NO_CREDITS'); setError(code === 'NO_CREDITS' ? '' : code === 'PREMIUM_REQUIRED' ? pu.lockedBody : errorText(e, t));
      if (code === 'NO_CREDITS') void loadBilling(true);
      if (code === 'PREMIUM_REQUIRED') { void loadBilling(true); openPlans('ai_coach'); }
    } finally { setBusy(false); }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); void send(message); };
  const screen = layout === 'screen';
  const placeholder = screen ? t.askCoach : t.chatPlaceholder;
  const rows = (
    !state ? <p>{t.loading}</p> : state.messages.length ? state.messages.map(item => <div className={`message ${item.role} ${item.failed ? 'failed' : ''}`} key={item.id} data-pending={item.pending ? 'true' : undefined}>
      {!screen && item.role === 'assistant' && <BeeAvatar mood="happy" size={32}/>}
      <div className="bubble"><span className={screen ? 'sr-only' : 'message-label'}>{item.role === 'assistant' ? t.coach : t.you}</span>{item.role === 'assistant' ? <Markdown text={item.content}/> : <p>{item.content}</p>}{item.actions?.length ? <span className="coach-acts">{item.actions.map((x, n) => { const key = `${item.id}-${n}`, done = doneActs.includes(key);
        return <button key={key} type="button" className={`coach-act ${done ? 'done' : ''}`} disabled={done || actBusy === key} onClick={() => void runAction(key, x)}>{done ? ca.done : x.kind === 'swap' ? ca.swap.replace('{from}', x.fromName).replace('{to}', x.toName) : x.kind === 'minutes' ? ca.minutes.replace('{n}', String(x.minutes)) : ca.open[x.screen]}</button>; })}</span> : null}{item.role === 'assistant' && <button type="button" className={`text-button speak-button${screen ? ' is-icon' : ''}`} onClick={() => speak(item)} aria-label={speaking === item.id ? tt.stopVoice : tt.listenMessage} title={speaking === item.id ? tt.stopVoice : tt.listenMessage}>{speaking === item.id ? <Square size={screen ? 16 : 14}/> : <Volume2 size={screen ? 16 : 14}/>}{!screen && (speaking === item.id ? tt.stopVoice : tt.listenMessage)}</button>}{item.failed && <small className="error-text">{tt.sendFailed}</small>}</div>
    </div>) : <div className="chat-empty">{screen ? <BeeFigure size={120} label=""/> : <BeeAvatar mood="idle" size={compact ? 56 : 72}/>}<p>{exerciseId ? tt.coachExerciseHint : t.noMessages}</p></div>
  );
  const thinking = busy ? <div className="message assistant thinking-row" role="status">{!screen && <BeeAvatar mood="idle" size={32} thinking/>}<span className="typing" aria-hidden="true"><i/><i/><i/></span><span className="sr-only">{t.thinking}</span>{!screen && <small>{t.thinking}</small>}</div> : null;
  const compose = <>
    {error && <p className="error-text" role="alert">{error}</p>}
    <BillingCoachNotice outOfCredits={noCredits}/>
    {state?.configured && <CreditCost action="ai_coach"/>}
    <form className={screen ? 'mf-ch-rw' : 'chat-compose'} onSubmit={submit}>
      <textarea className={screen ? 'mf-ch-in' : undefined} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) { event.preventDefault(); if (state?.configured && !busy && message.trim()) event.currentTarget.form?.requestSubmit(); } }}
        aria-label={placeholder} placeholder={placeholder} value={message} onChange={event => setMessage(event.target.value)} maxLength={2000} rows={screen || compact ? 1 : 2} disabled={!state?.configured}/>
      <button className={screen ? 'mf-ch-send' : 'button primary send-button'} disabled={!state?.configured || busy || !message.trim()} aria-label={t.send}><ArrowUp size={20}/></button>
    </form>
  </>;
  return <div className={`coach-chat ${compact ? 'compact' : ''} ${screen ? 'is-screen' : ''}`}>
    {state && !state.configured && <div className="connection-notice" role="status">{screen ? <BeeFigure size={32} label=""/> : <BeeAvatar mood="idle" size={36}/>}<p>{t.coachUnavailable}</p></div>}
    <div className="messages" role={screen ? 'log' : undefined} aria-live="polite" aria-label={screen ? t.coachChatLog : undefined}>
      {rows}
      {children}
      {thinking}
      <div ref={end}/>
    </div>
    {quickActions.length > 0 && state?.configured && <div className="quick-actions">{quickActions.map(q => <button key={q} type="button" className="filter" disabled={busy} onClick={() => void send(q)}>{q}</button>)}</div>}
    {screen ? <div className="mf-ch-cp">{compose}</div> : compose}
  </div>;
}

// Tiny safe markdown: **bold**, *italic*, `code`, "- " / "1. " lists, paragraphs. Builds React nodes (no HTML injection).
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g).filter(Boolean).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong>
      : part.startsWith('`') && part.endsWith('`') ? <code key={i}>{part.slice(1, -1)}</code>
      : part.length > 2 && part.startsWith('*') && part.endsWith('*') ? <em key={i}>{part.slice(1, -1)}</em> : part);
}
export function Markdown({ text }: { text: string }) {
  const blocks: React.ReactNode[] = []; const lines = text.replace(/\r/g, '').split('\n'); let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => { if (list) { const L = list; blocks.push(L.ordered ? <ol key={blocks.length}>{L.items.map((x, i) => <li key={i}>{inline(x)}</li>)}</ol> : <ul key={blocks.length}>{L.items.map((x, i) => <li key={i}>{inline(x)}</li>)}</ul>); list = null; } };
  for (const raw of lines) {
    const line = raw.trim(), bullet = line.match(/^[-*•]\s+(.*)/), num = line.match(/^\d+[.)]\s+(.*)/);
    if (bullet || num) { const ordered = !!num; if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; } list.items.push((bullet ?? num)![1]); continue; }
    flush(); if (!line) continue;
    const heading = line.match(/^#{1,4}\s+(.*)/);
    blocks.push(heading ? <p key={blocks.length}><strong>{inline(heading[1])}</strong></p> : <p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <div className="md">{blocks}</div>;
}
