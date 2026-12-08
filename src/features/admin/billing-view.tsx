'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useEffect, useState, type FormEvent } from 'react';
import { Check, Crown, Lock, Pencil, Plus, Sparkles, Trash2, Zap } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { billingPackageInput } from '@/shared/billing-package-input';
import type { CreditAction, FeatureKey, PackageKind } from '@/shared/billing';

// CMS: packages (price, days, credits, features per package), credit cost per AI action and "Tạm miễn phí" (default ON).
type Pkg = { id?: string; code: string; kind: PackageKind; nameEn: string; nameMy: string; taglineEn: string; taglineMy: string; price: number; currency: string; durationDays: number; credits: number; planMoves: number; stretchVideos: number; features: FeatureKey[]; autoRenew: boolean; recommended: boolean; active: boolean; sortOrder: number };
type Data = { demoPurchase: boolean; freeOnce?: boolean; gated: FeatureKey[]; costs: Record<CreditAction, number>; features: FeatureKey[]; actions: CreditAction[]; actionFeature: Record<CreditAction, FeatureKey | null>; library: { total: number; premium: number }; packages: (Pkg & { id: string; inherited: FeatureKey[] })[] };
export const FEATURE_VI: Record<FeatureKey, string> = {
  gym: 'Tập Gym: bài Gym, plan Gym, New to the gym (không có: chỉ tập tại nhà)', ai_coach: 'AI Coach (chat)', ai_plan: 'Cập nhật plan tuần bằng AI', progress_review: 'AI đánh giá tiến độ tuần',
  workout_groups: 'Tất cả nhóm "Bài tập dành cho bạn" (không có: chỉ Toàn thân)', workout_options: 'Đổi bài, mức Nhẹ / Nặng (không có: chỉ mức Vừa)', progress_charts: 'Biểu đồ tiến độ chi tiết',
  custom_workout: 'Tự tạo buổi tập', meal_ai: 'AI đọc ảnh món ăn và ghi món bằng chữ', full_library: 'Kho bài tập đầy đủ (bài Premium)', full_workout: 'Đủ 6 bài mỗi buổi tập tự do (không có: 3 bài + "Xem thêm" khoá)',
};
const ACTION_VI: Record<CreditAction, string> = { ai_coach: 'Mỗi câu trả lời của AI Coach', ai_plan: 'Mỗi lần AI cập nhật plan tuần', progress_review: 'Mỗi lần AI đánh giá tiến độ tuần', meal_photo: 'Mỗi lần AI đọc ảnh món ăn', food_parse: 'Mỗi lần AI ghi món ăn từ chữ', sets_parse: 'Mỗi lần AI ghi set tập từ chữ', workout_pick: 'Mỗi lần bấm "Đổi bài" (AI coach chọn bộ bài mới)' };
const KIND_VI: Record<PackageKind, string> = { free: 'Miễn phí', subscription: 'Thuê bao', topup: 'Mua thêm credit' };
const ERRORS: Record<string, string> = { CODE_TAKEN: 'Mã gói đã tồn tại.', SUBSCRIPTION_NEEDS_PRICE_AND_DAYS: 'Gói thuê bao cần giá và số ngày lớn hơn 0.', TOPUP_NEEDS_PRICE_AND_CREDITS: 'Gói mua thêm cần giá và số credit lớn hơn 0.', FREE_REQUIRED: 'Không xoá được gói Miễn phí (có thể sửa).', PACKAGE_IN_USE: 'Đang có khách dùng gói này. Hãy bỏ tick “Hiện trong ứng dụng” để ẩn, không xoá.', ONE_FREE_PACKAGE: 'Chỉ có một gói Miễn phí đang hiện.', ADMIN_LOGIN_REQUIRED: 'Phiên quản trị đã hết. Hãy đăng nhập lại.' };
async function request<T>(route: string, data?: unknown): Promise<T> {
  const r = await fetch(`/api/admin/${route}`, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data), cache: 'no-store' });
  const body = await r.json(); if (!r.ok) throw new Error(ERRORS[body.error] ?? 'Không lưu được. Kiểm tra nội dung và thử lại.'); return body;
}
const empty = (sortOrder: number, kind: PackageKind = 'subscription'): Pkg => ({ code: '', kind, nameEn: '', nameMy: '', taglineEn: '', taglineMy: '', price: 0, currency: 'Ks', durationDays: kind === 'subscription' ? 30 : 0, credits: 100, planMoves: 0, stretchVideos: 0, features: [], autoRenew: kind === 'subscription', recommended: false, active: true, sortOrder });


