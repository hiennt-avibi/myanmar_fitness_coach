'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LogOut, Search, ShieldCheck, Trash2, UserPlus, Zap } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { ThemeToggle } from '@/shared/theme';
import { CmsLanguageProvider, CmsLanguageSelect, useCmsLanguage } from '@/shared/cms-language';
import { AdminView } from './admin-view';
import { CatalogView } from './catalog-view';
import { TrainingModesView } from './training-modes-view';
import { BillingView } from './billing-view';
import { PurchasesView } from './purchases-view';
import { AiView } from './ai-view';
import { ComponentsView } from './components-view';

// /admin CMS: own username + password (server env), then usage charts and admin-account grants.
const T = {
  forbidden: 'Không xác minh được nguồn đăng nhập. Hãy tải lại trang.',
  title: 'Đăng nhập quản trị', user: 'Tên đăng nhập', pass: 'Mật khẩu', signIn: 'Đăng nhập', wrong: 'Sai tên đăng nhập hoặc mật khẩu.',
  wait: 'Thử lại sau ít phút.', notConfigured: 'Chưa cấu hình ADMIN_USERNAME / ADMIN_PASSWORD trên server.', failed: 'Không kết nối được. Thử lại.',
  logout: 'Đăng xuất', admins: 'Tài khoản admin', adminsHint: 'Admin đăng nhập app bằng số điện thoại, mở toàn bộ tính năng và ngày tập để kiểm thử. AI vẫn dùng credit.',
  users: 'Tài khoản người dùng', usersHint: 'Xoá tài khoản sẽ xoá vĩnh viễn toàn bộ dữ liệu của người đó (hồ sơ, plan, buổi tập, tin nhắn coach, điểm thưởng). Không thể hoàn tác.',
  search: 'Tìm theo email hoặc tên', noUsers: 'Không có tài khoản nào khớp.', workouts: 'buổi tập', joined: 'Tham gia', del: 'Xoá',
  delTitle: 'Xoá tài khoản vĩnh viễn', delConfirm: 'Bạn chắc chắn muốn xoá tài khoản này?', delGo: 'Xoá vĩnh viễn', cancel: 'Huỷ',delFailed: 'Không xoá được. Thử lại.',
  email: 'Số điện thoại tài khoản', add: 'Cấp quyền', remove: 'Thu hồi', fromEnv: 'Từ cấu hình server', none: 'Chưa cấp cho tài khoản nào.', invalid: 'Số điện thoại không hợp lệ.',
};
const post = (path: string, body: unknown) => fetch(`/api/admin/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export function AdminShell() { return <CmsLanguageProvider><AdminContent/></CmsLanguageProvider>; }
function AdminContent() {
  const { tr, locale } = useCmsLanguage();
  const [tab, setTab] = useState<'catalog' | 'components' | 'billing' | 'purchases' | 'ai' | 'analytics' | 'accounts' | 'modes'>('catalog');
  const [state, setState] = useState<'loading' | 'login' | 'in'>('loading'), [configured, setConfigured] = useState(true);
  const tabBar = useRef<HTMLElement>(null);
  const check = () => fetch('/api/admin/session', { cache: 'no-store' }).then(r => r.json()).then(s => { setConfigured(!!s.configured); setState(s.signedIn ? 'in' : 'login'); }).catch(() => setState('login'));
  useEffect(() => { void check(); }, []);
  useEffect(() => {
    const nav = tabBar.current;
    if (!nav || state !== 'in') return;
    const center = () => {
      if (window.innerWidth >= 1100) { nav.scrollLeft = 0; return; }
      const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!current) return;
      nav.scrollLeft = Math.max(0, current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2);
    };
    center();
    window.addEventListener('resize', center);
    return () => window.removeEventListener('resize', center);
  }, [tab, state]);
  return <div className="admin-shell" lang={locale}>
    <header className="admin-header"><div className="ds-admin-brand"><strong>{tr("Mingalar Fit")}</strong><span className="admin-badge">{tr("Admin")}</span></div><div className="ds-admin-actions">
      {state === 'in' && <button type="button" className="text-button" onClick={async () => { await post('logout', {}); setState('login'); }}><LogOut size={16}/> {tr(T.logout)}</button>}
      <CmsLanguageSelect/><a className="text-button" href="/">{tr("Mở ứng dụng")}</a><ThemeToggle/></div></header>
    <main className="admin-main">{state === 'loading' ? <div className="sk sk-card"/> : state === 'login' ? <Login configured={configured} done={() => setState('in')}/> : <><nav className="ds-cms-tabs" aria-label={tr("Quản trị")} ref={tabBar}>{([{ id: 'catalog', label: 'Kho video' }, { id: 'components', label: 'Thêm Component' }, { id: 'modes', label: 'Home / Gym' }, { id: 'billing', label: 'Gói & tính năng' }, { id: 'purchases', label: 'Lịch sử mua' }, { id: 'ai', label: 'AI' }, { id: 'analytics', label: 'Thống kê' }, { id: 'accounts', label: 'Tài khoản' }] as const).map(item => <button key={item.id} type="button" aria-current={tab === item.id ? 'page' : undefined} onClick={() => setTab(item.id)}>{tr(item.label)}</button>)}</nav>{tab === 'catalog' ? <CatalogView/> : tab === 'components' ? <ComponentsView/> : tab === 'modes' ? <TrainingModesView/> : tab === 'billing' ? <BillingView/> : tab === 'purchases' ? <PurchasesView/> : tab === 'ai' ? <AiView/> : tab === 'analytics' ? <AdminView/> : <><AdminGrants/><AdminUsers/></>}</>}</main>
  </div>;
}

function Login({ configured, done }: { configured: boolean; done: () => void }) {
  const { tr, locale } = useCmsLanguage();
  const [username, setU] = useState(''), [password, setP] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await post('login', { username, password }); if (r.ok) { done(); return; }
      const code = (await r.json().catch(() => ({}))).error; setError(code === 'PLEASE_WAIT' ? T.wait : code === 'ADMIN_NOT_CONFIGURED' ? T.notConfigured : code === 'FORBIDDEN' ? T.forbidden : code === 'INVALID_LOGIN' || code === 'INVALID_INPUT' ? T.wrong : T.failed);
    } catch { setError(T.failed); } finally { setBusy(false); }
  }
  return <form className="panel admin-login form-stack" onSubmit={submit}>
    <h1><ShieldCheck size={22}/> {tr(T.title)}</h1>
    {!configured && <p className="explain-box" role="alert">{tr(T.notConfigured)}</p>}
    <label>{tr(T.user)}<input autoComplete="username" value={username} onChange={e => setU(e.target.value)} required/></label>
    <label>{tr(T.pass)}<input type="password" autoComplete="current-password" value={password} onChange={e => setP(e.target.value)} required/></label>
    {error && <p className="error-text" role="alert">{tr(error)}</p>}
    <button className="button primary" disabled={busy || !configured}>{busy ? '…' : T.signIn}</button>
  </form>;
}

function AdminGrants() {
  const { tr, locale } = useCmsLanguage();
  const [data, setData] = useState<{ env: string[]; granted: { email: string; label?: string }[] } | null>(null), [email, setEmail] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { fetch('/api/admin/admins', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(setData).catch(() => {}); }, []);
  async function act(path: 'admins/grant' | 'admins/revoke', target: string) {
    setBusy(true); setError('');
    try { const r = await post(path, { email: target }); if (!r.ok) { setError(T.invalid); return; } setData(await r.json()); if (path === 'admins/grant') setEmail(''); } finally { setBusy(false); }
  }
  return <section className="panel admin-grants">
    <h2>{tr(T.admins)}</h2><p className="muted small">{tr(T.adminsHint)}</p>
    <form className="admin-grant-form" onSubmit={e => { e.preventDefault(); void act('admins/grant', email); }}>
      <input type="tel" placeholder={tr(T.email)} aria-label={tr(T.email)} value={email} onChange={e => setEmail(e.target.value)} required/>
      <button className="button primary" disabled={busy}><UserPlus size={16}/> {tr(T.add)}</button></form>
    {error && <p className="error-text" role="alert">{tr(error)}</p>}
    <ul className="admin-grant-list">
      {data?.env.map(e => <li key={`env-${e}`}><span>{e}</span><small>{tr(T.fromEnv)}</small></li>)}
      {data?.granted.map(g => <li key={g.email}><span>{g.label ?? g.email}</span><button type="button" className="text-button" disabled={busy} onClick={() => void act('admins/revoke', g.email)}><Trash2 size={15}/> {tr(T.remove)}</button></li>)}
      {data && !data.env.length && !data.granted.length && <li className="muted">{tr(T.none)}</li>}
    </ul>
  </section>;
}

type UserRow = { id: string; email: string; name: string; createdAt: string; workouts: number };
function AdminUsers() {
  const { tr, locale } = useCmsLanguage();
  const [q, setQ] = useState(''), [users, setUsers] = useState<UserRow[] | null>(null), [target, setTarget] = useState<UserRow | null>(null);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [walletOf, setWalletOf] = useState<UserRow | null>(null);
  const load = (query: string) => fetch(`/api/admin/users?q=${encodeURIComponent(query)}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => setUsers(d?.users ?? [])).catch(() => setUsers([]));
  useEffect(() => { const id = setTimeout(() => void load(q), 250); return () => clearTimeout(id); }, [q]);
  const open = (u: UserRow) => { setTarget(u); setError(''); };
  async function remove() {
    if (!target || busy) return; setBusy(true); setError('');
    try { const r = await post('users/delete', { userId: target.id, confirm: true });
      if (!r.ok) { setError(T.delFailed); return; }
      setUsers(list => list?.filter(u => u.id !== target.id) ?? null); setTarget(null);
    } catch { setError(T.delFailed); } finally { setBusy(false); }
  }
  return <section className="panel admin-grants">
    <h2>{tr(T.users)}</h2><p className="muted small">{tr(T.usersHint)}</p>
    <div className="admin-grant-form"><label className="admin-search"><Search size={16}/><input type="search" placeholder={tr(T.search)} aria-label={tr(T.search)} value={q} onChange={e => setQ(e.target.value)}/></label></div>
    <ul className="admin-grant-list">
      {users?.map(u => <li key={u.id}><span className="admin-user"><strong>{u.email}</strong><small>{u.name} · {tr(T.joined)} {new Date(u.createdAt).toLocaleDateString(locale, { timeZone: 'Asia/Yangon' })} · {u.workouts} {tr(T.workouts)}</small></span>
        <span className="admin-user-actions"><button type="button" className="text-button" onClick={() => setWalletOf(u)}><Zap size={15}/>  {tr("Hồ sơ & gói")}</button><button type="button" className="text-button danger" onClick={() => open(u)}><Trash2 size={15}/> {tr(T.del)}</button></span></li>)}
      {users && !users.length && <li className="muted">{tr(T.noUsers)}</li>}
    </ul>
    {target && <Modal title={tr(T.delTitle)} close={() => setTarget(null)}>
      <p>{tr(T.usersHint)}</p><p><strong>{target.email}</strong></p>
      <p>{tr(T.delConfirm)}</p>
      {error && <p className="error-text" role="alert">{tr(error)}</p>}
      <button type="button" className="button primary admin-danger" disabled={busy} onClick={() => void remove()}><Trash2 size={16}/> {busy ? '…' : T.delGo}</button>
      <button type="button" className="button secondary" onClick={() => setTarget(null)}>{tr(T.cancel)}</button>
    </Modal>}
    {walletOf && <WalletModal user={walletOf} close={() => setWalletOf(null)}/>}
  </section>;
}

