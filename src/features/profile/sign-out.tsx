'use client';
// Sign-out row (Settings pill since 2026-12-03 m4; the row style is kept for other callers) (owner request 2026-12-03): a clear full-width action with a confirmation dialog,
// so a stray tap on mobile does not end the session. Guest (anonymous) accounts never see it: signing out
// would orphan their data.
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useApp } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { dsUi } from '@/locales/ds-ui';

export function SignOutRow({ pill = false }: { pill?: boolean } = {}) {
  const { data, refresh, notify } = useApp(); const { locale } = useLanguage();
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'];
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  if (data.user.isAnonymous) return null;
  async function signOut() {
    setBusy(true);
    try {
      const r = await fetch('/api/auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!r.ok) throw new Error(String(r.status));
      setOpen(false); await refresh();
    } catch { notify(ds.signOutFailed, true); } finally { setBusy(false); }
  }
  return <>
    {pill
      ? <button type="button" className="me2-signout" onClick={() => setOpen(true)}><LogOut size={20} aria-hidden="true"/><span>{ds.signOut}</span></button>
      : <button type="button" className="mf-signout" onClick={() => setOpen(true)}>
          <span className="mf-signout-ico" aria-hidden="true"><LogOut size={20}/></span><span>{ds.signOut}</span>
        </button>}
    <Dialog open={open} onOpenChange={o => !busy && setOpen(o)}>
      <DialogContent showCloseButton={false} className="mf-signout-dialog">
        <DialogHeader><DialogTitle>{ds.signOutTitle}</DialogTitle><DialogDescription>{ds.signOutBody}</DialogDescription></DialogHeader>
        <DialogFooter>
          <Button variant="secondary" className="mf-signout-cancel" disabled={busy} onClick={() => setOpen(false)}>{ds.cancel}</Button>
          <Button className="mf-signout-confirm" disabled={busy} onClick={() => void signOut()}><LogOut/>{ds.signOut}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
