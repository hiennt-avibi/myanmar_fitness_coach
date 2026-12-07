'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useLanguage } from '@/shared/language';
import { publicHome } from '@/locales/public-home';
import { phoneLogin } from '@/locales/phone-login';
import { authRequest, AuthRequestTimeout } from '@/shared/auth-request';

const PHONE_PATTERN = /^\+?[0-9\s-]{8,15}$/;

function signInMessage(code: string, status: number, p: typeof phoneLogin.en) {
  if (code === 'INVALID_PHONE') return p.bad;
  if (code === 'INVALID_OTP') return p.otpErr;
  if (code === 'DEMO_LOGIN_DISABLED') return p.disabled;
  if (code === 'AUTH_REQUEST_TIMEOUT' || code === 'NETWORK') return p.network;
  if (status === 403) return p.blocked;
  if (status >= 500) return p.unavailable;
  return p.failed;
}

export function AuthView({ signedIn }: { signedIn: () => Promise<void> }) {
  const { t, locale } = useLanguage(), x = publicHome[locale === 'my-MM' ? 'my' : 'en'];
  const p = phoneLogin[locale === 'my-MM' ? 'my' : 'en'];
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [phone, setPhone] = useState(''), [otp, setOtp] = useState('');
  const [needsOtp, setNeedsOtp] = useState(false), [secs, setSecs] = useState(0), [resent, setResent] = useState(false);
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  useEffect(() => {
    if (!needsOtp || secs <= 0) return;
    const timer = setTimeout(() => setSecs(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [needsOtp, secs]);

  function phoneError(value: string, submit: boolean) {
    const text = value.trim();
    if (!text) return submit ? p.empty : '';
    return PHONE_PATTERN.test(text) ? '' : p.bad;
  }
  async function post(body: { phone: string; otp?: string }) {
    try {
      const { response, body: result } = await authRequest<{ requiresOtp?: boolean; code?: string }>('/api/auth/sign-in/demo-phone', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      if (!response.ok) throw Object.assign(new Error(result.code ?? 'FAILED'), { status: response.status });
      return result;
    } catch (e) {
      if (e instanceof AuthRequestTimeout || (e instanceof TypeError)) throw Object.assign(new Error('NETWORK'), { status: 0 });
      throw e;
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!needsOtp) {
      const message = phoneError(phone, true);
      setError(message);
      if (message) return;
    } else if (otp.length < 6) { setError('OTP_INCOMPLETE'); return; }
    setBusy(true); setError('');
    try {
      const result = await post({ phone, ...(needsOtp ? { otp } : {}) });
      if (result.requiresOtp) { setNeedsOtp(true); setOtp(''); setSecs(30); setResent(false); return; }
      await signedIn();
    } catch (e) {
      const status = e && typeof e === 'object' && 'status' in e ? Number(e.status) : 0;
      setError(e instanceof Error ? `server:${status}:${e.message}` : 'server:0:FAILED');
    } finally { setBusy(false); }
  }
  async function resend() {
    if (busy || secs > 0) return;
    setBusy(true); setError('');
    try {
      await post({ phone });
      setOtp(''); setSecs(30); setResent(true);
    } catch (e) {
      const status = e && typeof e === 'object' && 'status' in e ? Number(e.status) : 0;
      setError(e instanceof Error ? `server:${status}:${e.message}` : 'server:0:FAILED');
    } finally { setBusy(false); }
  }
  function fillOtp(next: string, focusAt: number) {
    const digits = next.replace(/\D/g, '').slice(0, 6);
    setOtp(digits); setError('');
    boxes.current[Math.min(focusAt, 5)]?.focus();
  }
  const server = error.startsWith('server:') ? error.split(':') : null;
  const message = error === 'OTP_INCOMPLETE' ? p.otpIncomplete : server ? signInMessage(server[2] ?? '', Number(server[1]) || 0, p) : error;
  const clock = `0:${secs < 10 ? '0' : ''}${secs}`;
  return <section className="member-login" aria-labelledby="member-login-title">
    <div className="mg-auth-logo">
      <svg className="mg-logo-m" width={36} height={36} viewBox="0 0 36 36" aria-hidden="true">
        <rect width={36} height={36} rx={10} fill="var(--mf-cta, #ff7e00)"/>
        <path d="M9.500 26V11.500l8.500 9.500 8.500-9.500V26" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <span className="mg-logo-t"><b>MingalarFit</b><i>MYANMAR FITNESS COACH</i></span>
    </div>
    <div>
      <h1 id="member-login-title">{x.hello}</h1>
      <p className="mg-auth-tag">{x.intro}</p>
    </div>
    <form className="form-stack phone-login-form" noValidate onSubmit={submit}>
      <label>{p.phone}
        <input type="tel" autoComplete="tel" inputMode="tel" value={phone} placeholder={p.phoneHint} maxLength={32} readOnly={needsOtp || busy}
          aria-invalid={!!message && !needsOtp} onBlur={() => { if (!needsOtp) setError(phoneError(phone, false)); }}
          onChange={e => { setPhone(e.target.value); setError(current => current ? phoneError(e.target.value, false) : ''); }}/>
      </label>
      {needsOtp && <div className="mg-otp">
        <input className="mg-sr" type="text" inputMode="numeric" autoComplete="one-time-code" value={otp} aria-hidden="true" tabIndex={-1}
          onChange={e => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}/>
        <div className="mg-otp-boxes" role="group" aria-label={p.otpLabel}>
          {Array.from({ length: 6 }, (_, i) => <input key={i} ref={el => { boxes.current[i] = el; }} inputMode="numeric" autoComplete="off"
            maxLength={1} value={otp[i] ?? ''} aria-invalid={server?.[2] === 'INVALID_OTP' || error === 'OTP_INCOMPLETE'} disabled={busy}
            onChange={e => {
              const raw = e.target.value;
              if (raw.length > 1) { fillOtp(otp.slice(0, i) + raw, i + raw.length); return; }
              const digits = (otp.slice(0, i) + raw.replace(/\D/g, '') + otp.slice(i + 1)).replace(/\D/g, '').slice(0, 6);
              setOtp(digits); setError('');
              if (raw && i < 5) boxes.current[i + 1]?.focus();
            }}
            onKeyDown={e => { if (e.key === 'Backspace' && !otp[i] && i > 0) boxes.current[i - 1]?.focus(); }}
            onPaste={e => { e.preventDefault(); fillOtp(e.clipboardData.getData('text'), 5); }}/>)}
        </div>
        {!message && <p className="muted small">{p.otpSent} {phone.trim()}.</p>}
        <div className="mg-otp-row">
          <button type="button" className="ds-link" disabled={busy} onClick={() => { setNeedsOtp(false); setOtp(''); setError(''); setSecs(0); setResent(false); }}>{p.edit}</button>
          {secs > 0 ? <span className="muted small">{p.resendIn} {clock}</span> : <button type="button" className="ds-link" disabled={busy} onClick={() => void resend()}>{p.resend}</button>}
        </div>
        <span className="mg-sr" role="status" aria-live="polite">{resent && secs > 0 ? p.resent : ''}</span>
      </div>}
      {message && <p role="alert">{message}</p>}
      <button type="submit" className="button primary large" disabled={busy}>{busy ? t.loading : needsOtp ? p.verify : p.continue}{needsOtp ? <Check size={18}/> : <ArrowRight size={18}/>}</button>
    </form>
    <div className="mg-auth-foot"><a href="/billing" className="ds-link">{x.prices}<ArrowRight size={18}/></a></div>
  </section>;
}
