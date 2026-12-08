'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useEffect, useState, type FormEvent } from 'react';
import { Check, ChevronDown, ChevronUp, Clock, Play, Plus, Trash2, Upload } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { GYM_BANNERS, HOME_BANNERS } from '@/features/home/workout-catalog';
import { GroupFields, groupTitle, loadGroups, type CatalogGroup } from './catalog-group-ui';

type Place = 'home' | 'gym';
type StoredPlace = Place | 'both';
type Card = {
  id: string; slug: string; titleEn: string; titleMy: string; imageUrl: string; imagePos: string;
  minutes: number; place: StoredPlace; focus: string | null; access: 'free' | 'premium'; showOnToday: boolean;
  sortOrder: number; status: 'draft' | 'published'; seed: boolean; mode: 'auto' | 'curated';
};
type Draft = {
  id?: string; titleEn: string; titleMy: string; imageUrl: string; x: number; y: number;
  minutes: 10 | 15 | 20 | 30; place: Place | ''; showOnToday: boolean; status: 'draft' | 'published'; focus: string; seed: boolean;
};
const MINUTES = [10, 15, 20, 30] as const;
const PLACES: Place[] = ['home', 'gym'];
const PLACE_LABEL: Record<StoredPlace, string> = { home: 'Nhà', gym: 'Phòng tập', both: 'Nhà + Phòng tập' };
const FOCUS_VI: Record<string, string> = {
  stretch: 'Giãn cơ', all: 'Toàn thân', push: 'Đẩy', pull: 'Kéo', chest: 'Ngực', back: 'Lưng', shoulders: 'Vai',
  arms: 'Tay', legs: 'Chân', core: 'Bụng', cardio: 'Cardio', upperCore: 'Thân trên và bụng',
};
const FOCUSES = [...new Set([...HOME_BANNERS, ...GYM_BANNERS].map(b => b.focus))];
const ERRORS: Record<string, string> = {
  IMAGE_URL: 'Ảnh phải là tệp đã tải lên trong CMS.', PLACE_TAKEN: 'Đã có thẻ này ở nơi tập đã chọn.', NOT_FOUND: 'Không tìm thấy thẻ.',
  INVALID_INPUT: 'Không lưu được. Kiểm tra nội dung và thử lại.', ADMIN_LOGIN_REQUIRED: 'Phiên quản trị đã hết. Hãy đăng nhập lại.',
  MEDIA_TOO_LARGE: 'Tệp tối đa 150 MB.', UNSUPPORTED_MEDIA: 'Hãy dùng MP4/WebM cho video hoặc JPG/PNG/WebP cho ảnh.',
};
const empty = (): Draft => ({ titleEn: '', titleMy: '', imageUrl: '', x: 50, y: 40, minutes: 15, place: 'home', showOnToday: true, status: 'draft', focus: '', seed: false });
function posOf(value: string) {
  const match = /^(\d{1,3})% (\d{1,3})%$/.exec(value);
  const x = match ? Number(match[1]) : 50, y = match ? Number(match[2]) : 40;
  return { x: x <= 100 ? x : 50, y: y <= 100 ? y : 40 };
}
async function request<T>(route: string, data?: unknown): Promise<T> {
  const response = await fetch(`/api/admin/${route}`, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data), cache: 'no-store' });
  const body = await response.json();
  if (!response.ok) throw new Error(ERRORS[body.error] ?? 'Không lưu được. Kiểm tra nội dung và thử lại.');
  return body;
}

