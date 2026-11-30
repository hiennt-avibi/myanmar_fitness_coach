'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { Check, Crown, Lock, Pencil, Plus, Sparkles, Trash2, Zap } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { billingPackageInput } from '@/shared/billing-package-input';
import type { CreditAction, FeatureKey, PackageKind } from '@/shared/billing';

// CMS: packages (price, days, credits, features per package), credit cost per AI action and "Tạm miễn phí" (default ON).
type Pkg = { id?: string; code: string; kind: PackageKind; nameEn: string; nameMy: string; taglineEn: string; taglineMy: string; price: number; currency: string; durationDays: number; credits: number; planMoves: number; features: FeatureKey[]; autoRenew: boolean; recommended: boolean; active: boolean; sortOrder: number };
type Data = { freeMode: boolean; demoPurchase: boolean; gated: FeatureKey[]; costs: Record<CreditAction, number>; features: FeatureKey[]; actions: CreditAction[]; actionFeature: Record<CreditAction, FeatureKey | null>; library: { total: number; premium: number }; packages: (Pkg & { id: string; inherited: FeatureKey[] })[] };
export const FEATURE_VI: Record<FeatureKey, string> = {
  ai_coach: 'AI Coach (chat)', ai_plan: 'Cập nhật plan tuần bằng AI', progress_review: 'AI đánh giá tiến độ tuần',
  workout_groups: 'Tất cả nhóm "Bài tập dành cho bạn" (không có: chỉ Toàn thân)', workout_options: 'Đổi bài, mức Nhẹ / Nặng (không có: chỉ mức Vừa)', progress_charts: 'Biểu đồ tiến độ chi tiết',
  custom_workout: 'Tự tạo buổi tập', meal_ai: 'AI đọc ảnh món ăn và ghi món bằng chữ', full_library: 'Kho bài tập đầy đủ (bài Premium)',
};
const ACTION_VI: Record<CreditAction, string> = { ai_coach: 'Mỗi câu trả lời của AI Coach', ai_plan: 'Mỗi lần AI cập nhật plan tuần', progress_review: 'Mỗi lần AI đánh giá tiến độ tuần', meal_photo: 'Mỗi lần AI đọc ảnh món ăn', food_parse: 'Mỗi lần AI ghi món ăn từ chữ', sets_parse: 'Mỗi lần AI ghi set tập từ chữ', workout_pick: 'Mỗi lần AI xếp bài tập tự do (mới, không tính lần xem lại)' };
const KIND_VI: Record<PackageKind, string> = { free: 'Miễn phí', subscription: 'Thuê bao', topup: 'Mua thêm credit' };
const ERRORS: Record<string, string> = { CODE_TAKEN: 'Mã gói đã tồn tại.', SUBSCRIPTION_NEEDS_PRICE_AND_DAYS: 'Gói thuê bao cần giá và số ngày lớn hơn 0.', TOPUP_NEEDS_PRICE_AND_CREDITS: 'Gói mua thêm cần giá và số credit lớn hơn 0.', FREE_REQUIRED: 'Không xoá được gói Miễn phí (có thể sửa).', PACKAGE_IN_USE: 'Đang có khách dùng gói này. Hãy bỏ tick “Hiện trên ứng dụng” để ẩn, không xoá.', ONE_FREE_PACKAGE: 'Chỉ có một gói Miễn phí đang hiện.', ADMIN_LOGIN_REQUIRED: 'Phiên quản trị đã hết. Hãy đăng nhập lại.' };
async function request<T>(route: string, data?: unknown): Promise<T> {
  const r = await fetch(`/api/admin/${route}`, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data), cache: 'no-store' });
  const body = await r.json(); if (!r.ok) throw new Error(ERRORS[body.error] ?? 'Không lưu được. Kiểm tra nội dung và thử lại.'); return body;
}
const money = (n: number, c: string) => `${new Intl.NumberFormat('vi-VN').format(n)} ${c}`;
const num = (n: number) => new Intl.NumberFormat('vi-VN').format(n);
const empty = (sortOrder: number, kind: PackageKind = 'subscription'): Pkg => ({ code: '', kind, nameEn: '', nameMy: '', taglineEn: '', taglineMy: '', price: 0, currency: 'Ks', durationDays: kind === 'subscription' ? 30 : 0, credits: 100, planMoves: 0, features: [], autoRenew: kind === 'subscription', recommended: false, active: true, sortOrder });
const planText = (p: Pkg) => p.planMoves > 0 ? ` · plan cơ bản ${p.planMoves} bài/ngày` : ' · plan đầy đủ';
const summary = (p: Pkg) => (p.kind === 'free' ? `${num(p.credits)} credit mỗi ngày` + planText(p) : p.kind === 'topup' ? `${money(p.price, p.currency)} · +${num(p.credits)} credit` : `${money(p.price, p.currency)} · ${p.durationDays} ngày · ${num(p.credits)} credit · ${p.autoRenew ? 'tự gia hạn' : 'mua một lần'}` + planText(p));

