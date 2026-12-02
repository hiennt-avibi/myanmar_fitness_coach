'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useEffect, useState, type FormEvent } from 'react';
import { Check, ChevronDown, Film, Plus, Search, Trash2, Upload, Users } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { CMS_MUSCLES, CMS_MUSCLE_LABELS, type CmsMuscle } from '@/shared/catalog-muscles';
import { availableAt, HOME_EQUIPMENT } from '@/shared/exercise-place';

type Place = 'home' | 'gym';
const PLACES: Place[] = ['home', 'gym'];
const PLACE_LABELS: Record<Place, string> = { home: 'Nhà', gym: 'Phòng tập' };
const EQUIPMENT: [string, string][] = [['body weight', 'Trọng lượng cơ thể'], ['band', 'Dây kháng lực'], ['dumbbell', 'Tạ đơn'], ['barbell', 'Tạ đòn'], ['bench', 'Ghế tập'], ['machine', 'Máy tập'], ['cable', 'Cáp kéo']];

type Trainer = { id: string; name: string; bio: string; active: boolean };
type Exercise = { id: string; name: string; primaryMuscles?: string[]; equipment?: string[]; difficulty?: string; tracking?: string; tags?: string[]; guidance?: { perSide?: boolean } | null };
type Video = { id: string; exerciseId: string; trainerId: string | null; title: string; url: string; posterUrl: string | null; status: string; rightsConfirmed: boolean; trainer: Trainer | null; exercise: Exercise };
type Contents = { videos: Video[]; trainers: Trainer[]; exercises: Exercise[] };
type Draft = { id?: string; exerciseId: string; trainerId: string | null; title: string; url: string; posterUrl: string | null; status: 'draft' | 'published' | 'archived'; rightsConfirmed: boolean };
const empty = (): Draft => ({ exerciseId: '', trainerId: null, title: '', url: '', posterUrl: null, status: 'draft', rightsConfirmed: false });
const placesOf = (e: Exercise): Place[] => PLACES.filter(p => availableAt({ id: e.id, equipment: e.equipment ?? [], tags: e.tags ?? [] }, p));
const musclesOf = (e?: Exercise) => (e?.primaryMuscles ?? []).filter((m): m is CmsMuscle => (CMS_MUSCLES as readonly string[]).includes(m));
const STATUS: Record<string, string> = { draft: 'Bản nháp', published: 'Đang sử dụng', archived: 'Đã ẩn' };
const ERRORS: Record<string, string> = { RIGHTS_REQUIRED: 'Hãy xác nhận quyền sử dụng trước khi xuất bản.', TRAINER_UNAVAILABLE: 'PT này đã ngừng hoạt động. Hãy chọn kho chung hoặc PT khác.', MEDIA_TOO_LARGE: 'Tệp tối đa 150 MB.', UNSUPPORTED_MEDIA: 'Hãy dùng MP4/WebM cho video hoặc JPG/PNG/WebP cho ảnh.', ADMIN_LOGIN_REQUIRED: 'Phiên quản trị đã hết. Hãy đăng nhập lại.', UNKNOWN_EXERCISE: 'Hãy chọn bài tập cho video.', HOME_EQUIPMENT_ONLY: 'Bài tập ở nhà chỉ dùng trọng lượng cơ thể, dây kháng lực hoặc tạ đơn. Bỏ tick Nhà nếu cần thiết bị khác.' };
async function request<T>(route: string, data?: unknown): Promise<T> {
  const response = await fetch(`/api/admin/${route}`, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data), cache: 'no-store' });
  const body = await response.json();
  if (!response.ok) throw new Error(ERRORS[body.error] ?? 'Không lưu được. Kiểm tra nội dung và thử lại.');
  return body;
}
export function CatalogView() {
  const { tr, locale } = useCmsLanguage();
  const [data, setData] = useState<Contents | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [query, setQuery] = useState(''), [status, setStatus] = useState('all'), [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [remove, setRemove] = useState<Video | null>(null), [exerciseEdit, setExerciseEdit] = useState<Exercise | 'new' | null>(null);
  async function load() { try { setData(await request<Contents>('catalog')); setError(''); } catch (e) { setError((e as Error).message); } }
  useEffect(() => { void load(); }, []);
  async function save(e: FormEvent) {
    e.preventDefault(); if (!draft) return; setBusy(true); setError('');
    try { await request('catalog/save', draft); setDraft(null); setNotice('Đã lưu video. Nội dung xuất bản sẽ có trong kho của ứng dụng.'); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function upload(file: File | undefined, field: 'url' | 'posterUrl') {
    if (!file) return; if (file.size > 150 * 1024 * 1024) { setError(ERRORS.MEDIA_TOO_LARGE); return; }
    setUploading(true); setError('');
    try {
      const response = await fetch('/api/admin/media/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      const body = await response.json(); if (!response.ok) throw new Error(ERRORS[body.error] ?? 'Tải tệp thất bại. Thử lại.');
      setDraft(d => d ? { ...d, [field]: body.url } : d);
    } catch (e) { setError((e as Error).message); } finally { setUploading(false); }
  }
  const videos = data?.videos.filter(v => (status === 'all' || v.status === status) && `${v.title} ${v.exercise.name} ${v.trainer?.name ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())) ?? [];
  const open = (video?: Video) => { setError(''); setNotice(''); setDraft(video ? { id: video.id, exerciseId: video.exerciseId, trainerId: video.trainerId, title: video.title, url: video.url, posterUrl: video.posterUrl, status: video.status as Draft['status'], rightsConfirmed: video.rightsConfirmed } : empty()); };
  return <section className="ds-cms">
    <div className="ds-section-head"><div><span className="ds-eyebrow">{tr("Nội dung")}</span><h1>{tr("Kho video")}</h1><p className="ds-support">{tr("Một kho chung cho ứng dụng và AI coach. Chỉ nội dung đã xuất bản được dùng cho bài tập mới.")}</p></div><button className="ds-btn ds-btn-primary" onClick={() => open()} disabled={!data}><Plus size={20}/>{tr("Thêm video")}</button></div>
    <div className="ds-cms-stats">{(['published', 'draft', 'archived'] as const).map(s => <button key={s} className={status === s ? 'on' : ''} aria-pressed={status === s} onClick={() => setStatus(status === s ? 'all' : s)}><strong>{data?.videos.filter(v => v.status === s).length ?? '–'}</strong><span>{tr(STATUS[s])}</span></button>)}</div>
    <div className="ds-cms-toolbar"><label className="ds-search"><Search size={20}/><input type="search" aria-label={tr("Tìm video")} placeholder={tr("Tìm video hoặc bài tập")} value={query} onChange={e => setQuery(e.target.value)}/></label><label>{tr("Trạng thái")}<select value={status} onChange={e => setStatus(e.target.value)}><option value="all">{tr("Tất cả")}</option>{Object.entries(STATUS).map(([key,label]) => <option key={key} value={key}>{tr(label)}</option>)}</select></label></div>
    {notice && <p className="ds-cms-success" role="status"><Check size={18}/>{tr(notice)}</p>}
    {error && !draft && !remove && <div className="ds-empty" role="alert">{tr(error)}<button className="ds-link" onClick={() => void load()}>{tr("Thử lại")}</button></div>}
    {!data && !error ? <p role="status">{tr("Đang tải kho video…")}</p> : <div className="ds-cms-grid">{videos.map(video => <article key={video.id} className="ds-video-card">
      <button className="ds-video-preview" onClick={() => open(video)} aria-label={tr(`Sửa ${video.title}`)}>{video.posterUrl ? <img src={video.posterUrl} alt="" loading="lazy"/> : <Film size={32}/>}<span className={`ds-status ${video.status}`}>{tr(STATUS[video.status])}</span></button>
      <div className="ds-video-body"><h2>{video.title}</h2><p>{video.exercise.name}</p><small>{video.trainer?.name ?? tr('Kho chung')}</small><div className="ds-cms-actions"><button className="ds-btn ds-btn-secondary" onClick={() => open(video)}>{tr("Xem / chỉnh sửa")}</button><button className="ds-icon-action" aria-label={tr(`Xoá ${video.title}`)} onClick={() => { setRemove(video); setError(''); }}><Trash2 size={20}/></button></div></div>
    </article>)}</div>}
    {data && !videos.length && <div className="ds-empty"><Film size={28}/><h2>{tr("Chưa có video phù hợp")}</h2><p>{tr("Thêm video mới hoặc thử tìm kiếm khác.")}</p><button className="ds-link" onClick={() => { setQuery(''); setStatus('all'); }}>{tr("Bỏ bộ lọc")}</button></div>}
    <details className="ds-disclosure ds-cms-future"><summary><Users size={20}/><span>{tr("PT · thiết lập cho giai đoạn sau")}<small>{tr("Kho hiện tại dùng chung, không yêu cầu người tập chọn PT.")}</small></span><ChevronDown size={18}/></summary><TrainerManager trainers={data?.trainers ?? []} refresh={load}/></details>
    {draft && <Modal title={tr(draft.id ? 'Chỉnh sửa video' : 'Thêm video')} close={() => { if (!busy && !uploading) { setDraft(null); setError(''); } }}>
      <form className="ds-cms-form" onSubmit={save}>
        <p className="ds-support">{tr("1. Chọn bài tập · 2. Thêm video · 3. Lưu nháp hoặc xuất bản")}</p>
        <label>{tr("Tên video")}<input required maxLength={160} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}/></label>
        <label>{tr("Bài tập")}<select required value={draft.exerciseId} onChange={e => setDraft({ ...draft, exerciseId: e.target.value })}><option value="">{tr("Chọn bài tập")}</option>{data?.exercises.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <button type="button" className="ds-link" onClick={() => setExerciseEdit('new')}><Plus size={16}/>{tr("Bài tập chưa có trong kho?")}</button>
        {draft.exerciseId && (() => { const ex = data?.exercises.find(x => x.id === draft.exerciseId); return ex ? <p className="ds-support">{tr(placesOf(ex).map(p => tr(PLACE_LABELS[p])).join(' + ') || 'Chưa chọn nơi tập')} · {tr(musclesOf(ex).map(m => tr(CMS_MUSCLE_LABELS[m])).join(', ') || 'chưa có nhóm cơ')}<button type="button" className="ds-link" onClick={() => setExerciseEdit(ex)}>{tr("Sửa thông tin bài tập")}</button></p> : null; })()}
        <div className="ds-upload-row"><label className="ds-file"><Upload size={20}/>{tr(uploading ? 'Đang tải lên…' : 'Tải video từ máy')}<input type="file" accept="video/mp4,video/webm" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0], 'url')}/></label><small>{tr("MP4 / WebM · tối đa 150 MB")}</small></div>
        <label>{tr("Hoặc đường dẫn video")}<input required value={draft.url} placeholder={tr("https://… hoặc /media/video/…")} onChange={e => setDraft({ ...draft, url: e.target.value })}/></label>
        {draft.url && <video className="ds-cms-player" key={draft.url} src={draft.url} controls preload="metadata" playsInline poster={draft.posterUrl ?? undefined}/>}
        <details className="ds-disclosure"><summary>{tr("Ảnh bìa và thông tin thêm")}<ChevronDown size={18}/></summary><div className="ds-cms-form">
          <label>{tr("Ảnh bìa")}<input value={draft.posterUrl ?? ''} placeholder={tr("Đường dẫn ảnh (không bắt buộc)")} onChange={e => setDraft({ ...draft, posterUrl: e.target.value || null })}/></label>
          <label className="ds-file"><Upload size={18}/>{tr("Tải ảnh bìa")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0], 'posterUrl')}/></label>
          <label>{tr("PT (dành cho giai đoạn sau)")}<select value={draft.trainerId ?? ''} onChange={e => setDraft({ ...draft, trainerId: e.target.value || null })}><option value="">{tr("Kho chung · chưa gắn PT")}</option>{data?.trainers.filter(t => t.active || t.id === draft.trainerId).map(t => <option key={t.id} value={t.id}>{t.name}{tr(!t.active && ' (đã ẩn)')}</option>)}</select></label>
        </div></details>
        <label>{tr("Trạng thái")}<select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as Draft['status'] })}>{Object.entries(STATUS).map(([key,label]) => <option key={key} value={key}>{tr(label)}</option>)}</select></label>
        <label className="ds-check"><input type="checkbox" checked={draft.rightsConfirmed} onChange={e => setDraft({ ...draft, rightsConfirmed: e.target.checked })}/>{tr("Tôi đã kiểm tra nội dung và có quyền sử dụng video này.")}</label>
        <p className="ds-support">{tr("Nếu một bài có nhiều video xuất bản, bản vừa cập nhật sẽ được dùng. Bản nháp không thay video đang sử dụng.")}</p>
        {error && <p role="alert" className="ds-error">{tr(error)}</p>}
        <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy || uploading}>{tr(busy ? 'Đang lưu…' : draft.status === 'published' ? 'Lưu và xuất bản' : 'Lưu video')}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading} onClick={() => { setDraft(null); setError(''); }}>{tr("Huỷ")}</button></div>
      </form>
    </Modal>}
    {exerciseEdit && <ExerciseEditor exercise={exerciseEdit === 'new' ? null : exerciseEdit} cancel={() => setExerciseEdit(null)} saved={async id => { await load(); setDraft(d => d ? { ...d, exerciseId: id } : d); setExerciseEdit(null); }}/>}
    {remove && <Modal title={tr("Xoá vĩnh viễn video?")} close={() => { if (!busy) { setRemove(null); setError(''); } }}><div className="ds-cms-form"><p><strong>{remove.title}</strong></p><p>{tr("Video và tệp đã tải lên sẽ bị xoá khỏi kho, không khôi phục được. Lịch sử tập của người dùng vẫn được giữ. Muốn tạm ẩn thì chọn trạng thái “Đã ẩn” trong phần chỉnh sửa.")}</p>{error && <p className="ds-error" role="alert">{tr(error)}</p>}<div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy} onClick={async () => { setBusy(true); try { await request('catalog/delete', { id: remove.id, confirm: true }); setRemove(null); setNotice('Đã xoá video.'); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}>{tr("Xoá vĩnh viễn")}</button><button className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setRemove(null)}>{tr("Huỷ")}</button></div></div></Modal>}
  </section>;
}
function TrainerManager({ trainers, refresh }: { trainers: Trainer[]; refresh: () => Promise<void> }) {
  const { tr, locale } = useCmsLanguage();
  const [name, setName] = useState(''), [bio, setBio] = useState(''), [editing, setEditing] = useState<string | undefined>(), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function save(data: unknown) { setBusy(true); setError(''); try { await request('trainers/save', data); setName(''); setBio(''); setEditing(undefined); await refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  return <div className="ds-cms-form"><form className="ds-cms-form" onSubmit={e => { e.preventDefault(); void save({ id: editing, name, bio, active: true }); }}><label>{tr("Tên PT")}<input required maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label><label>{tr("Giới thiệu ngắn")}<textarea maxLength={600} value={bio} onChange={e => setBio(e.target.value)}/></label><button className="ds-btn ds-btn-secondary" disabled={busy}>{tr(editing ? 'Lưu PT' : 'Thêm PT')}</button>{editing && <button type="button" className="ds-link" onClick={() => { setEditing(undefined); setName(''); setBio(''); }}>{tr("Huỷ sửa")}</button>}</form>{error && <p className="ds-error" role="alert">{tr(error)}</p>}
    <div className="ds-list">{trainers.map(t => <div className="ds-trainer-row" key={t.id}><span><strong>{t.name}</strong><small>{tr(t.active ? 'Đang hoạt động' : 'Đã ẩn')}</small></span><button disabled={busy} className="ds-link" onClick={() => { setEditing(t.id); setName(t.name); setBio(t.bio); }}>{tr("Sửa")}</button><button disabled={busy} className="ds-link" onClick={() => void save({ id: t.id, name: t.name, bio: t.bio, active: !t.active })}>{tr(t.active ? 'Ẩn PT' : 'Khôi phục')}</button></div>)}</div></div>;
}
function ExerciseEditor({ exercise, cancel, saved }: { exercise: Exercise | null; cancel: () => void; saved: (id: string) => Promise<void> }) {
  const { tr, locale } = useCmsLanguage();
  const [f, setF] = useState(() => ({ name: exercise?.name ?? '', places: exercise ? placesOf(exercise) : ['home'] as Place[],
    muscles: musclesOf(exercise ?? undefined), equipment: exercise?.equipment?.length ? exercise.equipment : ['body weight'],
    perSide: !!exercise?.guidance?.perSide, jumping: !!exercise?.tags?.includes('jumping'), cardio: !!exercise?.tags?.includes('cardio'), premium: !!exercise?.tags?.includes('premium') }));
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const toggle = <T,>(list: T[], v: T) => list.includes(v) ? list.filter(x => x !== v) : [...list, v];
  const homeOk = !f.places.includes('home') || f.equipment.every(e => HOME_EQUIPMENT.includes(e));
  const ready = f.places.length > 0 && f.muscles.length > 0 && f.equipment.length > 0 && homeOk;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!ready) return; setBusy(true); setError('');
    try { const result = await request<{ id: string }>('catalog/exercise', { ...(exercise ? { id: exercise.id } : {}), name: f.name, places: f.places, primaryMuscles: f.muscles, equipment: f.equipment, perSide: f.perSide, tags: [...(f.jumping ? ['jumping'] : []), ...(f.cardio ? ['cardio'] : []), ...(f.premium ? ['premium'] : [])] }); await saved(result.id); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <Modal title={tr(exercise ? 'Sửa thông tin bài tập' : 'Thêm bài tập vào kho')} close={() => { if (!busy) cancel(); }}>
    <form className="ds-cms-form" onSubmit={submit}>
      <p className="ds-support">{tr("AI đọc tên bài, nơi tập và nhóm cơ để xếp bài vào plan và bài tập tự do. Mọi video của bài dùng chung thông tin này.")}</p>
      <label>{tr("Tên bài tập (English)")}<input required maxLength={160} value={f.name} onChange={e => setF({ ...f, name: e.target.value })}/></label>
      <fieldset className="ds-metadata-tags"><legend>{tr("Nơi tập (chọn một hoặc cả hai)")}</legend>{PLACES.map(p => <label key={p} className="ds-check"><input type="checkbox" checked={f.places.includes(p)} onChange={() => setF({ ...f, places: toggle(f.places, p) })}/>{tr(PLACE_LABELS[p])}</label>)}
        {!f.places.length && <small className="ds-error">{tr("Chọn ít nhất một nơi tập.")}</small>}</fieldset>
      <fieldset className="ds-metadata-tags"><legend>{tr("Nhóm cơ tác động")}</legend>
        <label>{tr("Nhóm cơ chính")}<select required value={f.muscles[0] ?? ''} onChange={e => { const main = e.target.value as CmsMuscle; setF({ ...f, muscles: [main, ...f.muscles.slice(1).filter(m => m !== main)] }); }}><option value="">{tr("Chọn nhóm cơ chính")}</option>{CMS_MUSCLES.map(m => <option key={m} value={m}>{tr(CMS_MUSCLE_LABELS[m])}</option>)}</select></label>
        {f.muscles[0] && <><span className="ds-support">{tr("Nhóm cơ phụ (tối đa 5)")}</span>{CMS_MUSCLES.filter(m => m !== f.muscles[0]).map(m => { const on = f.muscles.includes(m); return <label key={m} className="ds-check"><input type="checkbox" checked={on} disabled={!on && f.muscles.length >= 6} onChange={() => setF({ ...f, muscles: toggle(f.muscles, m) })}/>{tr(CMS_MUSCLE_LABELS[m])}</label>; })}</>}
      </fieldset>
      <fieldset className="ds-metadata-tags"><legend>{tr("Thiết bị")}</legend>{EQUIPMENT.map(([v, label]) => <label key={v} className="ds-check"><input type="checkbox" checked={f.equipment.includes(v)} onChange={() => setF({ ...f, equipment: toggle(f.equipment, v) })}/>{tr(label)}</label>)}
        {!f.equipment.length && <small className="ds-error">{tr("Chọn ít nhất một thiết bị.")}</small>}
        {!homeOk && <small className="ds-error">{tr(ERRORS.HOME_EQUIPMENT_ONLY)}</small>}</fieldset>
      <label className="ds-check"><input type="checkbox" checked={f.perSide} onChange={e => setF({ ...f, perSide: e.target.checked })}/>{tr("Tập từng bên (trái rồi phải)")}</label>
      <label className="ds-check"><input type="checkbox" checked={f.jumping} onChange={e => setF({ ...f, jumping: e.target.checked })}/>{tr("Có nhảy / tác động mạnh (không chọn cho người đau gối, trên 65 tuổi hoặc có vấn đề sức khoẻ)")}</label>
      <label className="ds-check"><input type="checkbox" checked={f.cardio} onChange={e => setF({ ...f, cardio: e.target.checked })}/>{tr("Là bài Cardio (vào nhóm Cardio)")}</label>
      <label className="ds-check"><input type="checkbox" checked={f.premium} onChange={e => setF({ ...f, premium: e.target.checked })}/>{tr("Bài Premium: chỉ gói có “Kho bài tập đầy đủ” mới tập được (khi tính năng này đang giới hạn theo gói)")}</label>
      {error && <p role="alert" className="ds-error">{tr(error)}</p>}
      <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy || !ready}>{tr(busy ? 'Đang lưu…' : exercise ? 'Lưu bài tập' : 'Tạo bài tập')}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={cancel}>{tr("Huỷ")}</button></div>
    </form>
  </Modal>;
}
