'use client';
import { useEffect, useState } from 'react';
import { Bell, Check, Lock } from 'lucide-react';
import { openPlans } from '../billing/use-billing';
import { useApp } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { useGameLanguage } from '@/shared/game-language';
import { gameApi } from '@/shared/game-client';
import { meUi } from '@/locales/me-ui';
import { MeHeader, Switch } from '../me/me-screens';
import { Mascot } from './mascot';
import type { notificationState } from '@/server/notifications';
type Inbox = Awaited<ReturnType<typeof notificationState>>;
type Pref = Inbox['preferences'];
const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const toMinute = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
const QUIET = { start: 22 * 60, end: 7 * 60 };
/** The everyday switches show what is really delivered (master switch AND the type). Turning one on while
 *  notifications are off enables them for that type only, so other types do not start unexpectedly. */
function flip(pref: Pref, key: 'reminders' | 'water' | 'summaries', on: boolean): Pref {
  if (!on) return { ...pref, [key]: false };
  if (pref.enabled) return { ...pref, [key]: true };
  return { ...pref, enabled: true, reminders: false, water: false, summaries: false, [key]: true };
}

// Notifications (design 2026-12-03 n1/n2): list with "mark all as read", then the four everyday switches.
// Every switch saves immediately. The master switch, milestones, rest messages, reminder time, custom quiet
// hours and device push stay available under "More options" so nothing from the previous screen is lost.
export function InboxView() {
  const t = useGameLanguage(), { t: base, locale } = useLanguage(), { notify, go } = useApp();
  const m = meUi[locale === 'my-MM' ? 'my' : 'en'];
  const [inbox, setInbox] = useState<Inbox | null>(null), [pref, setPref] = useState<Pref | null>(null), [busy, setBusy] = useState(false), [pushMessage, setPushMessage] = useState('');
  async function load() { try { const value = await gameApi<Inbox>('notifications'); setInbox(value); setPref(value.preferences); } catch { notify(t.error, true); } }
  useEffect(() => { void load(); }, []);
  async function save(next: Pref) {
    const prev = pref; setPref(next); setBusy(true);
    try {
      const { enabled, reminders, milestones, summaries, restMessages, reminderMinute, quietStart, quietEnd, water } = next;
      await gameApi('notifications/preferences', { enabled, reminders, milestones, summaries, restMessages, reminderMinute, quietStart, quietEnd, water });
      if (!enabled && 'serviceWorker' in navigator) { const registration = await navigator.serviceWorker.getRegistration(); await (await registration?.pushManager.getSubscription())?.unsubscribe(); }
    } catch { setPref(prev); notify(m.error, true); } finally { setBusy(false); }
  }
  async function enablePush() {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) { setPushMessage(t.pushUnsupported); return; }
    setBusy(true);
    try {
      const permission = await Notification.requestPermission(); if (permission !== 'granted') { setPushMessage(t.pushDenied); return; }
      if (!inbox?.publicKey) { setPushMessage(t.pushError); return; }
      const registration = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
      const encoded = inbox.publicKey.replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(encoded + '='.repeat((4 - encoded.length % 4) % 4)), char => char.charCodeAt(0));
      const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
      await gameApi('push/subscribe', subscription.toJSON()); setPushMessage(t.pushReady); await load();
    } catch { setPushMessage(t.pushError); } finally { setBusy(false); }
  }
  async function stopPush() {
    setBusy(true);
    try { const registration = await navigator.serviceWorker.getRegistration(); const subscription = await registration?.pushManager.getSubscription(); if (subscription) { await gameApi('push/unsubscribe', { endpoint: subscription.endpoint }); await subscription.unsubscribe(); } await load(); setPushMessage(''); }
    catch { notify(t.error, true); } finally { setBusy(false); }
  }
  async function readOne(id: string) { setInbox(v => v && { ...v, items: v.items.map(i => i.id === id ? { ...i, readAt: new Date() } : i) }); try { await gameApi('notifications/read', { id }); } catch { notify(t.error, true); await load(); } }
  async function readAll() { try { await gameApi('notifications/read', {}); await load(); } catch { notify(t.error, true); } }

  const header = <MeHeader title={m.notifications} back={() => go('me')} backLabel={m.back}/>;
  if (!inbox || !pref) return <section className="me2 me2-inbox">{header}<p className="me2-intro">{base.loading}</p></section>;
  const quietOn = pref.quietStart !== pref.quietEnd;
  const unread = inbox.items.some(i => !i.readAt);
  return <section className="me2 me2-inbox">
    {header}
    <p className="me2-lead">{m.inboxIntro}</p>
    <article className="me2-card me2-list" aria-labelledby="me2-inbox-h">
      <div className="me2-list-hd"><h2 id="me2-inbox-h">{m.notifications}</h2>
        <button type="button" className="me2-textbtn" disabled={!unread} onClick={() => void readAll()}><Check size={16} aria-hidden="true"/>{m.markAll}</button></div>
      {!inbox.items.length
        ? <div className="me2-empty"><Mascot state="sleepy" size={120}/><p>{m.empty}</p></div>
        : <ul>{inbox.items.map(item => {
          const cap = item.type.charAt(0).toUpperCase() + item.type.slice(1), key = ((`notification${cap}` in t) ? cap : 'Milestone') as 'Milestone';
          return <li key={item.id} className={`me2-item ${!item.readAt ? 'unread' : ''}`} tabIndex={item.readAt ? undefined : 0} onClick={() => { if (!item.readAt) void readOne(item.id); }} onKeyDown={e => { if (!item.readAt && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); void readOne(item.id); } }}>
            <span className="me2-item-av"><Mascot state={item.type === 'milestone' ? 'celebrating' : item.type === 'rest' ? 'sleepy' : item.type === 'weekly' ? 'proud' : item.type === 'missed' ? 'pointing' : 'waving'} size={40} still label=""/></span>
            <div className="me2-item-tx">
              <h3>{t[`notification${key}`]}{!item.readAt && <i className="me2-dot" role="img" aria-label="unread"/>}</h3>
              <p>{t[`notification${key}Body`]}</p>
              {item.summary && <p>{t.summaryNumbers.replace('{week}', item.summary.week).replace('{count}', String(item.summary.count)).replace('{goal}', String(item.summary.goal))}</p>}
              <small>{new Date(item.deliveredAt ?? item.createdAt).toLocaleString(locale === 'my-MM' ? 'my-MM' : 'en-US', { timeZone: inbox.timezone })}</small>
            </div>
          </li>;
        })}</ul>}
    </article>
    <h2 className="me2-h2">{m.prefs}</h2>
    <div className="me2-card me2-toggles">
      <Switch label={m.remWorkout} checked={pref.enabled && pref.reminders} disabled={busy} onChange={v => void save(flip(pref, 'reminders', v))}/>
      <Switch label={m.remWater} checked={pref.enabled && pref.water} disabled={busy} onChange={v => void save(flip(pref, 'water', v))}/>
      <Switch label={m.remWeekly} checked={pref.enabled && pref.summaries && !inbox.weeklyReportLocked} disabled={busy} badge={inbox.weeklyReportLocked ? <Lock size={14} aria-label="Premium"/> : undefined}
        onChange={v => { if (inbox.weeklyReportLocked) { if (v) openPlans('progress_review'); return; } void save(flip(pref, 'summaries', v)); }}/>
      <Switch label={m.quiet.replace('{from}', toTime(quietOn ? pref.quietStart : QUIET.start)).replace('{to}', toTime(quietOn ? pref.quietEnd : QUIET.end))} checked={quietOn} disabled={busy}
        onChange={v => void save({ ...pref, quietStart: v ? QUIET.start : 0, quietEnd: v ? QUIET.end : 0 })}/>
    </div>
    <details className="me2-card me2-setup"><summary>{m.more}</summary>
      <div className="me2-toggles">
        <Switch label={m.master} checked={pref.enabled} disabled={busy} onChange={v => void save({ ...pref, enabled: v })}/>
        <Switch label={m.milestones} checked={pref.milestones} disabled={busy} onChange={v => void save({ ...pref, milestones: v })}/>
        <Switch label={m.rest} checked={pref.restMessages} disabled={busy} onChange={v => void save({ ...pref, restMessages: v })}/>
      </div>
      <div className="me2-times">
        <label className="me2-field"><span>{m.remTime}</span><input type="time" value={toTime(pref.reminderMinute)} onChange={e => e.target.value && setPref({ ...pref, reminderMinute: toMinute(e.target.value) })} onBlur={() => void save(pref)}/></label>
        <label className="me2-field"><span>{m.quietFrom}</span><input type="time" value={toTime(pref.quietStart)} onChange={e => e.target.value && setPref({ ...pref, quietStart: toMinute(e.target.value) })} onBlur={() => void save(pref)}/></label>
        <label className="me2-field"><span>{m.quietTo}</span><input type="time" value={toTime(pref.quietEnd)} onChange={e => e.target.value && setPref({ ...pref, quietEnd: toMinute(e.target.value) })} onBlur={() => void save(pref)}/></label>
      </div>
      <p className="me2-sub">{t.pushHint}</p>
      <div className="me2-push">
        <button type="button" className="me2-pill" disabled={busy || !inbox.pushAvailable || !pref.enabled} onClick={() => void enablePush()}><Bell size={18} aria-hidden="true"/>{m.pushOn}</button>
        <button type="button" className="me2-textbtn" disabled={busy} onClick={() => void stopPush()}>{m.pushStop}</button>
      </div>
      {pushMessage && <p role="status" className="me2-sub">{pushMessage}</p>}
    </details>
  </section>;
}