// Tier ladder (same rule as the server): a subscription inherits Free and every active subscription placed before it.
const giverOf = (pkg: Pkg, all: (Pkg & { id: string })[], f: FeatureKey) => pkg.kind !== 'subscription' ? undefined
  : all.find(p => p.id !== pkg.id && p.active && (p.kind === 'free' || (p.kind === 'subscription' && p.sortOrder < pkg.sortOrder)) && p.features.includes(f));

export function BillingView() {
  const { tr, locale } = useCmsLanguage();
  const money = (n: number, c: string) => `${new Intl.NumberFormat(locale).format(n)} ${c}`;
  const num = (n: number) => new Intl.NumberFormat(locale).format(n);
  const planText = (p: Pkg) => (p.planMoves > 0 ? tr(` · plan cơ bản ${p.planMoves} bài/ngày`) : tr(' · plan đầy đủ')) + (p.stretchVideos > 0 ? tr(` · ${p.stretchVideos} video giãn cơ`) : '');
  const summary = (p: Pkg) => (p.kind === 'free' ? tr(data?.freeOnce ? `${num(p.credits)} credit tặng 1 lần` : `${num(p.credits)} credit mỗi ngày`) + planText(p) : p.kind === 'topup' ? `${money(p.price, p.currency)} · +${num(p.credits)} credit` : tr(`${money(p.price, p.currency)} · ${p.durationDays} ngày · ${num(p.credits)} credit · ${p.autoRenew ? tr('tự gia hạn') : tr('mua một lần')}`) + planText(p));

  const [data, setData] = useState<Data | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<Pkg | null>(null), [remove, setRemove] = useState<(Pkg & { id: string }) | null>(null), [costs, setCosts] = useState<Record<CreditAction, number> | null>(null);
  async function load() { try { const d = await request<Data>('billing'); setData(d); setCosts(d.costs); setError(''); } catch (e) { setError((e as Error).message); } }
  useEffect(() => { void load(); }, []);
  async function saveSettings(next: { demoPurchase?: boolean; freeOnce?: boolean; gated: FeatureKey[]; costs: Record<CreditAction, number> }) {
    if (!data) return; const before = data; setData({ ...data, ...next }); setBusy(true); setError('');
    try { await request('billing/settings', next); setNotice('Đã lưu. Ứng dụng cập nhật khi người dùng mở lại.'); } catch (e) { setData(before); setError((e as Error).message); } finally { setBusy(false); }
  }
  async function savePkg(e: FormEvent) {
    e.preventDefault(); if (!edit) return; setBusy(true); setError('');
    try { await request('billing/package', billingPackageInput(edit)); setEdit(null); setNotice('Đã lưu gói. Giá và quyền lợi mới hiện trên ứng dụng ngay.'); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  if (!data || !costs) return <section className="ds-cms">{error ? <div className="ds-empty" role="alert">{tr(error)}<button className="ds-link" onClick={() => void load()}>{tr("Thử lại")}</button></div> : <p role="status">{tr("Đang tải gói dịch vụ…")}</p>}</section>;
  const groups: [PackageKind, string][] = [['free', 'Gói miễn phí'], ['subscription', 'Gói thuê bao'], ['topup', 'Gói mua thêm credit']];
  const costsChanged = data.actions.some(a => costs[a] !== data.costs[a]);
  return <section className="ds-cms ds-billing">
    <div className="ds-section-head"><div><span className="ds-eyebrow">{tr("Kinh doanh")}</span><h1>{tr("Gói & tính năng")}</h1><p className="ds-support">{tr("Hai lớp: quyền lợi theo gói (tính năng nào gói được dùng) và credit (chỉ cho các lượt AI tốn chi phí). Bài tập, video và giọng đọc luôn miễn phí.")}</p></div></div>
    {notice && <p className="ds-cms-success" role="status"><Check size={18}/>{tr(notice)}</p>}
    {error && !edit && !remove && <p className="ds-error" role="alert">{tr(error)}</p>}

    <div className="ds-billing-mode paid">
      <span className="ds-billing-mode-ico" aria-hidden="true"><Lock size={22}/></span>
      <span><strong>{tr("Đang áp dụng gói và credit")}</strong><small>{tr("Không có chế độ miễn phí: tính năng theo gói của từng người, mỗi lượt AI trừ credit, hết credit thì người dùng phải mua thêm.")}</small></span>
    </div>

    <div className="ds-billing-mode free">
      <span className="ds-billing-mode-ico" aria-hidden="true"><Crown size={22}/></span>
      <span><strong>{tr("Mua thử (demo)")}</strong><small>{tr(data.demoPurchase ? 'Đang bật: người dùng bấm “Xác nhận” là gói được kích hoạt ngay, không thu tiền (ghi “demo” trong lịch sử). Tắt khi thanh toán Mytel chạy thật.' : 'Đang tắt: nút xác nhận chỉ hiện thông báo xem trước.')}</small></span>
      <label className="ds-switch"><input type="checkbox" role="switch" checked={data.demoPurchase} disabled={busy} onChange={e => void saveSettings({ demoPurchase: e.target.checked, gated: data.gated, costs: data.costs })}/><i aria-hidden="true"/><span>{tr("Mua thử")}</span></label>
    </div>

    <div className="ds-billing-mode free">
      <span className="ds-billing-mode-ico" aria-hidden="true"><Zap size={22}/></span>
      <span><strong>{tr("Credit gói Miễn phí: tặng 1 lần")}</strong><small>{tr(data.freeOnce ? 'Đang bật: số credit của gói Miễn phí được tặng 1 lần cho mỗi tài khoản, không reset, không hết hạn.' : 'Đang tắt: số credit của gói Miễn phí reset mỗi ngày (giờ Yangon).')}</small></span>
      <label className="ds-switch"><input type="checkbox" role="switch" checked={!!data.freeOnce} disabled={busy} onChange={e => void saveSettings({ freeOnce: e.target.checked, gated: data.gated, costs: data.costs })}/><i aria-hidden="true"/><span>{tr("Tặng 1 lần")}</span></label>
    </div>

    <h2 className="ds-billing-h">{tr("Tính năng")}</h2>
    <p className="ds-support">{tr("Bật “Giới hạn theo gói” thì chỉ gói có tick tính năng đó mới dùng được. Tắt thì mọi người đều dùng được (lượt AI vẫn trừ credit nếu có đặt). Bài tập, video và giọng đọc luôn miễn phí.")}</p>
    <ul className="ds-billing-features">{data.features.map(f => { const on = data.gated.includes(f), inPkgs = data.packages.filter(p => p.kind !== 'topup' && p.active && p.features.includes(f)); return <li key={f}>
      <span><strong>{tr(FEATURE_VI[f])}</strong><small>{tr(on ? (inPkgs.length ? `Có trong: ${inPkgs.map(p => p.nameEn).join(', ')}` : 'Chưa gói nào có: không ai dùng được') : 'Mọi người dùng được')}{tr(f === 'full_library' && ` · ${data.library.premium}/${data.library.total} bài đang là Premium (đánh dấu ở Kho video › Sửa thông tin bài tập)`)}</small></span>
      <label className="ds-switch"><input type="checkbox" role="switch" aria-label={tr(`${FEATURE_VI[f]}: giới hạn theo gói`)} checked={on} disabled={busy} onChange={e => void saveSettings({ gated: e.target.checked ? [...data.gated, f] : data.gated.filter(x => x !== f), costs: data.costs })}/><i aria-hidden="true"/><span>{tr(on ? 'Theo gói' : 'Mọi người')}</span></label>
    </li>; })}</ul>

    <h2 className="ds-billing-h">{tr("Credit cho mỗi lượt AI")}</h2>
    <p className="ds-support">{tr("Thứ tự trừ: credit miễn phí trong ngày, rồi credit của gói, rồi credit mua thêm. Đặt 0 nếu muốn lượt đó miễn phí.")}</p>
    <ul className="ds-billing-features">{data.actions.map(a => <li key={a}><span><strong>{tr(ACTION_VI[a])}</strong>{data.actionFeature[a] && <small>{tr("Thuộc tính năng:")} {tr(FEATURE_VI[data.actionFeature[a]!].split(' (')[0])}</small>}</span>
      <label className="ds-cost"><Zap size={16} aria-hidden="true"/><input type="number" min={0} max={100} inputMode="numeric" aria-label={tr(`${ACTION_VI[a]}: số credit`)} value={costs[a]} onChange={e => setCosts({ ...costs, [a]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}/><span>{tr("credit")}</span></label>
    </li>)}</ul>
    {costsChanged && <div className="ds-cms-actions ds-billing-costs-save"><button className="ds-btn ds-btn-primary" disabled={busy} onClick={() => void saveSettings({ gated: data.gated, costs })}>{tr("Lưu số credit")}</button><button className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setCosts(data.costs)}>{tr("Huỷ")}</button></div>}

    {groups.map(([kind, title]) => <div key={kind}>
      <div className="ds-billing-pkgs-head"><h2 className="ds-billing-h">{tr(title)}</h2>{kind !== 'free' && <button className="ds-btn ds-btn-secondary" onClick={() => { setError(''); setEdit(empty(data.packages.length, kind)); }}><Plus size={18}/>{tr("Thêm gói")}</button>}</div>
      <div className="ds-billing-pkgs">{data.packages.filter(p => p.kind === kind).map(p => <article key={p.id} className={`ds-billing-pkg ${p.active ? '' : 'off'}`}>
        <span className="ds-billing-pkg-ico" aria-hidden="true">{kind === 'subscription' ? <Crown size={20}/> : kind === 'topup' ? <Zap size={20}/> : <Sparkles size={20}/>}</span>
        <span className="ds-billing-pkg-main"><strong>{p.nameEn} · {p.nameMy}{p.recommended && <em>{tr("Đề xuất")}</em>}{!p.active && <em className="off">{tr("Đang ẩn")}</em>}</strong>
          <small>{tr(summary(p))} · {p.code}</small>{p.taglineEn && <small className="ds-billing-tag">“{p.taglineEn}” · “{p.taglineMy}”</small>}
          {kind !== 'topup' && <span className="ds-billing-chips">{(() => { const own = p.features.filter(f => data.gated.includes(f)), inh = p.inherited.filter(f => data.gated.includes(f) && !own.includes(f));
            return own.length || inh.length ? <>{inh.map(f => <i key={f} className="inherited" title={tr("Kế thừa từ gói thấp hơn")}>{tr(FEATURE_VI[f].split(' (')[0])}</i>)}{own.map(f => <i key={f}>+ {tr(FEATURE_VI[f].split(' (')[0])}</i>)}</> : <i className="none">{tr("Chỉ tính năng dành cho mọi người")}</i>; })()}</span>}</span>
        <span className="ds-cms-actions"><button className="ds-icon-action" aria-label={tr(`Sửa ${p.nameEn}`)} onClick={() => { setError(''); setEdit(p); }}><Pencil size={18}/></button>{kind !== 'free' && <button className="ds-icon-action" aria-label={tr(`Xoá ${p.nameEn}`)} onClick={() => { setError(''); setRemove(p); }}><Trash2 size={18}/></button>}</span>
      </article>)}</div>
    </div>)}

    <PrizeSettings/>

    {edit && <Modal title={tr(edit.id ? `Sửa gói · ${KIND_VI[edit.kind]}` : `Thêm gói · ${KIND_VI[edit.kind]}`)} close={() => { if (!busy) setEdit(null); }}>
      <form className="ds-cms-form" onSubmit={savePkg}>
        <div className="ds-filter-fields">
          <label>{tr("Tên (English)")}<input required maxLength={60} value={edit.nameEn} onChange={e => setEdit({ ...edit, nameEn: e.target.value })}/></label>
          <label>{tr("Tên (Myanmar)")}<input required maxLength={60} value={edit.nameMy} onChange={e => setEdit({ ...edit, nameMy: e.target.value })}/></label>
          <label>{tr("Mô tả ngắn (English)")}<input maxLength={80} value={edit.taglineEn} placeholder={tr("Weekly plan updates")} onChange={e => setEdit({ ...edit, taglineEn: e.target.value })}/></label>
          <label>{tr("Mô tả ngắn (Myanmar)")}<input maxLength={80} value={edit.taglineMy} onChange={e => setEdit({ ...edit, taglineMy: e.target.value })}/></label>
          <label>{tr("Mã gói (billing code)")}<input required pattern="[A-Za-z0-9_]{2,40}" maxLength={40} value={edit.code} placeholder={tr("WEEKLY_FIT")} onChange={e => setEdit({ ...edit, code: e.target.value.toUpperCase() })}/></label>
          {edit.kind !== 'free' && <><label>{tr("Giá")}<input required type="number" min={1} inputMode="numeric" value={edit.price} onChange={e => setEdit({ ...edit, price: Number(e.target.value) })}/></label>
            <label>{tr("Đơn vị tiền")}<input required maxLength={8} value={edit.currency} onChange={e => setEdit({ ...edit, currency: e.target.value })}/></label></>}
          {edit.kind === 'subscription' && <label>{tr("Số ngày sử dụng")}<input required type="number" min={1} max={3660} inputMode="numeric" value={edit.durationDays} onChange={e => setEdit({ ...edit, durationDays: Number(e.target.value) })}/></label>}
          <label>{tr(edit.kind === 'free' ? 'Credit miễn phí mỗi ngày' : edit.kind === 'topup' ? 'Số credit cộng thêm' : 'Credit cho cả thời hạn gói')}<input required type="number" min={0} max={1000000} inputMode="numeric" value={edit.credits} onChange={e => setEdit({ ...edit, credits: Number(e.target.value) })}/></label>
          {edit.kind !== 'topup' && <label>{tr("Số bài mỗi ngày trong plan (0 = đầy đủ)")}<input type="number" min={0} max={20} inputMode="numeric" value={edit.planMoves} onChange={e => setEdit({ ...edit, planMoves: Number(e.target.value) })}/></label>}
          {edit.kind !== 'topup' && <label>{tr("Số video giãn cơ được xem (0 = tất cả; video cũ nhất mở trước)")}<input type="number" min={0} max={200} inputMode="numeric" value={edit.stretchVideos ?? 0} onChange={e => setEdit({ ...edit, stretchVideos: Math.max(0, Math.min(200, Number(e.target.value) || 0)) })}/></label>}
          <label>{tr("Thứ tự hiển thị")}<input type="number" min={0} max={999} value={edit.sortOrder} onChange={e => setEdit({ ...edit, sortOrder: Number(e.target.value) })}/></label>
        </div>
        {edit.kind !== 'topup' && <fieldset className="ds-metadata-tags"><legend>{tr("Tính năng của gói")}</legend>
          <p className="ds-support">{tr("Gói cao hơn tự có mọi tính năng của gói Miễn phí và các gói thuê bao đứng trước (theo “Thứ tự hiển thị”), chỉ cần tick phần gói này thêm. Chỉ có tác dụng với tính năng đang “Giới hạn theo gói”.")}</p>
          {data.features.map(f => { const giver = giverOf(edit, data.packages, f); return <label key={f} className={`ds-check ${giver ? 'inherited' : ''}`}><input type="checkbox" disabled={!!giver} checked={!!giver || edit.features.includes(f)} onChange={() => setEdit({ ...edit, features: edit.features.includes(f) ? edit.features.filter(x => x !== f) : [...edit.features, f] })}/>{tr(FEATURE_VI[f])}{giver ? <small className="ds-muted-inline">  {tr("· kế thừa từ gói")} {giver.nameEn}</small> : !data.gated.includes(f) && <small className="ds-muted-inline">  {tr("· đang mở cho mọi người")}</small>}</label>; })}
        </fieldset>}
        {edit.kind === 'subscription' && <label className="ds-check"><input type="checkbox" checked={edit.autoRenew} onChange={e => setEdit({ ...edit, autoRenew: e.target.checked })}/>{tr("Tự gia hạn")}</label>}
        {edit.kind === 'subscription' && <label className="ds-check"><input type="checkbox" checked={edit.recommended} onChange={e => setEdit({ ...edit, recommended: e.target.checked })}/>{tr("Gói đề xuất (chỉ một gói)")}</label>}
        <label className="ds-check"><input type="checkbox" checked={edit.active} onChange={e => setEdit({ ...edit, active: e.target.checked })}/>{tr("Hiện trong ứng dụng")}</label>
        {error && <p role="alert" className="ds-error">{tr(error)}</p>}
        <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy}>{tr(busy ? 'Đang lưu…' : 'Lưu gói')}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setEdit(null)}>{tr("Huỷ")}</button></div>
      </form>
    </Modal>}
    {remove && <Modal title={tr("Xoá gói?")} close={() => { if (!busy) setRemove(null); }}><div className="ds-cms-form"><p><strong>{remove.nameEn} · {remove.nameMy}</strong></p><p>{tr("Gói sẽ biến mất khỏi ứng dụng. Người đang dùng gói này mất quyền lợi của gói. Muốn tạm ẩn thì bỏ tick “Hiện trong ứng dụng”.")}</p>{error && <p className="ds-error" role="alert">{tr(error)}</p>}
      <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await request('billing/package/delete', { id: remove.id, confirm: true }); setRemove(null); setNotice('Đã xoá gói.'); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}>{tr("Xoá gói")}</button><button className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setRemove(null)}>{tr("Huỷ")}</button></div></div></Modal>}
  </section>;
}

