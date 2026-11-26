'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, Search, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { ThemeToggle } from '@/shared/theme';
import { LanguageProvider } from '@/shared/language';
import { AdminView } from './admin-view';
import { CatalogView } from './catalog-view';

// /admin CMS: own username + password (server env), then usage charts and admin-account grants.
const T = {
  forbidden: 'Không xác minh được nguồn đăng nhập. Hãy tải lại trang.',
  title: 'Đăng nhập quản trị', user: 'Tên đăng nhập', pass: 'Mật khẩu', signIn: 'Đăng nhập', wrong: 'Sai tên đăng nhập hoặc mật khẩu.',
  wait: 'Thử lại sau ít phút.', notConfigured: 'Chưa cấu hình ADMIN_USERNAME / ADMIN_PASSWORD trên server.', failed: 'Không kết nối được. Thử lại.',
  logout: 'Đăng xuất', admins: 'Tài khoản admin', adminsHint: 'Các email này đăng nhập app như bình thường và được mở toàn bộ tính năng (không khoá ngày, không giới hạn cấp độ).',
  users: 'Tài khoản người dùng', usersHint: 'Xoá tài khoản sẽ xoá vĩnh viễn toàn bộ dữ liệu của người đó (hồ sơ, plan, buổi tập, tin nhắn coach, điểm thưởng). Không thể hoàn tác.',
  search: 'Tìm theo email hoặc tên', noUsers: 'Không có tài khoản nào khớp.', workouts: 'buổi tập', joined: 'Tham gia', del: 'Xoá',
  delTitle: 'Xoá tài khoản vĩnh viễn', delType: 'Gõ lại email để xác nhận:', delGo: 'Xoá vĩnh viễn', cancel: 'Huỷ', delMismatch: 'Email không khớp.', delFailed: 'Không xoá được. Thử lại.',
  email: 'Email tài khoản', add: 'Cấp quyền', remove: 'Thu hồi', fromEnv: 'Từ cấu hình server', none: 'Chưa cấp cho tài khoản nào.', invalid: 'Email không hợp lệ.',
};
const post = (path: string, body: unknown) => fetch(`/api/admin/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export function AdminShell() {
  const [tab, setTab] = useState<'catalog' | 'analytics' | 'accounts'>('catalog');
  const [state, setState] = useState<'loading' | 'login' | 'in'>('loading'), [configured, setConfigured] = useState(true);
  const check = () => fetch('/api/admin/session', { cache: 'no-store' }).then(r => r.json()).then(s => { setConfigured(!!s.configured); setState(s.signedIn ? 'in' : 'login'); }).catch(() => setState('login'));
  useEffect(() => { void check(); }, []);
  return <LanguageProvider><div className="admin-shell">
    <header className="admin-header"><div className="ds-admin-brand"><strong>Mingalar Fit</strong><span className="admin-badge">Admin</span></div><div className="ds-admin-actions">
      {state === 'in' && <button type="button" className="text-button" onClick={async () => { await post('logout', {}); setState('login'); }}><LogOut size={16}/> {T.logout}</button>}
      <a className="text-button" href="/">Mở ứng dụng</a><ThemeToggle/></div></header>
    <main className="admin-main">{state === 'loading' ? <div className="sk sk-card"/> : state === 'login' ? <Login configured={configured} done={() => setState('in')}/> : <><nav className="ds-cms-tabs" aria-label="Quản trị">{([{ id: 'catalog', label: 'Kho video' }, { id: 'analytics', label: 'Thống kê' }, { id: 'accounts', label: 'Tài khoản' }] as const).map(item => <button key={item.id} type="button" aria-current={tab === item.id ? 'page' : undefined} onClick={() => setTab(item.id)}>{item.label}</button>)}</nav>{tab === 'catalog' ? <CatalogView/> : tab === 'analytics' ? <AdminView/> : <><AdminGrants/><AdminUsers/></>}</>}</main>
  </div></LanguageProvider>;
}

function Login({ configured, done }: { configured: boolean; done: () => void }) {
  const [username, setU] = useState(''), [password, setP] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await post('login', { username, password }); if (r.ok) { done(); return; }
      const code = (await r.json().catch(() => ({}))).error; setError(code === 'PLEASE_WAIT' ? T.wait : code === 'ADMIN_NOT_CONFIGURED' ? T.notConfigured : code === 'FORBIDDEN' ? T.forbidden : code === 'INVALID_LOGIN' || code === 'INVALID_INPUT' ? T.wrong : T.failed);
    } catch { setError(T.failed); } finally { setBusy(false); }
  }
  return <form className="panel admin-login form-stack" onSubmit={submit}>
    <h1><ShieldCheck size={22}/> {T.title}</h1>
    {!configured && <p className="explain-box" role="alert">{T.notConfigured}</p>}
    <label>{T.user}<input autoComplete="username" value={username} onChange={e => setU(e.target.value)} required/></label>
    <label>{T.pass}<input type="password" autoComplete="current-password" value={password} onChange={e => setP(e.target.value)} required/></label>
    {error && <p className="error-text" role="alert">{error}</p>}
    <button className="button primary" disabled={busy || !configured}>{busy ? '…' : T.signIn}</button>
  </form>;
}

function AdminGrants() {
  const [data, setData] = useState<{ env: string[]; granted: { email: string }[] } | null>(null), [email, setEmail] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { fetch('/api/admin/admins', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(setData).catch(() => {}); }, []);
  async function act(path: 'admins/grant' | 'admins/revoke', target: string) {
    setBusy(true); setError('');
    try { const r = await post(path, { email: target }); if (!r.ok) { setError(T.invalid); return; } setData(await r.json()); if (path === 'admins/grant') setEmail(''); } finally { setBusy(false); }
  }
  return <section className="panel admin-grants">
    <h2>{T.admins}</h2><p className="muted small">{T.adminsHint}</p>
    <form className="admin-grant-form" onSubmit={e => { e.preventDefault(); void act('admins/grant', email); }}>
      <input type="email" placeholder={T.email} aria-label={T.email} value={email} onChange={e => setEmail(e.target.value)} required/>
      <button className="button primary" disabled={busy}><UserPlus size={16}/> {T.add}</button></form>
    {error && <p className="error-text" role="alert">{error}</p>}
    <ul className="admin-grant-list">
      {data?.env.map(e => <li key={`env-${e}`}><span>{e}</span><small>{T.fromEnv}</small></li>)}
      {data?.granted.map(g => <li key={g.email}><span>{g.email}</span><button type="button" className="text-button" disabled={busy} onClick={() => void act('admins/revoke', g.email)}><Trash2 size={15}/> {T.remove}</button></li>)}
      {data && !data.env.length && !data.granted.length && <li className="muted">{T.none}</li>}
    </ul>
  </section>;
}

type UserRow = { id: string; email: string; name: string; createdAt: string; workouts: number };
function AdminUsers() {
  const [q, setQ] = useState(''), [users, setUsers] = useState<UserRow[] | null>(null), [target, setTarget] = useState<UserRow | null>(null);
  const [typed, setTyped] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const load = (query: string) => fetch(`/api/admin/users?q=${encodeURIComponent(query)}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => setUsers(d?.users ?? [])).catch(() => setUsers([]));
  useEffect(() => { const id = setTimeout(() => void load(q), 250); return () => clearTimeout(id); }, [q]);
  const open = (u: UserRow) => { setTarget(u); setTyped(''); setError(''); };
  async function remove() {
    if (!target) return; setBusy(true); setError('');
    try { const r = await post('users/delete', { userId: target.id, confirmEmail: typed });
      if (!r.ok) { const code = (await r.json().catch(() => ({}))).error; setError(code === 'CONFIRM_MISMATCH' ? T.delMismatch : T.delFailed); return; }
      setUsers(list => list?.filter(u => u.id !== target.id) ?? null); setTarget(null);
    } catch { setError(T.delFailed); } finally { setBusy(false); }
  }
  const same = typed.trim().toLowerCase() === target?.email.toLowerCase();
  return <section className="panel admin-grants">
    <h2>{T.users}</h2><p className="muted small">{T.usersHint}</p>
    <div className="admin-grant-form"><label className="admin-search"><Search size={16}/><input type="search" placeholder={T.search} aria-label={T.search} value={q} onChange={e => setQ(e.target.value)}/></label></div>
    <ul className="admin-grant-list">
      {users?.map(u => <li key={u.id}><span className="admin-user"><strong>{u.email}</strong><small>{u.name} · {T.joined} {new Date(u.createdAt).toLocaleDateString('vi-VN')} · {u.workouts} {T.workouts}</small></span>
        <button type="button" className="text-button danger" onClick={() => open(u)}><Trash2 size={15}/> {T.del}</button></li>)}
      {users && !users.length && <li className="muted">{T.noUsers}</li>}
    </ul>
    {target && <Modal title={T.delTitle} close={() => setTarget(null)}>
      <p>{T.usersHint}</p><p><strong>{target.email}</strong></p>
      <label>{T.delType}<input autoComplete="off" value={typed} onChange={e => setTyped(e.target.value)}/></label>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button type="button" className="button primary admin-danger" disabled={!same || busy} onClick={() => void remove()}><Trash2 size={16}/> {busy ? '…' : T.delGo}</button>
      <button type="button" className="button secondary" onClick={() => setTarget(null)}>{T.cancel}</button>
    </Modal>}
  </section>;
}