type Wallet = { packageId: string | null; packageUntil: string | null; credits: { free: number; freeDaily: number; package: number; topup: number; total: number }; packages: { id: string; kind: string; nameEn: string; credits: number; durationDays: number; price: number; currency: string }[]; ledger: { id: string; delta: number; action: string; ref: string | null; note: string; createdAt: string }[];
  user: { id: string; email: string; name: string; createdAt: string; lastActiveAt: string; lastWorkoutAt: string | null; profile: { onboarded: boolean; trainingLocation: string; planWeek: number; nickname: string } | null; _count: { workouts: number } };
  purchases: { id: string; delta: number; action: string; ref: string | null; note: string; createdAt: string }[];
  logs: { id: string; kind: string; code: string; detail: string; createdAt: string }[] };
const LOG_VI: Record<string, string> = { purchase: 'Mua gói', billing: 'Bị chặn (gói/credit)', ai: 'Lỗi AI', error: 'Lỗi hệ thống' };
const refLabel = (ref: string | null) => !ref ? '' : ref.startsWith('mytel:') ? `Mytel ${ref.slice(6)}` : ref.startsWith('demo:') ? 'Mua thử (demo)' : ref.startsWith('cms:') ? 'Cấp từ CMS' : ref;
const WALLET_ERR: Record<string, string> = { ALREADY_APPLIED: 'Giao dịch này đã được ghi nhận trước đó, không cộng lần nữa.', NO_ACTIVE_PACKAGE: 'Tài khoản không có gói đang hoạt động để gia hạn.', NOTHING_TO_CHANGE: 'Nhập số credit hoặc số ngày.', UNKNOWN_PACKAGE: 'Gói không hợp lệ.' };