export function ComponentsView() {
  const { tr, locale } = useCmsLanguage();
  const [cards, setCards] = useState<Card[] | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<Place | 'all'>('all'), [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [remove, setRemove] = useState<Card | null>(null);
  const [groups, setGroups] = useState<CatalogGroup[]>([]), [addingGroup, setAddingGroup] = useState(false);
  async function load() { try { setCards((await request<{ cards: Card[] }>('collections')).cards); setGroups(await loadGroups()); setError(''); } catch (e) { setError((e as Error).message); } }
  useEffect(() => { void load(); }, []);
  const ordered = [...(cards ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
  const shown = ordered.filter(card => filter === 'all' || card.place === filter || card.place === 'both');
  function open(card?: Card) {
    setError(''); setNotice('');
    setAddingGroup(false);
    if (!card) { setDraft(empty()); return; }
    const pos = posOf(card.imagePos);
    setDraft({ id: card.id, titleEn: card.titleEn, titleMy: card.titleMy, imageUrl: card.imageUrl, x: pos.x, y: pos.y, minutes: (MINUTES as readonly number[]).includes(card.minutes) ? card.minutes as Draft['minutes'] : 15, place: card.place === 'both' ? '' : card.place, showOnToday: card.showOnToday, status: card.status, focus: card.focus ?? '', seed: card.seed });
  }
  function payload(next: Draft & { place: Place }, patch?: Partial<Pick<Draft, 'status'>>) {
    const status = patch?.status ?? next.status;
    return { ...(next.id ? { id: next.id } : { focus: next.focus }), titleEn: next.titleEn, titleMy: next.titleMy, imageUrl: next.imageUrl, imagePos: `${next.x}% ${next.y}%`, minutes: next.minutes, place: next.place, showOnToday: next.showOnToday, status };
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    if (!draft.imageUrl || !draft.place || (!draft.id && !draft.focus)) { setError('Không lưu được. Kiểm tra nội dung và thử lại.'); return; }
    setBusy(true); setError('');
    try { setCards((await request<{ cards: Card[] }>('collections/save', payload({ ...draft, place: draft.place }))).cards); setDraft(null); setNotice('Đã lưu thẻ.'); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function upload(file: File | undefined) {
    if (!file || !draft) return;
    if (file.size > 150 * 1024 * 1024) { setError(ERRORS.MEDIA_TOO_LARGE); return; }
    setUploading(true); setError('');
    try {
      const response = await fetch('/api/admin/media/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      const body = await response.json();
      if (!response.ok) throw new Error(ERRORS[body.error] ?? 'Tải tệp thất bại. Thử lại.');
      setDraft({ ...draft, imageUrl: body.url });
    } catch (e) { setError((e as Error).message); } finally { setUploading(false); }
  }
  async function move(id: string, dir: -1 | 1) {
    const index = shown.findIndex(card => card.id === id), nextIndex = index + dir;
    if (index < 0 || nextIndex < 0 || nextIndex >= shown.length || busy) return;
    const from = ordered.findIndex(card => card.id === shown[index].id), to = ordered.findIndex(card => card.id === shown[nextIndex].id);
    const next = [...ordered]; const [item] = next.splice(from, 1); next.splice(to, 0, item);
    setBusy(true); setError('');
    try { setCards((await request<{ cards: Card[] }>('collections/reorder', { ids: next.map(card => card.id) })).cards); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  function choosePlace(card: Card) {
    open(card);
    setError('Chọn Nhà hoặc Phòng tập trước khi lưu.');
  }
  async function hide(card: Card) {
    if (card.place === 'both') { choosePlace(card); return; }
    setBusy(true); setError('');
    try {
      if (card.seed) { setCards((await request<{ cards: Card[] }>('collections/delete', { id: card.id })).cards); setNotice('Đã ẩn thẻ. Thẻ gốc vẫn còn trong CMS.'); }
      else {
        const pos = posOf(card.imagePos);
        const body = payload({ id: card.id, titleEn: card.titleEn, titleMy: card.titleMy, imageUrl: card.imageUrl, x: pos.x, y: pos.y, minutes: card.minutes as Draft['minutes'], place: card.place, showOnToday: card.showOnToday, status: 'draft', focus: '', seed: false });
        setCards((await request<{ cards: Card[] }>('collections/save', body)).cards); setNotice('Đã lưu thẻ.');
      }
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function show(card: Card) {
    if (card.place === 'both') { choosePlace(card); return; }
    const pos = posOf(card.imagePos);
    setBusy(true); setError('');
    try {
      const body = payload({ id: card.id, titleEn: card.titleEn, titleMy: card.titleMy, imageUrl: card.imageUrl, x: pos.x, y: pos.y, minutes: card.minutes as Draft['minutes'], place: card.place, showOnToday: card.showOnToday, status: 'published', focus: '', seed: card.seed });
      setCards((await request<{ cards: Card[] }>('collections/save', body)).cards); setNotice('Đã lưu thẻ.');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function destroy() {
    if (!remove) return; setBusy(true); setError('');
    try { setCards((await request<{ cards: Card[] }>('collections/delete', { id: remove.id })).cards); setRemove(null); setNotice('Đã xóa thẻ.'); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <section className="ds-cms">
    <div className="ds-section-head"><div><span className="ds-eyebrow">{tr("Thẻ trang chính")}</span><h1>{tr("Thêm Component")}</h1><p className="ds-support">{tr("Sửa tiêu đề, ảnh, phút, nơi tập và thứ tự. Ẩn một thẻ thì ứng dụng không còn hiện thẻ đó. Thẻ gốc chỉ được ẩn, không xóa.")}</p></div><button className="ds-btn ds-btn-primary" onClick={() => open()} disabled={!cards}><Plus size={20}/>{tr("Thêm thẻ")}</button></div>
    <div className="ds-cms-place" role="tablist" aria-label={tr("Nơi tập")}>{(['all', ...PLACES] as const).map(place => <button key={place} type="button" role="tab" aria-selected={filter === place} className={filter === place ? 'on' : ''} onClick={() => setFilter(place)}>{tr(place === 'all' ? 'Tất cả' : PLACE_LABEL[place])}</button>)}</div>
    {notice && <p className="ds-cms-success" role="status"><Check size={18}/>{tr(notice)}</p>}
    {error && !draft && !remove && <div className="ds-empty" role="alert">{tr(error)}<button className="ds-link" onClick={() => void load()}>{tr("Thử lại")}</button></div>}
    {!cards && !error ? <p role="status">{tr("Đang tải thẻ…")}</p> : <div className="hc-admin-grid">{shown.map(card => <article key={card.id} className="hc-admin-card">
      <button type="button" className={`mf-wk ${card.status === 'draft' ? 'is-hidden' : ''}`} onClick={() => open(card)} aria-label={tr(`Sửa ${card.titleEn || card.slug}`)}>
        <i className="mf-wk-img" style={{ backgroundImage: card.imageUrl ? `url(${card.imageUrl})` : undefined, backgroundPosition: card.imagePos }} aria-hidden="true"/>
        <span className="mf-wk-chips"><span><Clock size={16} aria-hidden="true"/>{card.minutes} {tr("Phút")}</span></span>
        <strong className="mf-wk-title">{card.titleEn}</strong>
        <b className="mf-wk-play" aria-hidden="true"><Play size={18}/></b>
      </button>
      <span className="ds-cms-place-tags"><em className={card.place}>{tr(PLACE_LABEL[card.place])}</em><em>{tr(card.access === 'free' ? 'Miễn phí' : 'Premium')}</em><em>{tr(card.status === 'published' ? 'Đang sử dụng' : 'Đã ẩn')}</em>{card.showOnToday && <em>{tr("Today")}</em>}</span>
      <div className="ds-cms-actions">
        <button type="button" className="ds-icon-action" aria-label={tr("Đưa lên")} disabled={busy || shown[0]?.id === card.id} onClick={() => void move(card.id, -1)}><ChevronUp size={20}/></button>
        <button type="button" className="ds-icon-action" aria-label={tr("Đưa xuống")} disabled={busy || shown[shown.length - 1]?.id === card.id} onClick={() => void move(card.id, 1)}><ChevronDown size={20}/></button>
        <button type="button" className="ds-btn ds-btn-secondary" onClick={() => open(card)}>{tr("Sửa")}</button>
        {card.status === 'published' ? <button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => void hide(card)}>{tr("Ẩn thẻ")}</button> : <button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => void show(card)}>{tr("Hiện thẻ")}</button>}
        {!card.seed && <button type="button" className="ds-icon-action" aria-label={tr(`Xoá ${card.titleEn || card.slug}`)} onClick={() => { setRemove(card); setError(''); }}><Trash2 size={20}/></button>}
      </div>
    </article>)}</div>}
    {cards && !shown.length && <div className="ds-empty"><h2>{tr("Chưa có thẻ")}</h2></div>}
    {draft && <Modal title={tr(draft.id ? 'Sửa thẻ' : 'Thêm thẻ mới')} close={() => { if (!busy && !uploading) { setDraft(null); setError(''); } }}>
      <form className="ds-cms-form hc-card-form" onSubmit={save}>
        {draft.imageUrl && <button type="button" className="mf-wk hc-admin-preview" tabIndex={-1}><i className="mf-wk-img" style={{ backgroundImage: `url(${draft.imageUrl})`, backgroundPosition: `${draft.x}% ${draft.y}%` }} aria-hidden="true"/><span className="mf-wk-chips"><span><Clock size={16} aria-hidden="true"/>{draft.minutes} {tr("Phút")}</span></span><strong className="mf-wk-title">{draft.titleEn}</strong><b className="mf-wk-play" aria-hidden="true"><Play size={18}/></b></button>}
        <label>{tr("Tiêu đề tiếng Anh")}<input required maxLength={120} value={draft.titleEn} onChange={e => setDraft({ ...draft, titleEn: e.target.value })}/></label>
        <label>{tr("Tiêu đề tiếng Myanmar")}<input required maxLength={120} value={draft.titleMy} onChange={e => setDraft({ ...draft, titleMy: e.target.value })}/></label>
        <div className="ds-upload-row"><label className="ds-file"><Upload size={20}/>{tr(uploading ? 'Đang tải lên…' : 'Tải ảnh nền')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0])}/></label><small>{tr("JPG, PNG hoặc WebP.")}</small></div>
        <label>{tr("Điểm lấy nét ngang")}<input type="range" min={0} max={100} value={draft.x} onChange={e => setDraft({ ...draft, x: Number(e.target.value) })}/></label>
        <label>{tr("Điểm lấy nét dọc")}<input type="range" min={0} max={100} value={draft.y} onChange={e => setDraft({ ...draft, y: Number(e.target.value) })}/></label>
        <div className="hc-card-pair">
          <label>{tr("Phút")}<select value={draft.minutes} onChange={e => setDraft({ ...draft, minutes: Number(e.target.value) as Draft['minutes'] })}>{MINUTES.map(minutes => <option key={minutes} value={minutes}>{minutes}</option>)}</select></label>
          <label>{tr("Nơi tập")}<select required value={draft.place} onChange={e => setDraft({ ...draft, place: e.target.value as Place })}>{draft.place === '' && <option value="">{tr("Chọn nơi tập")}</option>}{PLACES.map(place => <option key={place} value={place}>{tr(PLACE_LABEL[place])}</option>)}</select></label>
        </div>
        <label>{tr("Nhóm cơ")}<select required={!draft.id} value={draft.focus} disabled={!!draft.id} onChange={e => { if (e.target.value === '__add__') { setAddingGroup(true); return; } setAddingGroup(false); setDraft({ ...draft, focus: e.target.value }); }}><option value="">{tr("Chọn nhóm cơ")}</option>{FOCUSES.map(focus => <option key={focus} value={focus}>{tr(FOCUS_VI[focus] ?? focus)}</option>)}{groups.filter(group => group.status === 'published' || `group:${group.slug}` === draft.focus).map(group => <option key={group.id} value={`group:${group.slug}`}>{groupTitle(group, locale)}{group.status === 'hidden' ? ` · ${tr("Đã ẩn")}` : ''}</option>)}{!draft.id && <option value="__add__">{tr("+ Thêm nhóm mới")}</option>}</select></label>
        {addingGroup && !draft.id && <GroupFields onDone={(next, slug) => { setGroups(next); setDraft(current => current ? { ...current, focus: `group:${slug}` } : current); setAddingGroup(false); }}/>}
        <label className="ds-check"><input type="checkbox" checked={draft.showOnToday} onChange={e => setDraft({ ...draft, showOnToday: e.target.checked })}/>{tr("Hiện trên Today")}</label>
        <p className="ds-support">{tr("Workouts vẫn hiện thẻ đã xuất bản.")}</p>
        <label>{tr("Trạng thái")}<select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as Draft['status'] })}><option value="published">{tr("Đang sử dụng")}</option><option value="draft">{tr("Đã ẩn")}</option></select></label>
        {draft.seed && <p className="ds-support">{tr("Thẻ gốc chỉ được ẩn, không xóa.")}</p>}
        {error && <p role="alert" className="ds-error">{tr(error)}</p>}
        <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy || uploading}>{tr(busy ? 'Đang lưu…' : draft.status === 'published' ? 'Lưu và xuất bản' : 'Lưu thẻ')}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading} onClick={() => { setDraft(null); setError(''); }}>{tr("Huỷ")}</button></div>
      </form>
    </Modal>}
    {remove && <Modal title={tr("Xóa thẻ này?")} close={() => { if (!busy) { setRemove(null); setError(''); } }}><div className="ds-cms-form"><p><strong>{remove.titleEn}</strong></p><p>{tr("Thẻ này sẽ bị xóa khỏi CMS, không khôi phục được.")}</p>{error && <p className="ds-error" role="alert">{tr(error)}</p>}<div className="ds-cms-actions"><button type="button" className="ds-btn ds-btn-primary" disabled={busy} onClick={() => void destroy()}>{tr("Xoá")}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setRemove(null)}>{tr("Huỷ")}</button></div></div></Modal>}
  </section>;
}