// Tier ladder (same rule as the server): a subscription inherits Free and every active subscription placed before it.
const giverOf = (pkg: Pkg, all: (Pkg & { id: string })[], f: FeatureKey) => pkg.kind !== 'subscription' ? undefined
  : all.find(p => p.id !== pkg.id && p.active && (p.kind === 'free' || (p.kind === 'subscription' && p.sortOrder < pkg.sortOrder)) && p.features.includes(f));

export function BillingView() {
  const [data, setData] = useState<Data | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<Pkg | null>(null), [remove, setRemove] = useState<(Pkg & { id: string }) | null>(null), [costs, setCosts] = useState<Record<CreditAction, number> | null>(null);
  async function load() { try { const d = await request<Data>('billing'); setData(d); setCosts(d.costs); setError(''); } catch (e) { setError((e as Error).message); } }
  useEffect(() => { void load(); }, []);
  async function saveSettings(next: { freeMode: boolean; demoPurchase?: boolean; gated: FeatureKey[]; costs: Record<CreditAction, number> }) {
    if (!data) return; const before = data; setData({ ...data, ...next }); setBusy(true); setError('');
    try { await request('billing/settings', next); setNotice('Đã lưu. Ứng dụng cập nhật khi người dùng mở lại.'); } catch (e) { setData(before); setError((e as Error).message); } finally { setBusy(false); }
  }
  async function savePkg(e: FormEvent) {
    e.preventDefault(); if (!edit) return; setBusy(true); setError('');
    try { await request('billing/package', billingPackageInput(edit)); setEdit(null); setNotice('Đã lưu gói. Giá và quyền lợi mới hiện trên ứng dụng ngay.'); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  if (!data || !costs) return <section className="ds-cms">{error ? <div className="ds-empty" role="alert">{error}<button className="ds-link" onClick={() => void load()}>Thử lại</button></div> : <p role="status">Đang tải gói dịch vụ…</p>}</section>;
  const groups: [PackageKind, string][] = [['free', 'Gói miễn phí'], ['subscription', 'Gói thuê bao'], ['topup', 'Gói mua thêm credit']];
  const costsChanged = data.actions.some(a => costs[a] !== data.costs[a]);
  return <section className="ds-cms ds-billing">
    <div className="ds-section-head"><div><span className="ds-eyebrow">Kinh doanh</span><h1>Gói & tính năng</h1><p className="ds-support">Hai lớp: quyền lợi theo gói (tính năng nào gói được dùng) và credit (chỉ cho các lượt AI tốn chi phí). Bài tập, video và giọng đọc luôn miễn phí.</p></div></div>
    {notice && <p className="ds-cms-success" role="status"><Check size={18}/>{notice}</p>}
    {error && !edit && !remove && <p className="ds-error" role="alert">{error}</p>}

    <div className={`ds-billing-mode ${data.freeMode ? 'free' : 'paid'}`}>
      <span className="ds-billing-mode-ico" aria-hidden="true">{data.freeMode ? <Sparkles size={22}/> : <Lock size={22}/>}</span>
      <span><strong>{data.freeMode ? 'Đang tạm miễn phí' : 'Đang áp dụng gói và credit'}</strong><small>{data.freeMode ? 'Mọi người dùng được dùng tất cả tính năng, không trừ credit. Ứng dụng vẫn hiện bảng gói để xem trước.' : 'Tính năng theo gói của từng người, mỗi lượt AI trừ credit. Chưa có thanh toán Mytel: người dùng chưa tự mua được gói.'}</small></span>
      <label className="ds-switch"><input type="checkbox" role="switch" checked={data.freeMode} disabled={busy} onChange={e => void saveSettings({ freeMode: e.target.checked, gated: data.gated, costs: data.costs })}/><i aria-hidden="true"/><span>Tạm miễn phí</span></label>
    </div>

    <div className="ds-billing-mode free">
      <span className="ds-billing-mode-ico" aria-hidden="true"><Crown size={22}/></span>
      <span><strong>Mua thử (demo)</strong><small>{data.demoPurchase ? 'Đang bật: người dùng bấm “Xác nhận” là gói được kích hoạt ngay, không thu tiền (ghi “demo” trong lịch sử). Tắt khi thanh toán Mytel chạy thật.' : 'Đang tắt: nút xác nhận chỉ hiện thông báo xem trước.'}</small></span>
      <label className="ds-switch"><input type="checkbox" role="switch" checked={data.demoPurchase} disabled={busy} onChange={e => void saveSettings({ freeMode: data.freeMode, demoPurchase: e.target.checked, gated: data.gated, costs: data.costs })}/><i aria-hidden="true"/><span>Mua thử</span></label>
    </div>

    <h2 className="ds-billing-h">Tính năng</h2>
    <p className="ds-support">Bật “Giới hạn theo gói” thì chỉ gói có tick tính năng đó mới dùng được. Tắt thì mọi người đều dùng được (lượt AI vẫn trừ credit nếu có đặt). Bài tập, video và giọng đọc luôn miễn phí.</p>
    <ul className="ds-billing-features">{data.features.map(f => { const on = data.gated.includes(f), inPkgs = data.packages.filter(p => p.kind !== 'topup' && p.active && p.features.includes(f)); return <li key={f}>
      <span><strong>{FEATURE_VI[f]}</strong><small>{on ? (inPkgs.length ? `Có trong: ${inPkgs.map(p => p.nameEn).join(', ')}` : 'Chưa gói nào có: không ai dùng được') : 'Mọi người dùng được'}{f === 'full_library' && ` · ${data.library.premium}/${data.library.total} bài đang là Premium (đánh dấu ở Kho video › Sửa thông tin bài tập)`}</small></span>
      <label className="ds-switch"><input type="checkbox" role="switch" aria-label={`${FEATURE_VI[f]}: giới hạn theo gói`} checked={on} disabled={busy} onChange={e => void saveSettings({ freeMode: data.freeMode, gated: e.target.checked ? [...data.gated, f] : data.gated.filter(x => x !== f), costs: data.costs })}/><i aria-hidden="true"/><span>{on ? 'Theo gói' : 'Mọi người'}</span></label>
    </li>; })}</ul>

    <h2 className="ds-billing-h">Credit cho mỗi lượt AI</h2>
    <p className="ds-support">Thứ tự trừ: credit miễn phí trong ngày, rồi credit của gói, rồi credit mua thêm. Đặt 0 nếu muốn lượt đó miễn phí.</p>
    <ul className="ds-billing-features">{data.actions.map(a => <li key={a}><span><strong>{ACTION_VI[a]}</strong>{data.actionFeature[a] && <small>Thuộc tính năng: {FEATURE_VI[data.actionFeature[a]!].split(' (')[0]}</small>}</span>
      <label className="ds-cost"><Zap size={16} aria-hidden="true"/><input type="number" min={0} max={100} inputMode="numeric" aria-label={`${ACTION_VI[a]}: số credit`} value={costs[a]} onChange={e => setCosts({ ...costs, [a]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}/><span>credit</span></label>
    </li>)}</ul>
    {costsChanged && <div className="ds-cms-actions ds-billing-costs-save"><button className="ds-btn ds-btn-primary" disabled={busy} onClick={() => void saveSettings({ freeMode: data.freeMode, gated: data.gated, costs })}>Lưu số credit</button><button className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setCosts(data.costs)}>Huỷ</button></div>}

    {groups.map(([kind, title]) => <div key={kind}>
      <div className="ds-billing-pkgs-head"><h2 className="ds-billing-h">{title}</h2>{kind !== 'free' && <button className="ds-btn ds-btn-secondary" onClick={() => { setError(''); setEdit(empty(data.packages.length, kind)); }}><Plus size={18}/>Thêm gói</button>}</div>
      <div className="ds-billing-pkgs">{data.packages.filter(p => p.kind === kind).map(p => <article key={p.id} className={`ds-billing-pkg ${p.active ? '' : 'off'}`}>
        <span className="ds-billing-pkg-ico" aria-hidden="true">{kind === 'subscription' ? <Crown size={20}/> : kind === 'topup' ? <Zap size={20}/> : <Sparkles size={20}/>}</span>
        <span className="ds-billing-pkg-main"><strong>{p.nameEn} · {p.nameMy}{p.recommended && <em>Đề xuất</em>}{!p.active && <em className="off">Đang ẩn</em>}</strong>
          <small>{summary(p)} · {p.code}</small>{p.taglineEn && <small className="ds-billing-tag">“{p.taglineEn}” · “{p.taglineMy}”</small>}
          {kind !== 'topup' && <span className="ds-billing-chips">{(() => { const own = p.features.filter(f => data.gated.includes(f)), inh = p.inherited.filter(f => data.gated.includes(f) && !own.includes(f));
            return own.length || inh.length ? <>{inh.map(f => <i key={f} className="inherited" title="Kế thừa từ gói thấp hơn">{FEATURE_VI[f].split(' (')[0]}</i>)}{own.map(f => <i key={f}>+ {FEATURE_VI[f].split(' (')[0]}</i>)}</> : <i className="none">Chỉ tính năng dành cho mọi người</i>; })()}</span>}</span>
        <span className="ds-cms-actions"><button className="ds-icon-action" aria-label={`Sửa ${p.nameEn}`} onClick={() => { setError(''); setEdit(p); }}><Pencil size={18}/></button>{kind !== 'free' && <button className="ds-icon-action" aria-label={`Xoá ${p.nameEn}`} onClick={() => { setError(''); setRemove(p); }}><Trash2 size={18}/></button>}</span>
      </article>)}</div>
    </div>)}

    <PrizeSettings/>

    {edit && <Modal title={edit.id ? `Sửa gói · ${KIND_VI[edit.kind]}` : `Thêm gói · ${KIND_VI[edit.kind]}`} close={() => { if (!busy) setEdit(null); }}>
      <form className="ds-cms-form" onSubmit={savePkg}>
        <div className="ds-filter-fields">
          <label>Tên (English)<input required maxLength={60} value={edit.nameEn} onChange={e => setEdit({ ...edit, nameEn: e.target.value })}/></label>
          <label>Tên (Myanmar)<input required maxLength={60} value={edit.nameMy} onChange={e => setEdit({ ...edit, nameMy: e.target.value })}/></label>
          <label>Mô tả ngắn (English)<input maxLength={80} value={edit.taglineEn} placeholder="Weekly plan updates" onChange={e => setEdit({ ...edit, taglineEn: e.target.value })}/></label>
          <label>Mô tả ngắn (Myanmar)<input maxLength={80} value={edit.taglineMy} onChange={e => setEdit({ ...edit, taglineMy: e.target.value })}/></label>
          <label>Mã gói (billing code)<input required pattern="[A-Za-z0-9_]{2,40}" maxLength={40} value={edit.code} placeholder="WEEKLY_FIT" onChange={e => setEdit({ ...edit, code: e.target.value.toUpperCase() })}/></label>
          {edit.kind !== 'free' && <><label>Giá<input required type="number" min={1} inputMode="numeric" value={edit.price} onChange={e => setEdit({ ...edit, price: Number(e.target.value) })}/></label>
            <label>Đơn vị tiền<input required maxLength={8} value={edit.currency} onChange={e => setEdit({ ...edit, currency: e.target.value })}/></label></>}
          {edit.kind === 'subscription' && <label>Số ngày sử dụng<input required type="number" min={1} max={3660} inputMode="numeric" value={edit.durationDays} onChange={e => setEdit({ ...edit, durationDays: Number(e.target.value) })}/></label>}
          <label>{edit.kind === 'free' ? 'Credit miễn phí mỗi ngày' : edit.kind === 'topup' ? 'Số credit cộng thêm' : 'Credit cho cả thời hạn gói'}<input required type="number" min={0} max={1000000} inputMode="numeric" value={edit.credits} onChange={e => setEdit({ ...edit, credits: Number(e.target.value) })}/></label>
          {edit.kind !== 'topup' && <label>Số bài mỗi ngày trong plan (0 = đầy đủ)<input type="number" min={0} max={20} inputMode="numeric" value={edit.planMoves} onChange={e => setEdit({ ...edit, planMoves: Number(e.target.value) })}/></label>}
          <label>Thứ tự hiển thị<input type="number" min={0} max={999} value={edit.sortOrder} onChange={e => setEdit({ ...edit, sortOrder: Number(e.target.value) })}/></label>
        </div>
        {edit.kind !== 'topup' && <fieldset className="ds-metadata-tags"><legend>Tính năng của gói</legend>
          <p className="ds-support">Gói cao hơn tự có mọi tính năng của gói Miễn phí và các gói thuê bao đứng trước (theo “Thứ tự hiển thị”), chỉ cần tick phần gói này thêm. Chỉ có tác dụng với tính năng đang “Giới hạn theo gói”.</p>
          {data.features.map(f => { const giver = giverOf(edit, data.packages, f); return <label key={f} className={`ds-check ${giver ? 'inherited' : ''}`}><input type="checkbox" disabled={!!giver} checked={!!giver || edit.features.includes(f)} onChange={() => setEdit({ ...edit, features: edit.features.includes(f) ? edit.features.filter(x => x !== f) : [...edit.features, f] })}/>{FEATURE_VI[f]}{giver ? <small className="ds-muted-inline"> · kế thừa từ gói {giver.nameEn}</small> : !data.gated.includes(f) && <small className="ds-muted-inline"> · đang mở cho mọi người</small>}</label>; })}
        </fieldset>}
        {edit.kind === 'subscription' && <label className="ds-check"><input type="checkbox" checked={edit.autoRenew} onChange={e => setEdit({ ...edit, autoRenew: e.target.checked })}/>Tự gia hạn</label>}
        {edit.kind === 'subscription' && <label className="ds-check"><input type="checkbox" checked={edit.recommended} onChange={e => setEdit({ ...edit, recommended: e.target.checked })}/>Gói đề xuất (chỉ một gói)</label>}
        <label className="ds-check"><input type="checkbox" checked={edit.active} onChange={e => setEdit({ ...edit, active: e.target.checked })}/>Hiện trên ứng dụng</label>
        {error && <p role="alert" className="ds-error">{error}</p>}
        <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu gói'}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setEdit(null)}>Huỷ</button></div>
      </form>
    </Modal>}
    {remove && <Modal title="Xoá gói?" close={() => { if (!busy) setRemove(null); }}><div className="ds-cms-form"><p><strong>{remove.nameEn} · {remove.nameMy}</strong></p><p>Gói sẽ biến mất khỏi ứng dụng. Người đang dùng gói này mất quyền lợi của gói. Muốn tạm ẩn thì bỏ tick “Hiện trên ứng dụng”.</p>{error && <p className="ds-error" role="alert">{error}</p>}
      <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await request('billing/package/delete', { id: remove.id, confirm: true }); setRemove(null); setNotice('Đã xoá gói.'); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}>Xoá gói</button><button className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setRemove(null)}>Huỷ</button></div></div></Modal>}
  </section>;
}

type PrizeData = { enabled: boolean; amounts: number[]; currency: string; rules: { workout: number; water: number; streak7: number; monthlyPackage: number }; pool: number; month: string;
  board: { userId: string; email: string; name: string; xp: number; workouts: number; waterDays: number; streaks: number; monthlyBonus: boolean }[] };
const RULE_VI = { workout: 'Mỗi buổi tập hoàn thành (tối đa 1 lần/ngày)', water: 'Mỗi ngày đạt mục tiêu nước', streak7: 'Mỗi chuỗi 7 ngày tập liên tiếp', monthlyPackage: 'Mua gói 30 ngày trở lên trong tháng' } as const;
// CMS: monthly prize plan (proposal). Ranks only; paying the winners stays a manual step for the owner.
function PrizeSettings() {
  const [d, setD] = useState<PrizeData | null>(null), [draft, setDraft] = useState<PrizeData | null>(null), [month, setMonth] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const load = (m = month) => request<PrizeData>(`billing/prize${m ? `?month=${m}` : ''}`).then(r => { setD(r); setDraft(r); setMonth(r.month); }).catch(e => setMsg((e as Error).message));
  useEffect(() => { void load(''); }, []);
  if (!d || !draft) return null;
  const changed = JSON.stringify([draft.enabled, draft.amounts, draft.currency, draft.rules]) !== JSON.stringify([d.enabled, d.amounts, d.currency, d.rules]);
  async function save() { if (!draft) return; setBusy(true); setMsg(''); try { await request('billing/prize', { enabled: draft.enabled, amounts: draft.amounts, currency: draft.currency, rules: draft.rules }); setMsg('Đã lưu giải thưởng.'); await load(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } }
  return <div className="ds-billing-prize">
    <div className="ds-billing-pkgs-head"><h2 className="ds-billing-h">Giải thưởng tháng</h2>
      <label className="ds-switch"><input type="checkbox" role="switch" checked={draft.enabled} onChange={e => setDraft({ ...draft, enabled: e.target.checked })}/><i aria-hidden="true"/><span>{draft.enabled ? 'Đang bật' : 'Đang tắt'}</span></label></div>
    <p className="ds-support">Top thuê bao trả phí nhiều XP nhất trong tháng (giờ Yangon) nhận thưởng. Bảng chỉ xếp hạng; việc trả thưởng do anh/chị duyệt và chi thủ công. Bật khi Mytel đã chốt ngân sách.</p>
    <div className="ds-filter-fields">
      {draft.amounts.map((a, i) => <label key={i}>Giải {i + 1}<input type="number" min={0} inputMode="numeric" value={a} onChange={e => setDraft({ ...draft, amounts: draft.amounts.map((v, j) => j === i ? Math.max(0, Number(e.target.value) || 0) : v) })}/></label>)}
      <label>Đơn vị tiền<input maxLength={8} value={draft.currency} onChange={e => setDraft({ ...draft, currency: e.target.value })}/></label>
    </div>
    <div className="ds-cms-actions">{draft.amounts.length < 10 && <button type="button" className="ds-btn ds-btn-secondary" onClick={() => setDraft({ ...draft, amounts: [...draft.amounts, 0] })}><Plus size={16}/>Thêm giải</button>}{draft.amounts.length > 1 && <button type="button" className="ds-btn ds-btn-secondary" onClick={() => setDraft({ ...draft, amounts: draft.amounts.slice(0, -1) })}>Bớt giải cuối</button>}</div>
    <p className="ds-support">Tổng quỹ: <strong>{money(draft.amounts.reduce((a, b) => a + b, 0), draft.currency)}</strong> mỗi tháng</p>
    <ul className="ds-billing-features">{(Object.keys(RULE_VI) as (keyof typeof RULE_VI)[]).map(k => <li key={k}><span><strong>{RULE_VI[k]}</strong></span>
      <label className="ds-cost"><input type="number" min={0} max={10000} inputMode="numeric" aria-label={`${RULE_VI[k]}: XP`} value={draft.rules[k]} onChange={e => setDraft({ ...draft, rules: { ...draft.rules, [k]: Math.max(0, Number(e.target.value) || 0) } })}/><span>XP</span></label></li>)}</ul>
    {changed && <div className="ds-cms-actions ds-billing-costs-save"><button className="ds-btn ds-btn-primary" disabled={busy} onClick={() => void save()}>Lưu giải thưởng</button><button className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setDraft(d)}>Huỷ</button></div>}
    {msg && <p className="ds-support" role="status">{msg}</p>}
    <div className="ds-billing-pkgs-head"><h3 className="ds-billing-h">Bảng xếp hạng</h3><label className="ds-month">Tháng<input type="month" value={month} onChange={e => { setMonth(e.target.value); void load(e.target.value); }}/></label></div>
    {!d.board.length ? <p className="ds-support">Chưa có thuê bao trả phí nào trong tháng này.</p> : <div className="ds-board-wrap"><table className="ds-board"><thead><tr><th>#</th><th>Tài khoản</th><th>XP</th><th>Buổi tập</th><th>Ngày đủ nước</th><th>Chuỗi 7 ngày</th><th>Thưởng</th></tr></thead>
      <tbody>{d.board.map((r, i) => <tr key={r.userId} className={i < d.amounts.length ? 'win' : ''}><td>{i + 1}</td><td><strong>{r.name}</strong><small>{r.email}</small></td><td>{num(r.xp)}</td><td>{r.workouts}</td><td>{r.waterDays}</td><td>{r.streaks}{r.monthlyBonus ? ' · gói tháng' : ''}</td><td>{i < d.amounts.length ? money(d.amounts[i], d.currency) : '—'}</td></tr>)}</tbody></table></div>}
  </div>;
}
