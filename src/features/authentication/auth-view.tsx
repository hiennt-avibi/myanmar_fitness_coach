'use client';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Smartphone } from 'lucide-react';
import { useLanguage } from '@/shared/language';
import { publicHome } from '@/locales/public-home';
import { phoneLogin } from '@/locales/phone-login';
import { authRequest } from '@/shared/auth-request';

export function AuthView({ signedIn }: { signedIn: () => Promise<void> }) {
  const { t, locale } = useLanguage(), x = publicHome[locale === 'my-MM' ? 'my' : 'en'];
  const p = phoneLogin[locale === 'my-MM' ? 'my' : 'en'];
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [phone, setPhone] = useState(''), [otp, setOtp] = useState(''), [needsOtp, setNeedsOtp] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy) return; setBusy(true); setError('');
    try {
      const { response, body } = await authRequest<{ requiresOtp?: boolean; code?: string }>('/api/auth/sign-in/demo-phone', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, ...(needsOtp ? { otp } : {}) }),
      });
      if (!response.ok) throw Error(body.code ?? 'FAILED');
      if (body.requiresOtp) { setNeedsOtp(true); return; }
      await signedIn();
    } catch (e) { setError(e instanceof Error ? e.message : 'FAILED'); }
    finally { setBusy(false); }
  }
  const message = error === 'INVALID_PHONE' ? p.invalidPhone : error === 'INVALID_OTP' ? p.invalidOtp : error === 'DEMO_LOGIN_DISABLED' ? p.disabled : p.failed;
  return <section className="panel member-login" aria-labelledby="member-login-title"><Smartphone size={28} aria-hidden="true"/><h1 id="member-login-title">{p.title}</h1>
    <form className="form-stack phone-login-form" onSubmit={submit}>
      <label>{p.phone}<input type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={e => { setPhone(e.target.value); setError(''); }} placeholder={p.phoneHint} required maxLength={32} readOnly={needsOtp || busy}/></label>
      {needsOtp && <><button type="button" className="ds-link" disabled={busy} onClick={() => { setNeedsOtp(false); setOtp(''); setError(''); }}>{p.edit}</button><label>{p.otp}<input key="otp" autoFocus type="text" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }} pattern="[0-9]{6}" minLength={6} maxLength={6} required aria-describedby="phone-otp-hint"/></label><p className="muted small" id="phone-otp-hint">{p.otpHint}</p></>}
      {error && <p role="alert">{message}</p>}
      <button type="submit" className="button primary large" disabled={busy}>{busy ? t.loading : needsOtp ? p.verify : p.continue}<ArrowRight size={18}/></button>
    </form>
    <a href="/billing" className="ds-link">{x.prices}<ArrowRight size={18}/></a>
  </section>;
}