// CMS support: one account's package and credits. Record a Mytel payment (by its transaction id: never applied twice),
// grant a package, add/remove credits or extend the package, always with a reason. No money is taken here.
function WalletModal({ user, close }: { user: UserRow; close: () => void }) {
  const { tr, locale } = useCmsLanguage();
  const actionLabel = (action: string) => {
    if (action.startsWith('grant:')) return tr(`Cấp gói ${action.slice(6)}`);
    if (!action.startsWith('adjust')) return tr(`Dùng AI: ${action}`);
    const days = action.split(':+')[1]?.replace('d', tr(' ngày')) ?? '';
    const extension = action.includes(':') ? tr(' (gia hạn {0})').replace('{0}', days) : '';
    return tr('Điều chỉnh{0}').replace('{0}', extension);
  };
  const [w, setW] = useState<Wallet | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pick, setPick] = useState(''), [tx, setTx] = useState(''), [reason, setReason] = useState(''), [credits, setCredits] = useState(0), [days, setDays] = useState(0), [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const load = () => fetch(`/api/admin/billing/wallet?userId=${encodeURIComponent(user.id)}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(setW).catch(() => setW(null));
  useEffect(() => { void load(); }, []);
  const pkg = w?.packages.find(p => p.id === w.packageId);
  async function send(path: string, body: unknown, done: string) {
    setBusy(true); setMsg(null);
    try { const r = await post(path, body); const j = await r.json().catch(() => ({})); if (!r.ok) { setMsg({ ok: false, text: WALLET_ERR[j.error] ?? 'Không lưu được. Kiểm tra nội dung.' }); return; }
      setMsg({ ok: true, text: done }); setTx(''); setReason(''); setCredits(0); setDays(0); setPick(''); setRequestId(crypto.randomUUID()); await load();
    } catch { setMsg({ ok: false, text: 'Không kết nối được. Thử lại.' }); } finally { setBusy(false); }
  }
  const okReason = reason.trim().length >= 3;
  const fmt = (d: string | null) => d ? new Date(d).toLocaleString(locale, { timeZone: 'Asia/Yangon' }) : '—';
  return <Modal title={tr("Hồ sơ, gói & credit")} close={close}>
    <p><strong>{user.email}</strong></p>
    {!w ? <p className="muted">…</p> : <>
      <dl className="admin-profile">
        <div><dt>{tr("ID tài khoản")}</dt><dd><code>{w.user.id}</code> <button type="button" className="text-button" onClick={() => void navigator.clipboard?.writeText(w.user.id)}>{tr("Sao chép")}</button></dd></div>
        <div><dt>{tr("Tên")}</dt><dd>{w.user.name}{w.user.profile?.nickname ? ` (${w.user.profile.nickname})` : ''}</dd></div>
        <div><dt>{tr("Tạo lúc")}</dt><dd>{fmt(w.user.createdAt)}</dd></div>
        <div><dt>{tr("Hoạt động gần nhất")}</dt><dd>{fmt(w.user.lastActiveAt)}</dd></div>
        <div><dt>{tr("Buổi tập")}</dt><dd>{w.user._count.workouts}  {tr("· gần nhất")} {fmt(w.user.lastWorkoutAt)}</dd></div>
        <div><dt>{tr("Nơi tập · tuần plan")}</dt><dd>{tr(w.user.profile ? `${w.user.profile.trainingLocation} · tuần ${w.user.profile.planWeek}` : 'Chưa onboarding')}</dd></div>
      </dl>
      <div className="admin-wallet-now">
        <span><small>{tr("Gói hiện tại")}</small><strong>{pkg ? pkg.nameEn : tr('Miễn phí')}</strong>{w.packageUntil && <small>{tr("đến")} {new Date(w.packageUntil).toLocaleString(locale, { timeZone: 'Asia/Yangon' })}</small>}</span>
        <span><small>{tr("Credit còn")}</small><strong>{w.credits.total}</strong><small>{tr("miễn phí hôm nay")} {w.credits.free}/{w.credits.freeDaily}  {tr("· gói")} {w.credits.package}  {tr("· mua thêm")} {w.credits.topup}</small></span>
      </div>
      <label>{tr("Lý do (bắt buộc, lưu vào lịch sử)")}<input maxLength={200} value={reason} placeholder={tr("VD: khách bị trừ tiền nhưng chưa nhận gói, mã hỗ trợ #123")} onChange={e => setReason(e.target.value)}/></label>

      <fieldset className="admin-wallet-box"><legend>{tr("Cấp gói")}</legend>
        <label>{tr("Gói")}<select value={pick} onChange={e => setPick(e.target.value)}><option value="">{tr("Chọn gói")}</option>{w.packages.filter(p => p.kind !== 'free').map(p => <option key={p.id} value={p.id}>{p.nameEn} · {p.credits}  {tr("credit")}{tr(p.kind === 'subscription' ? ` · ${p.durationDays} ngày` : '')}</option>)}</select></label>
        <label>{tr("Mã giao dịch Mytel (nếu khách đã trả tiền)")}<input maxLength={100} value={tx} placeholder={tr("Để trống nếu là tặng / bù")} onChange={e => setTx(e.target.value.replace(/[^\w.:-]/g, ''))}/></label>
        <small className="muted">{tr("Có mã giao dịch: hệ thống không cộng trùng nếu Mytel cũng gửi lại giao dịch đó.")}</small>
        <button type="button" className="button primary" disabled={!pick || !okReason || busy} onClick={() => void send('billing/grant', { userId: user.id, packageId: pick, mytelTx: tx, reason, requestId }, 'Đã cấp gói.')}><Zap size={16}/>  {tr("Cấp gói (không thu tiền)")}</button>
      </fieldset>

      <fieldset className="admin-wallet-box"><legend>{tr("Bù / điều chỉnh")}</legend>
        <div className="admin-wallet-row">
          <label>{tr("Credit (+ cộng, − trừ)")}<input type="number" inputMode="numeric" value={credits} onChange={e => setCredits(Math.trunc(Number(e.target.value) || 0))}/></label>
          <label>{tr("Gia hạn gói thêm (ngày)")}<input type="number" min={0} max={366} inputMode="numeric" value={days} disabled={!pkg} onChange={e => setDays(Math.max(0, Math.trunc(Number(e.target.value) || 0)))}/></label>
        </div>
        <small className="muted">{tr("Credit cộng vào phần “mua thêm” (không hết hạn). Không trừ xuống dưới 0.")}</small>
        <button type="button" className="button secondary" disabled={(!credits && !days) || !okReason || busy} onClick={() => void send('billing/adjust', { userId: user.id, credits, days, reason }, 'Đã điều chỉnh.')}>{tr("Lưu điều chỉnh")}</button>
      </fieldset>
      {msg && <p className={msg.ok ? 'muted' : 'error-text'} role={msg.ok ? 'status' : 'alert'}>{tr(msg.text)}</p>}

      <h3 className="admin-sub">{tr("Gói đã mua / được cấp (")}{w.purchases.length})</h3>
      {!w.purchases.length ? <p className="muted small">{tr("Chưa có.")}</p> : <ul className="admin-ledger">{w.purchases.map(l => <li key={l.id}><span>{fmt(l.createdAt)}</span><span>{l.action.slice(6)}<small> · {tr(refLabel(l.ref))}{l.note ? ` · ${l.note}` : ''}</small></span><b>+{l.delta}</b></li>)}</ul>}
      <h3 className="admin-sub">{tr("Nhật ký hỗ trợ (lỗi, bị chặn, mua)")}</h3>
      {!w.logs.length ? <p className="muted small">{tr("Không có sự cố nào được ghi.")}</p> : <ul className="admin-ledger admin-logs">{w.logs.map(l => <li key={l.id}><span>{fmt(l.createdAt)}</span><span><strong>{tr(LOG_VI[l.kind] ?? l.kind)}</strong> · {l.code}{l.detail && <small> · {l.detail}</small>}</span><b className={l.kind === 'error' || l.kind === 'ai' ? 'neg' : ''}>{l.kind === 'purchase' ? '✓' : '!'}</b></li>)}</ul>}
      {w.ledger.length > 0 && <><h3 className="admin-sub">{tr("Lịch sử credit (50 gần nhất)")}</h3><ul className="admin-ledger">{w.ledger.map(l => <li key={l.id}>
        <span>{new Date(l.createdAt).toLocaleString(locale, { timeZone: 'Asia/Yangon' })}</span>
        <span>{actionLabel(l.action)}{l.ref && <small> · {tr(refLabel(l.ref))}</small>}{l.note && <small> · {l.note}</small>}</span>
        <b className={l.delta < 0 ? 'neg' : ''}>{l.delta > 0 ? '+' : ''}{l.delta}</b></li>)}</ul></>}
    </>}
    <button type="button" className="button secondary" onClick={close}>{tr("Đóng")}</button>
  </Modal>;
}
