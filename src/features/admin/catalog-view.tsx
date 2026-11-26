'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { Archive, Check, ChevronDown, Film, Plus, Search, Upload, Users } from 'lucide-react';
import { Modal } from '@/shared/ui';

type Trainer = { id: string; name: string; bio: string; active: boolean };
type Exercise = { id: string; name: string };
type Video = { id: string; exerciseId: string; trainerId: string | null; title: string; url: string; posterUrl: string | null; status: string; rightsConfirmed: boolean; trainer: Trainer | null; exercise: Exercise };
type Contents = { videos: Video[]; trainers: Trainer[]; exercises: Exercise[] };
type Draft = { id?: string; exerciseId: string; trainerId: string | null; title: string; url: string; posterUrl: string | null; status: 'draft' | 'published' | 'archived'; rightsConfirmed: boolean };
const empty = (): Draft => ({ exerciseId: '', trainerId: null, title: '', url: '', posterUrl: null, status: 'draft', rightsConfirmed: false });
const STATUS: Record<string, string> = { draft: 'Bản nháp', published: 'Đang sử dụng', archived: 'Đã ẩn' };
const ERRORS: Record<string, string> = { RIGHTS_REQUIRED: 'Hãy xác nhận quyền sử dụng trước khi xuất bản.', TRAINER_UNAVAILABLE: 'PT này đã ngừng hoạt động. Hãy chọn kho chung hoặc PT khác.', MEDIA_TOO_LARGE: 'Tệp tối đa 150 MB.', UNSUPPORTED_MEDIA: 'Hãy dùng MP4/WebM cho video hoặc JPG/PNG/WebP cho ảnh.', ADMIN_LOGIN_REQUIRED: 'Phiên quản trị đã hết. Hãy đăng nhập lại.', UNKNOWN_EXERCISE: 'Hãy chọn bài tập cho video.', HOME_BODYWEIGHT_ONLY: 'Bài tại nhà hiện dùng trọng lượng cơ thể. Hãy chọn Gym nếu cần thiết bị.' };
async function request<T>(route: string, data?: unknown): Promise<T> {
  const response = await fetch(`/api/admin/${route}`, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data), cache: 'no-store' });
  const body = await response.json();
  if (!response.ok) throw new Error(ERRORS[body.error] ?? 'Không lưu được. Kiểm tra nội dung và thử lại.');
  return body;
}
export function CatalogView() {
  const [data, setData] = useState<Contents | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [query, setQuery] = useState(''), [status, setStatus] = useState('all'), [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [remove, setRemove] = useState<Video | null>(null), [newExercise, setNewExercise] = useState(false);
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
    <div className="ds-section-head"><div><span className="ds-eyebrow">Nội dung</span><h1>Kho video</h1><p className="ds-support">Một kho chung cho ứng dụng và AI coach. Chỉ nội dung đã xuất bản được dùng cho bài tập mới.</p></div><button className="ds-btn ds-btn-primary" onClick={() => open()} disabled={!data}><Plus size={20}/>Thêm video</button></div>
    <div className="ds-cms-stats">{(['published', 'draft', 'archived'] as const).map(s => <button key={s} className={status === s ? 'on' : ''} aria-pressed={status === s} onClick={() => setStatus(status === s ? 'all' : s)}><strong>{data?.videos.filter(v => v.status === s).length ?? '–'}</strong><span>{STATUS[s]}</span></button>)}</div>
    <div className="ds-cms-toolbar"><label className="ds-search"><Search size={20}/><input type="search" aria-label="Tìm video" placeholder="Tìm video hoặc bài tập" value={query} onChange={e => setQuery(e.target.value)}/></label><label>Trạng thái<select value={status} onChange={e => setStatus(e.target.value)}><option value="all">Tất cả</option>{Object.entries(STATUS).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
    {notice && <p className="ds-cms-success" role="status"><Check size={18}/>{notice}</p>}
    {error && !draft && !remove && <div className="ds-empty" role="alert">{error}<button className="ds-link" onClick={() => void load()}>Thử lại</button></div>}
    {!data && !error ? <p role="status">Đang tải kho video…</p> : <div className="ds-cms-grid">{videos.map(video => <article key={video.id} className="ds-video-card">
      <button className="ds-video-preview" onClick={() => open(video)} aria-label={`Sửa ${video.title}`}>{video.posterUrl ? <img src={video.posterUrl} alt="" loading="lazy"/> : <Film size={32}/>}<span className={`ds-status ${video.status}`}>{STATUS[video.status]}</span></button>
      <div className="ds-video-body"><h2>{video.title}</h2><p>{video.exercise.name}</p><small>{video.trainer?.name ?? 'Kho chung'}</small><div className="ds-cms-actions"><button className="ds-btn ds-btn-secondary" onClick={() => open(video)}>Xem / chỉnh sửa</button>{video.status !== 'archived' && <button className="ds-icon-action" aria-label={`Ẩn ${video.title}`} onClick={() => { setRemove(video); setError(''); }}><Archive size={20}/></button>}</div></div>
    </article>)}</div>}
    {data && !videos.length && <div className="ds-empty"><Film size={28}/><h2>Chưa có video phù hợp</h2><p>Thêm video mới hoặc thử tìm kiếm khác.</p><button className="ds-link" onClick={() => { setQuery(''); setStatus('all'); }}>Bỏ bộ lọc</button></div>}
    <details className="ds-disclosure ds-cms-future"><summary><Users size={20}/><span>PT · thiết lập cho giai đoạn sau<small>Kho hiện tại dùng chung, không yêu cầu người tập chọn PT.</small></span><ChevronDown size={18}/></summary><TrainerManager trainers={data?.trainers ?? []} refresh={load}/></details>
    {draft && <Modal title={draft.id ? 'Chỉnh sửa video' : 'Thêm video'} close={() => { if (!busy && !uploading) { setDraft(null); setError(''); } }}>
      <form className="ds-cms-form" onSubmit={save}>
        <p className="ds-support">1. Chọn bài tập · 2. Thêm video · 3. Lưu nháp hoặc xuất bản</p>
        <label>Tên video<input required maxLength={160} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}/></label>
        <label>Bài tập<select required value={draft.exerciseId} onChange={e => setDraft({ ...draft, exerciseId: e.target.value })}><option value="">Chọn bài tập</option>{data?.exercises.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <button type="button" className="ds-link" onClick={() => setNewExercise(true)}><Plus size={16}/>Bài tập chưa có trong kho?</button>
        <div className="ds-upload-row"><label className="ds-file"><Upload size={20}/>{uploading ? 'Đang tải lên…' : 'Tải video từ máy'}<input type="file" accept="video/mp4,video/webm" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0], 'url')}/></label><small>MP4 / WebM · tối đa 150 MB</small></div>
        <label>Hoặc đường dẫn video<input required value={draft.url} placeholder="https://… hoặc /media/video/…" onChange={e => setDraft({ ...draft, url: e.target.value })}/></label>
        {draft.url && <video className="ds-cms-player" key={draft.url} src={draft.url} controls preload="metadata" playsInline poster={draft.posterUrl ?? undefined}/>}
        <details className="ds-disclosure"><summary>Ảnh bìa và thông tin thêm<ChevronDown size={18}/></summary><div className="ds-cms-form">
          <label>Ảnh bìa<input value={draft.posterUrl ?? ''} placeholder="Đường dẫn ảnh (không bắt buộc)" onChange={e => setDraft({ ...draft, posterUrl: e.target.value || null })}/></label>
          <label className="ds-file"><Upload size={18}/>Tải ảnh bìa<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0], 'posterUrl')}/></label>
          <label>PT (dành cho giai đoạn sau)<select value={draft.trainerId ?? ''} onChange={e => setDraft({ ...draft, trainerId: e.target.value || null })}><option value="">Kho chung · chưa gắn PT</option>{data?.trainers.filter(t => t.active || t.id === draft.trainerId).map(t => <option key={t.id} value={t.id}>{t.name}{!t.active && ' (đã ẩn)'}</option>)}</select></label>
        </div></details>
        <label>Trạng thái<select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as Draft['status'] })}>{Object.entries(STATUS).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="ds-check"><input type="checkbox" checked={draft.rightsConfirmed} onChange={e => setDraft({ ...draft, rightsConfirmed: e.target.checked })}/>Tôi đã kiểm tra nội dung và có quyền sử dụng video này.</label>
        <p className="ds-support">Nếu một bài có nhiều video xuất bản, bản vừa cập nhật sẽ được dùng. Bản nháp không thay video đang sử dụng.</p>
        {error && <p role="alert" className="ds-error">{error}</p>}
        <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy || uploading}>{busy ? 'Đang lưu…' : draft.status === 'published' ? 'Lưu và xuất bản' : 'Lưu video'}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading} onClick={() => { setDraft(null); setError(''); }}>Huỷ</button></div>
      </form>
    </Modal>}
    {newExercise && <ExerciseEditor cancel={() => setNewExercise(false)} saved={async id => { await load(); setDraft(d => d ? { ...d, exerciseId: id } : d); setNewExercise(false); }}/>}
    {remove && <Modal title="Ẩn video khỏi kho?" close={() => { setRemove(null); setError(''); }}><div className="ds-cms-form"><p><strong>{remove.title}</strong></p><p>Video sẽ không được chọn cho buổi tập mới. Lịch sử tập và tệp gốc được giữ lại. Bạn có thể xuất bản lại sau.</p>{error && <p className="ds-error" role="alert">{error}</p>}<div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy} onClick={async () => { setBusy(true); try { await request('catalog/archive', { id: remove.id }); setRemove(null); setNotice('Đã ẩn video.'); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}>Ẩn video</button><button className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setRemove(null)}>Giữ lại</button></div></div></Modal>}
  </section>;
}
function TrainerManager({ trainers, refresh }: { trainers: Trainer[]; refresh: () => Promise<void> }) {
  const [name, setName] = useState(''), [bio, setBio] = useState(''), [editing, setEditing] = useState<string | undefined>(), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function save(data: unknown) { setBusy(true); setError(''); try { await request('trainers/save', data); setName(''); setBio(''); setEditing(undefined); await refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  return <div className="ds-cms-form"><form className="ds-cms-form" onSubmit={e => { e.preventDefault(); void save({ id: editing, name, bio, active: true }); }}><label>Tên PT<input required maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label><label>Giới thiệu ngắn<textarea maxLength={600} value={bio} onChange={e => setBio(e.target.value)}/></label><button className="ds-btn ds-btn-secondary" disabled={busy}>{editing ? 'Lưu PT' : 'Thêm PT'}</button>{editing && <button type="button" className="ds-link" onClick={() => { setEditing(undefined); setName(''); setBio(''); }}>Huỷ sửa</button>}</form>{error && <p className="ds-error" role="alert">{error}</p>}
    <div className="ds-list">{trainers.map(t => <div className="ds-trainer-row" key={t.id}><span><strong>{t.name}</strong><small>{t.active ? 'Đang hoạt động' : 'Đã ẩn'}</small></span><button disabled={busy} className="ds-link" onClick={() => { setEditing(t.id); setName(t.name); setBio(t.bio); }}>Sửa</button><button disabled={busy} className="ds-link" onClick={() => void save({ id: t.id, name: t.name, bio: t.bio, active: !t.active })}>{t.active ? 'Ẩn PT' : 'Khôi phục'}</button></div>)}</div></div>;
}
function ExerciseEditor({ cancel, saved }: { cancel: () => void; saved: (id: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const values = new FormData(e.currentTarget); setBusy(true); setError('');
    try { const result = await request<{ id: string }>('catalog/exercise', { name: values.get('name'), instructions: values.get('instructions'), primaryMuscles: [values.get('muscle')], equipment: [values.get('equipment')], difficulty: values.get('difficulty'), tracking: values.get('tracking'), location: values.get('location'), tags: values.getAll('tags') }); await saved(result.id); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <Modal title="Thêm bài tập vào kho" close={cancel}>
    <form className="ds-cms-form" onSubmit={submit}>
      <p className="ds-support">AI cần thông tin này để chọn bài phù hợp. Bài mới chỉ xuất hiện sau khi có video được xuất bản.</p>
      <label>Tên bài tập (English)<input name="name" required maxLength={160}/></label>
      <label>Hướng dẫn thực hiện (English)<textarea name="instructions" required maxLength={3000}/></label>
      <div className="ds-filter-fields">
        <label>Nơi tập<select name="location"><option value="home">Home</option><option value="gym">Gym</option></select></label>
        <label>Cấp độ<select name="difficulty"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
        <label>Nhóm cơ chính<select name="muscle">{['chest','upper-back','lower-back','trapezius','front-deltoids','back-deltoids','biceps','triceps','quadriceps','hamstring','gluteal','calves','abs','obliques'].map(m => <option key={m}>{m}</option>)}</select></label>
        <label>Thiết bị<select name="equipment">{['body weight','machine','cable','barbell','dumbbell','bench','band'].map(m => <option key={m}>{m}</option>)}</select></label>
        <label>Cách đếm<select name="tracking"><option value="timed">Thời gian</option><option value="reps">Số lần</option></select></label>
      </div>
      <fieldset className="ds-metadata-tags"><legend>Đặc tính động tác (nếu có)</legend>{[['cardio','Cardio'],['jumping','Có nhảy'],['knee-loaded','Tải lên gối'],['back-loaded','Tải lên lưng'],['overhead','Đưa tay qua đầu'],['wrist-loaded','Tải lên cổ tay'],['warmup','Khởi động'],['cooldown','Thả lỏng']].map(([value,label]) => <label key={value} className="ds-check"><input type="checkbox" name="tags" value={value}/>{label}</label>)}</fieldset>
      {error && <p role="alert" className="ds-error">{error}</p>}
      <button className="ds-btn ds-btn-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Tạo bài tập'}</button>
    </form>
  </Modal>;
}