type PrizeData = { enabled: boolean; amounts: number[]; currency: string; rules: { workout: number; water: number; streak7: number; monthlyPackage: number }; pool: number; month: string;
  board: { userId: string; email: string; name: string; xp: number; workouts: number; waterDays: number; streaks: number; monthlyBonus: boolean }[] };
const RULE_VI = { workout: 'Mỗi buổi tập hoàn thành (tối đa 1 lần/ngày)', water: 'Mỗi ngày đạt mục tiêu nước', streak7: 'Mỗi chuỗi 7 ngày tập liên tiếp', monthlyPackage: 'Mua gói 30 ngày trở lên trong tháng' } as const;
// CMS: monthly prize plan (proposal). Ranks only; paying the winners stays a manual step for the owner.
function PrizeSettings() {
  const { tr, locale } = useCmsLanguage();
  const money = (n: number, c: string) => `${new Intl.NumberFormat(locale).format(n)} ${c}`;
  const num = (n: number) => new Intl.NumberFormat(locale).format(n);

  const [d, setD] = useState<PrizeData | null>(null), [draft, setDraft] = useState<PrizeData | null>(null), [month, setMonth] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const load = (m = month) => request<PrizeData>(`billing/prize${m ? `?month=${m}` : ''}`).then(r => { setD(r); setDraft(r); setMonth(r.month); }).catch(e => setMsg((e as Error).message));
  useEffect(() => { void load(''); }, []);
  if (!d || !draft) return null;
  const changed = JSON.stringify([draft.enabled, draft.amounts, draft.currency, draft.rules]) !== JSON.stringify([d.enabled, d.amounts, d.currency, d.rules]);
  async function save() { if (!draft) return; setBusy(true); setMsg(''); try { await request('billing/prize', { enabled: draft.enabled, amounts: draft.amounts, currency: draft.currency, rules: draft.rules }); setMsg('Đã lưu giải thưởng.'); await load(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } }
  return <div className="ds-billing-prize">
    <div className="ds-billing-pkgs-head"><h2 className="ds-billing-h">{tr("Giải thưởng tháng")}</h2>
      <label className="ds-switch"><input type="checkbox" role="switch" checked={draft.enabled} onChange={e => setDraft({ ...draft, enabled: e.target.checked })}/><i aria-hidden="true"/><span>{tr(draft.enabled ? 'Đang bật' : 'Đang tắt')}</span></label></div>
    <p className="ds-support">{tr("Top thuê bao trả phí nhiều XP nhất trong tháng (giờ Yangon) nhận thưởng. Bảng chỉ xếp hạng; việc trả thưởng do anh/chị duyệt và chi thủ công. Bật khi Mytel đã chốt ngân sách.")}</p>
    <div className="ds-filter-fields">
      {draft.amounts.map((a, i) => <label key={i}>{tr("Giải")} {i + 1}<input type="number" min={0} inputMode="numeric" value={a} onChange={e => setDraft({ ...draft, amounts: draft.amounts.map((v, j) => j === i ? Math.max(0, Number(e.target.value) || 0) : v) })}/></label>)}
      <label>{tr("Đơn vị tiền")}<input maxLength={8} value={draft.currency} onChange={e => setDraft({ ...draft, currency: e.target.value })}/></label>
    </div>
    <div className="ds-cms-actions">{draft.amounts.length < 10 && <button type="button" className="ds-btn ds-btn-secondary" onClick={() => setDraft({ ...draft, amounts: [...draft.amounts, 0] })}><Plus size={16}/>{tr("Thêm giải")}</button>}{draft.amounts.length > 1 && <button type="button" className="ds-btn ds-btn-secondary" onClick={() => setDraft({ ...draft, amounts: draft.amounts.slice(0, -1) })}>{tr("Bớt giải cuối")}</button>}</div>
    <p className="ds-support">{tr("Tổng quỹ:")} <strong>{money(draft.amounts.reduce((a, b) => a + b, 0), draft.currency)}</strong>  {tr("mỗi tháng")}</p>
    <ul className="ds-billing-features">{(Object.keys(RULE_VI) as (keyof typeof RULE_VI)[]).map(k => <li key={k}><span><strong>{tr(RULE_VI[k])}</strong></span>
      <label className="ds-cost"><input type="number" min={0} max={10000} inputMode="numeric" aria-label={tr(`${RULE_VI[k]}: XP`)} value={draft.rules[k]} onChange={e => setDraft({ ...draft, rules: { ...draft.rules, [k]: Math.max(0, Number(e.target.value) || 0) } })}/><span>{tr("XP")}</span></label></li>)}</ul>
    {changed && <div className="ds-cms-actions ds-billing-costs-save"><button className="ds-btn ds-btn-primary" disabled={busy} onClick={() => void save()}>{tr("Lưu giải thưởng")}</button><button className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setDraft(d)}>{tr("Huỷ")}</button></div>}
    {msg && <p className="ds-support" role="status">{msg}</p>}
    <div className="ds-billing-pkgs-head"><h3 className="ds-billing-h">{tr("Bảng xếp hạng")}</h3><label className="ds-month">{tr("Tháng")}<input type="month" value={month} onChange={e => { setMonth(e.target.value); void load(e.target.value); }}/></label></div>
    {!d.board.length ? <p className="ds-support">{tr("Chưa có thuê bao trả phí nào trong tháng này.")}</p> : <div className="ds-board-wrap"><table className="ds-board"><thead><tr><th>#</th><th>{tr("Tài khoản")}</th><th>{tr("XP")}</th><th>{tr("Buổi tập")}</th><th>{tr("Ngày đủ nước")}</th><th>{tr("Chuỗi 7 ngày")}</th><th>{tr("Thưởng")}</th></tr></thead>
      <tbody>{d.board.map((r, i) => <tr key={r.userId} className={i < d.amounts.length ? 'win' : ''}><td>{i + 1}</td><td><strong>{r.name}</strong><small>{r.email}</small></td><td>{num(r.xp)}</td><td>{r.workouts}</td><td>{r.waterDays}</td><td>{r.streaks}{tr(r.monthlyBonus ? ' · gói tháng' : '')}</td><td>{i < d.amounts.length ? money(d.amounts[i], d.currency) : '—'}</td></tr>)}</tbody></table></div>}
  </div>;
}
