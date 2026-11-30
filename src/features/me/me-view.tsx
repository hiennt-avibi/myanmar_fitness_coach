'use client';
import { UserRound } from '@/shared/app-icons';
import { ChevronRight, Inbox, Scale, Settings, Target } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { useTrainingLanguage } from '@/shared/training-language';

// "Me" (design-system/pages/progress-me.md): profile header and one grouped list. Progress numbers, streak and
// achievements moved to the Progress tab.
export function MeView() {
  const { data, go } = useApp(); const tt = useTrainingLanguage(); const u = tt.ux;
  return <section className="ds-me">
    <header className="ds-profile"><span className="ds-avatar"><UserRound size={28}/></span><div><h1>{data.user.name}</h1><small>{u.meSince.replace('{n}', String(data.stats.completed))}</small></div></header>
    <div className="ds-list">
      <button type="button" onClick={() => { try { sessionStorage.setItem('mingalar-tab', 'food'); } catch { /* optional */ } go('water'); }}><span className="ds-list-ico"><Scale size={20}/></span><span><strong>{u.bodyData}</strong><small>{u.bodyDataHint}</small></span><ChevronRight size={18} aria-hidden="true"/></button>
      <button type="button" onClick={() => go('target')}><span className="ds-list-ico"><Target size={20}/></span><span><strong>{u.nav.target}</strong><small>{u.goals.title}</small></span><ChevronRight size={18} aria-hidden="true"/></button>
      <button type="button" onClick={() => go('inbox')}><span className="ds-list-ico"><Inbox size={20}/></span><span><strong>{u.inbox}</strong><small>{u.inboxHint}</small></span><ChevronRight size={18} aria-hidden="true"/></button>
      <button type="button" onClick={() => go('profile')}><span className="ds-list-ico"><Settings size={20}/></span><span><strong>{u.settings}</strong><small>{u.settingsHint}</small></span><ChevronRight size={18} aria-hidden="true"/></button>
    </div>
  </section>;
}
