'use client';
// Sign-out row (Me pill; owner decision 2026-12-10): signs out immediately, with no confirmation dialog, and the
// app then opens the Sign-in screen. The button lives on Me only. Guest (anonymous) accounts never see it:
// signing out would orphan their data.
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { dsUi } from '@/locales/ds-ui';
import { SIGNED_OUT_FLAG } from '@/shared/member-access';

export function SignOutRow({ pill = false }: { pill?: boolean } = {}) {
  const { data, refresh, notify } = useApp(); const { locale } = useLanguage();
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'];
  const [busy, setBusy] = useState(false);
  if (data.user.isAnonymous) return null;
  async function signOut() {
    setBusy(true);
    try {
      const r = await fetch('/api/auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!r.ok) throw new Error(String(r.status));
      try { sessionStorage.setItem(SIGNED_OUT_FLAG, '1'); } catch { /* optional */ }
      await refresh();
    } catch { notify(ds.signOutFailed, true); } finally { setBusy(false); }
  }
  return pill
    ? <button type="button" className="me2-signout" disabled={busy} onClick={() => void signOut()}><LogOut size={20} aria-hidden="true"/><span>{ds.signOut}</span></button>
    : <button type="button" className="mf-signout" disabled={busy} onClick={() => void signOut()}>
        <span className="mf-signout-ico" aria-hidden="true"><LogOut size={20}/></span><span>{ds.signOut}</span>
      </button>;
}
