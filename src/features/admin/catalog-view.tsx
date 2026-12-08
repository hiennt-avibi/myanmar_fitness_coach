'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useEffect, useState, type FormEvent } from 'react';
import { Check, ChevronDown, Film, Plus, Search, Trash2, Upload, Users } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { CMS_MUSCLES, CMS_MUSCLE_LABELS, type CmsMuscle } from '@/shared/catalog-muscles';
import { HOME_EQUIPMENT } from '@/shared/exercise-place';
import { MUSCLE_GROUP } from '@/shared/plan';
import { FOCUS_GROUPS } from '@/shared/suggest';
import { groupOf, groupsOf, placesOf } from './catalog-filters';
import { VideoTrim } from './video-trim';
import { groupTitle, loadGroups, type CatalogGroup } from './catalog-group-ui';

type Place = 'home' | 'gym';
const PLACES: Place[] = ['home', 'gym'];
const PLACE_LABELS: Record<Place, string> = { home: 'Nhà', gym: 'Phòng tập' };
const EQUIPMENT: [string, string][] = [['body weight', 'Trọng lượng cơ thể'], ['band', 'Dây kháng lực'], ['dumbbell', 'Tạ đơn'], ['barbell', 'Tạ đòn'], ['bench', 'Ghế tập'], ['machine', 'Máy tập'], ['cable', 'Cáp kéo']];

type Trainer = { id: string; name: string; bio: string; active: boolean };
type Exercise = { id: string; name: string; primaryMuscles?: string[]; equipment?: string[]; difficulty?: string; tracking?: string; tags?: string[]; guidance?: { perSide?: boolean } | null };
type Video = { id: string; exerciseId: string; trainerId: string | null; title: string; url: string; posterUrl: string | null; trimStart?: number | null; trimEnd?: number | null; status: string; rightsConfirmed: boolean; trainer: Trainer | null; exercise: Exercise };
const VIDEO_GROUPS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'prep', 'none'] as const;
type VideoGroup = typeof VIDEO_GROUPS[number];
const GROUP_LABELS: Record<VideoGroup, string> = { chest: 'Ngực', back: 'Lưng', shoulders: 'Vai', arms: 'Tay', legs: 'Chân · mông', core: 'Bụng · core', prep: 'Khởi động / giãn cơ', none: 'Chưa chọn nhóm cơ' };
type Contents = { videos: Video[]; trainers: Trainer[]; exercises: Exercise[] };
type Draft = { id?: string; exerciseId: string; trainerId: string | null; title: string; url: string; posterUrl: string | null; trimStart: number | null; trimEnd: number | null; status: 'draft' | 'published' | 'archived'; rightsConfirmed: boolean };
const empty = (): Draft => ({ exerciseId: '', trainerId: null, title: '', url: '', posterUrl: null, trimStart: null, trimEnd: null, status: 'draft', rightsConfirmed: false });
const musclesOf = (e?: Exercise) => (e?.primaryMuscles ?? []).filter((m): m is CmsMuscle => (CMS_MUSCLES as readonly string[]).includes(m));
const STATUS: Record<string, string> = { draft: 'Bản nháp', published: 'Đang sử dụng', archived: 'Đã ẩn' };
const ERRORS: Record<string, string> = { RIGHTS_REQUIRED: 'Hãy xác nhận quyền sử dụng trước khi xuất bản.', TRAINER_UNAVAILABLE: 'PT này đã ngừng hoạt động. Hãy chọn kho chung hoặc PT khác.', MEDIA_TOO_LARGE: 'Tệp tối đa 150 MB.', UNSUPPORTED_MEDIA: 'Hãy dùng MP4/WebM cho video hoặc JPG/PNG/WebP cho ảnh.', ADMIN_LOGIN_REQUIRED: 'Phiên quản trị đã hết. Hãy đăng nhập lại.', UNKNOWN_EXERCISE: 'Hãy chọn bài tập cho video.', HOME_EQUIPMENT_ONLY: 'Bài tập ở nhà chỉ dùng trọng lượng cơ thể, dây kháng lực hoặc tạ đơn. Bỏ tick Nhà nếu cần thiết bị khác.', GROUP_UNKNOWN: 'Nhóm này không còn.' };
async function request<T>(route: string, data?: unknown): Promise<T> {
  const response = await fetch(`/api/admin/${route}`, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data), cache: 'no-store' });
  const body = await response.json() as { error?: string; workout?: string };
  if (!response.ok) {
    if (body.error === 'VIDEO_IN_WORKOUT') {
      const err = new Error('Video đang thuộc bài {0}') as Error & { workout?: string };
      err.workout = typeof body.workout === 'string' ? body.workout : '';
      throw err;
    }
    throw new Error(ERRORS[body.error ?? ''] ?? 'Không lưu được. Kiểm tra nội dung và thử lại.');
  }
  return body as T;
}
/** Default cover (owner request 2026-12-03): a frame about 2.5 s into the video (half-way for very short clips),
 *  drawn in the browser, saved as WebP (max 720 px wide) through the normal CMS upload. Null when the frame cannot be
 *  read (for example a video on another site that does not allow it); the video then simply keeps no cover. */
async function grabPoster(src: string): Promise<string | null> {
  try {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = src;
    await new Promise<void>((ok, fail) => { v.onloadedmetadata = () => ok(); v.onerror = () => fail(new Error('load')); setTimeout(() => fail(new Error('timeout')), 20000); });
    const t = Number.isFinite(v.duration) && v.duration > 0 ? (v.duration >= 4 ? 2.5 : v.duration / 2) : 2.5;
    await new Promise<void>((ok, fail) => { v.onseeked = () => ok(); v.onerror = () => fail(new Error('seek')); setTimeout(() => fail(new Error('timeout')), 20000); v.currentTime = t; });
    const w = Math.min(720, v.videoWidth || 720), h = Math.round(w * (v.videoHeight || 405) / (v.videoWidth || 720));
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(v, 0, 0, w, h);
    const blob = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/webp', 0.8)); v.removeAttribute('src'); v.load();
    if (!blob) return null;
    const r = await fetch('/api/admin/media/upload', { method: 'POST', headers: { 'Content-Type': 'image/webp' }, body: blob });
    return r.ok ? ((await r.json()) as { url: string }).url : null;
  } catch { return null; }
}

export function CatalogView() {
  const { tr, locale } = useCmsLanguage();
  const [data, setData] = useState<Contents | null>(null), [error, setError] = useState(''), [errorWorkout, setErrorWorkout] = useState(''), [notice, setNotice] = useState('');
  const [query, setQuery] = useState(''), [status, setStatus] = useState('all'), [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [remove, setRemove] = useState<Video | null>(null), [exerciseEdit, setExerciseEdit] = useState<Exercise | 'new' | null>(null);
  const fail = (e: unknown) => { const err = e as Error & { workout?: string }; setErrorWorkout(err.workout ?? ''); setError(err.message); };
  const alertText = (text: string) => text === 'Video đang thuộc bài {0}' ? tr(text).replaceAll('{0}', errorWorkout) : tr(text);
  async function load() {
    try {
      setData(await request<Contents>('catalog'));
      setGroups(await loadGroups());
      const owned: Record<string, string[]> = {};
      for (const place of ['home', 'gym'] as const) {
        const body = await request<{ sections: { workouts: { titleEn: string; items: { catalogVideoId: string | null }[] }[] }[] }>(`sections?place=${place}`).catch(() => null);
        for (const section of body?.sections ?? []) for (const workout of section.workouts) for (const item of workout.items) {
          if (!item.catalogVideoId || (owned[item.catalogVideoId] ?? []).includes(workout.titleEn)) continue;
          owned[item.catalogVideoId] = [...(owned[item.catalogVideoId] ?? []), workout.titleEn];
        }
      }
      setWorkoutOf(owned);
      setError(''); setErrorWorkout('');
    } catch (e) { fail(e); }
  }
  useEffect(() => { void load(); }, []);
  async function save(e: FormEvent) {
    e.preventDefault(); if (!draft) return; setBusy(true); setError('');
    try { const posterUrl = draft.posterUrl || (draft.url ? await grabPoster(draft.url) : null); await request('catalog/save', { ...draft, posterUrl }); setDraft(null); setNotice('Đã lưu video. Nội dung xuất bản sẽ có trong kho của ứng dụng.'); await load(); }
    catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function upload(file: File | undefined, field: 'url' | 'posterUrl') {
    if (!file) return; if (file.size > 150 * 1024 * 1024) { setError(ERRORS.MEDIA_TOO_LARGE); return; }
    setUploading(true); setError('');
    try {
      const response = await fetch('/api/admin/media/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      const body = await response.json(); if (!response.ok) throw new Error(ERRORS[body.error] ?? 'Tải tệp thất bại. Thử lại.');
      setDraft(d => d ? { ...d, [field]: body.url } : d);
      if (field === 'url') { const cover = await grabPoster(body.url); if (cover) setDraft(d => d && !d.posterUrl ? { ...d, posterUrl: cover } : d); }
    } catch (e) { setError((e as Error).message); } finally { setUploading(false); }
  }
  const [groups, setGroups] = useState<CatalogGroup[]>([]);
  const [workoutOf, setWorkoutOf] = useState<Record<string, string[]>>({});
  const [placeFilter, setPlaceFilter] = useState<Place | 'all'>('all');
  // Inside Home / Gym the library is split by the main muscle group too (owner request 2026-12-04), the same group the
  // cards and the AI coach use; warm-up / cool-down moves have their own section; an empty group shows 0 so gaps are visible.
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [covering, setCovering] = useState<{ done: number; total: number } | null>(null);
  const noCover = data?.videos.filter(v => !v.posterUrl && v.url) ?? [];
  async function coverAll() {
    const list = noCover; let made = 0; setCovering({ done: 0, total: list.length }); setError(''); setNotice('');
    for (const [i, v] of list.entries()) {
      const posterUrl = await grabPoster(v.url);
      if (posterUrl) { try { await request('catalog/save', { id: v.id, exerciseId: v.exerciseId, trainerId: v.trainerId, title: v.title, url: v.url, posterUrl, trimStart: v.trimStart ?? null, trimEnd: v.trimEnd ?? null, status: v.status, rightsConfirmed: v.rightsConfirmed }); made++; } catch { /* keep going */ } }
      setCovering({ done: i + 1, total: list.length });
    }
    setCovering(null); setNotice(`Đã tạo ảnh bìa cho ${made}/${list.length} video.`); await load();
  }
  // Video library split by place (owner request 2026-12-03): Home / Gym from the exercise's place tags (both = in both).
  const exById = new Map((data?.exercises ?? []).map(e => [e.id, e]));
  const videoPlaces = (v: Video) => { const e = exById.get(v.exerciseId); return e ? placesOf(e) : []; };
  const placeCount = (p: Place | 'all') => (data?.videos ?? []).filter(v => p === 'all' || videoPlaces(v).includes(p)).length;
  const publishedGroups = groups.filter(group => group.status === 'published');
  // One combined chip: the first custom group is the home side (Yoga), the next is the gym side (Pilates).
  const homeGroup = publishedGroups[0], gymGroup = publishedGroups[1];
  const hasGroup = (v: Video, slug?: string) => !!slug && (exById.get(v.exerciseId)?.tags ?? []).includes(`group:${slug}`);
  const inCombined = (v: Video) => {
    const places = videoPlaces(v);
    const homeHit = !!homeGroup && places.includes('home') && hasGroup(v, homeGroup.slug);
    const gymHit = !!gymGroup && places.includes('gym') && hasGroup(v, gymGroup.slug);
    if (placeFilter === 'home') return homeHit;
    if (placeFilter === 'gym') return gymHit;
    return homeHit || gymHit;
  };
  const customNames = [homeGroup, gymGroup].flatMap(group => group ? [groupTitle(group, locale)] : []);
  const customLabel = placeFilter === 'home' ? (customNames[0] ?? '') : placeFilter === 'gym' ? (gymGroup ? groupTitle(gymGroup, locale) : '') : customNames.join('/');
  const showCustom = placeFilter === 'gym' ? !!gymGroup : !!homeGroup;
  const videoGroup = (v: Video): string => { const e = exById.get(v.exerciseId); if (!e) return 'none'; if ((e.tags ?? []).some(t => t === 'warmup' || t === 'cooldown')) return 'prep'; return groupOf({ primaryMuscles: e.primaryMuscles }) ?? 'none'; };
  // a move appears in every group it works (owner request 2026-12-04): main group first, then CMS secondary groups.
  // Custom groups stay one chip. Tất cả counts home Yoga and gym Pilates; Nhà is Yoga; Phòng tập is Pilates.
  const videoGroups = (v: Video): string[] => { const main = videoGroup(v); const custom = inCombined(v) ? ['custom'] : []; if (main === 'prep' || main === 'none') return [main, ...custom]; const e = exById.get(v.exerciseId); return [...new Set([main, ...groupsOf({ primaryMuscles: e?.primaryMuscles }), ...custom])]; };
  const labelFor = (g: string) => { if (g === 'custom') return customLabel; if (g.startsWith('group:')) { const row = groups.find(group => `group:${group.slug}` === g); return row ? groupTitle(row, locale) : g.slice(6); } return tr(g === 'all' ? 'Tất cả nhóm cơ' : (GROUP_LABELS[g as VideoGroup] ?? g)); };
  const inPlace = (data?.videos ?? []).filter(v => placeFilter === 'all' || videoPlaces(v).includes(placeFilter));
  const groupCount = (g: string) => inPlace.filter(v => g === 'all' || videoGroups(v).includes(g)).length;
  const prepAt = VIDEO_GROUPS.indexOf('prep');
  const leadGroups = ['all', ...VIDEO_GROUPS.slice(0, prepAt + 1)];
  const tailGroups = VIDEO_GROUPS.slice(prepAt + 1);
  const sectionKeys = groupFilter === 'all' ? [...VIDEO_GROUPS.slice(0, prepAt + 1), ...(showCustom ? ['custom'] : []), ...tailGroups] : [groupFilter];
  const videos = data?.videos.filter(v => (placeFilter === 'all' || videoPlaces(v).includes(placeFilter)) && (groupFilter === 'all' || videoGroups(v).includes(groupFilter)) && (status === 'all' || v.status === status) && `${v.title} ${v.exercise.name} ${v.trainer?.name ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())) ?? [];
  const open = (video?: Video) => { setError(''); setNotice(''); setDraft(video ? { id: video.id, exerciseId: video.exerciseId, trainerId: video.trainerId, title: video.title, url: video.url, posterUrl: video.posterUrl, trimStart: video.trimStart ?? null, trimEnd: video.trimEnd ?? null, status: video.status as Draft['status'], rightsConfirmed: video.rightsConfirmed } : empty()); };
  return <section className="ds-cms">
    <div className="ds-section-head"><div><span className="ds-eyebrow">{tr("Nội dung")}</span><h1>{tr("Kho video")}</h1><p className="ds-support">{tr("Một kho chung cho ứng dụng và AI coach. Chỉ nội dung đã xuất bản được dùng cho bài tập mới.")}</p></div><button className="ds-btn ds-btn-primary" onClick={() => open()} disabled={!data}><Plus size={20}/>{tr("Thêm video")}</button></div>
    <div className="ds-cms-stats">{(['published', 'draft', 'archived'] as const).map(s => <button key={s} className={status === s ? 'on' : ''} aria-pressed={status === s} onClick={() => setStatus(status === s ? 'all' : s)}><strong>{data?.videos.filter(v => v.status === s).length ?? '–'}</strong><span>{tr(STATUS[s])}</span></button>)}</div>
    {noCover.length > 0 && <div className="ds-cms-cover-bar"><span>{tr(`${noCover.length} video chưa có ảnh bìa`)}</span><button type="button" className="ds-btn ds-btn-secondary" disabled={!!covering} onClick={() => void coverAll()}>{covering ? tr(`Đang tạo ${covering.done}/${covering.total}…`) : tr("Tạo ảnh bìa tự động (giây thứ 2–3)")}</button></div>}
    <div className="ds-cms-place" role="tablist" aria-label={tr("Nơi tập")}>{(['all', ...PLACES] as const).map(p => <button key={p} type="button" role="tab" aria-selected={placeFilter === p} className={placeFilter === p ? 'on' : ''} onClick={() => setPlaceFilter(p)}>{tr(p === 'all' ? 'Tất cả' : PLACE_LABELS[p])}<span>{placeCount(p)}</span></button>)}</div>
    <div className="ds-cms-groups" role="group" aria-label={tr("Nhóm cơ")}>{leadGroups.filter(g => g === 'all' || groupCount(g) > 0 || g !== 'prep').map(g => { const n = groupCount(g); return <button key={g} type="button" aria-pressed={groupFilter === g} className={`${groupFilter === g ? 'on' : ''} ${n === 0 ? 'empty' : ''}`} onClick={() => setGroupFilter(g)}>{labelFor(g)}<span>{n}</span></button>; })}{showCustom && <button type="button" aria-pressed={groupFilter === 'custom'} className={`${groupFilter === 'custom' ? 'on' : ''} ${groupCount('custom') === 0 ? 'empty' : ''}`} onClick={() => setGroupFilter('custom')}>{customLabel}<span>{groupCount('custom')}</span></button>}{tailGroups.filter(g => groupCount(g) > 0 || g !== 'none').map(g => { const n = groupCount(g); return <button key={g} type="button" aria-pressed={groupFilter === g} className={`${groupFilter === g ? 'on' : ''} ${n === 0 ? 'empty' : ''}`} onClick={() => setGroupFilter(g)}>{labelFor(g)}<span>{n}</span></button>; })}</div>
    <div className="ds-cms-toolbar"><label className="ds-search"><Search size={20}/><input type="search" aria-label={tr("Tìm video")} placeholder={tr("Tìm video hoặc bài tập")} value={query} onChange={e => setQuery(e.target.value)}/></label><label>{tr("Trạng thái")}<select value={status} onChange={e => setStatus(e.target.value)}><option value="all">{tr("Tất cả")}</option>{Object.entries(STATUS).map(([key,label]) => <option key={key} value={key}>{tr(label)}</option>)}</select></label></div>
    {notice && <p className="ds-cms-success" role="status"><Check size={18}/>{tr(notice)}</p>}
    {error && !draft && !remove && <div className="ds-empty" role="alert">{alertText(error)}<button className="ds-link" onClick={() => void load()}>{tr("Thử lại")}</button></div>}
    {!data && !error ? <p role="status">{tr("Đang tải kho video…")}</p> : <>{sectionKeys.map(g => { const list = videos.filter(v => videoGroups(v).includes(g)); if (!list.length) return null; return <section key={g} className="ds-cms-gsec"><h2 className="ds-cms-gtitle">{labelFor(g)}<span>{list.length}</span></h2><div className="ds-cms-grid">{list.map(video => <article key={video.id} className="ds-video-card">
      <button className="ds-video-preview" onClick={() => open(video)} aria-label={tr(`Sửa ${video.title}`)}>{video.posterUrl ? <img src={video.posterUrl} alt="" loading="lazy"/> : <Film size={32}/>}<span className={`ds-status ${video.status}`}>{tr(STATUS[video.status])}</span></button>
      <div className="ds-video-body"><h2>{video.title}</h2><p>{video.exercise.name}</p><small>{video.trainer?.name ?? tr('Kho chung')}</small><span className="ds-cms-place-tags">{videoPlaces(video).map(p => <em key={p} className={p}>{tr(PLACE_LABELS[p])}</em>)}{(workoutOf[video.id] ?? []).length > 0 && <em className="grp">{tr("Thuộc bài: {0}").replaceAll('{0}', (workoutOf[video.id] ?? []).join(', '))}</em>}{videoGroups(video).filter(gr => gr !== 'custom' && !gr.startsWith('group:')).map((gr, i) => <em key={gr} className={`grp ${i ? 'sec' : ''}`}>{labelFor(gr)}{i ? ` · ${tr('phụ')}` : ''}</em>)}{videoGroups(video).filter(gr => gr.startsWith('group:')).map(gr => <em key={gr} className="grp">{labelFor(gr)}</em>)}{(exById.get(video.exerciseId)?.tags ?? []).includes('cardio') && <em className="grp">Cardio</em>}</span><div className="ds-cms-actions"><button className="ds-btn ds-btn-secondary" onClick={() => open(video)}>{tr("Xem / chỉnh sửa")}</button><button className="ds-icon-action" aria-label={tr(`Xoá ${video.title}`)} onClick={() => { setRemove(video); setError(''); }}><Trash2 size={20}/></button></div></div>
    </article>)}</div></section>; })}</>}
    {data && !videos.length && <div className="ds-empty"><Film size={28}/><h2>{tr("Chưa có video phù hợp")}</h2><p>{tr("Thêm video mới hoặc thử tìm kiếm khác.")}</p><button className="ds-link" onClick={() => { setQuery(''); setStatus('all'); }}>{tr("Bỏ bộ lọc")}</button></div>}
    <details className="ds-disclosure ds-cms-future"><summary><Users size={20}/><span>{tr("PT · thiết lập cho giai đoạn sau")}<small>{tr("Kho hiện tại dùng chung, không yêu cầu người tập chọn PT.")}</small></span><ChevronDown size={18}/></summary><TrainerManager trainers={data?.trainers ?? []} refresh={load}/></details>
    {draft && <Modal title={tr(draft.id ? 'Chỉnh sửa video' : 'Thêm video')} close={() => { if (!busy && !uploading) { setDraft(null); setError(''); } }}>
      <form className="ds-cms-form" onSubmit={save}>
        <p className="ds-support">{tr("1. Chọn bài tập · 2. Thêm video · 3. Lưu nháp hoặc xuất bản")}</p>
        <label>{tr("Tên video")}<input required maxLength={160} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}/></label>
        <label>{tr("Bài tập")}<select required value={draft.exerciseId} onChange={e => setDraft({ ...draft, exerciseId: e.target.value })}><option value="">{tr("Chọn bài tập")}</option>{data?.exercises.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <button type="button" className="ds-link" onClick={() => setExerciseEdit('new')}><Plus size={16}/>{tr("Bài tập chưa có trong kho?")}</button>
        {draft.exerciseId && (() => { const ex = data?.exercises.find(x => x.id === draft.exerciseId); return ex ? <p className="ds-support">{tr(placesOf(ex).map(p => tr(PLACE_LABELS[p])).join(' + ') || 'Chưa chọn nơi tập')} · {tr(musclesOf(ex).map(m => tr(CMS_MUSCLE_LABELS[m])).join(', ') || 'chưa có nhóm cơ')}<button type="button" className="ds-link" onClick={() => setExerciseEdit(ex)}>{tr("Sửa thông tin bài tập")}</button></p> : null; })()}
        {draft.exerciseId && (() => { const ex = data?.exercises.find(x => x.id === draft.exerciseId); return ex ? <CardPreview places={placesOf(ex)} muscles={musclesOf(ex)} cardio={!!ex.tags?.includes('cardio')} role={ex.tags?.includes('warmup') ? 'warmup' : ex.tags?.includes('cooldown') ? 'cooldown' : 'main'}/> : null; })()}
        <div className="ds-upload-row"><label className="ds-file"><Upload size={20}/>{tr(uploading ? 'Đang tải lên…' : 'Tải video từ máy')}<input type="file" accept="video/mp4,video/webm" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0], 'url')}/></label><small>{tr("MP4 / WebM · tối đa 150 MB")}</small></div>
        <label>{tr("Hoặc đường dẫn video")}<input required value={draft.url} placeholder={tr("https://… hoặc /media/video/…")} onChange={e => setDraft({ ...draft, url: e.target.value })}/></label>
        {draft.url && <VideoTrim url={draft.url} poster={draft.posterUrl} start={draft.trimStart} end={draft.trimEnd} onChange={(trimStart, trimEnd) => setDraft(d => d ? { ...d, trimStart, trimEnd } : d)}/>}
        <details className="ds-disclosure"><summary>{tr("Ảnh bìa và thông tin thêm")}<ChevronDown size={18}/></summary><div className="ds-cms-form">
          <label>{tr("Ảnh bìa")}<input value={draft.posterUrl ?? ''} placeholder={tr("Để trống: tự lấy khung hình ở giây 2–3 của video")} onChange={e => setDraft({ ...draft, posterUrl: e.target.value || null })}/></label>
          <label className="ds-file"><Upload size={18}/>{tr("Tải ảnh bìa")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0], 'posterUrl')}/></label>
          <label>{tr("PT (dành cho giai đoạn sau)")}<select value={draft.trainerId ?? ''} onChange={e => setDraft({ ...draft, trainerId: e.target.value || null })}><option value="">{tr("Kho chung · chưa gắn PT")}</option>{data?.trainers.filter(t => t.active || t.id === draft.trainerId).map(t => <option key={t.id} value={t.id}>{t.name}{tr(!t.active && ' (đã ẩn)')}</option>)}</select></label>
        </div></details>
        <label>{tr("Trạng thái")}<select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as Draft['status'] })}>{Object.entries(STATUS).map(([key,label]) => <option key={key} value={key}>{tr(label)}</option>)}</select></label>
        <label className="ds-check"><input type="checkbox" checked={draft.rightsConfirmed} onChange={e => setDraft({ ...draft, rightsConfirmed: e.target.checked })}/>{tr("Tôi đã kiểm tra nội dung và có quyền sử dụng video này.")}</label>
        <p className="ds-support">{tr("Nếu một bài có nhiều video xuất bản, bản vừa cập nhật sẽ được dùng. Bản nháp không thay video đang sử dụng.")}</p>
        {error && <p role="alert" className="ds-error">{alertText(error)}</p>}
        <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy || uploading}>{tr(busy ? 'Đang lưu…' : draft.status === 'published' ? 'Lưu và xuất bản' : 'Lưu video')}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading} onClick={() => { setDraft(null); setError(''); }}>{tr("Huỷ")}</button></div>
      </form>
    </Modal>}
    {exerciseEdit && <ExerciseEditor groups={groups} exercise={exerciseEdit === 'new' ? null : exerciseEdit} cancel={() => setExerciseEdit(null)} saved={async id => { await load(); setDraft(d => d ? { ...d, exerciseId: id } : d); setExerciseEdit(null); }}/>}
    {remove && <Modal title={tr("Xoá vĩnh viễn video?")} close={() => { if (!busy) { setRemove(null); setError(''); setErrorWorkout(''); } }}><div className="ds-cms-form"><p><strong>{remove.title}</strong></p><p>{tr("Video và tệp đã tải lên sẽ bị xoá khỏi kho, không khôi phục được. Lịch sử tập của người dùng vẫn được giữ. Muốn tạm ẩn thì chọn trạng thái “Đã ẩn” trong phần chỉnh sửa.")}</p>{error && <p className="ds-error" role="alert">{alertText(error)}</p>}<div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy} onClick={async () => { setBusy(true); try { await request('catalog/delete', { id: remove.id, confirm: true }); setRemove(null); setNotice('Đã xoá video.'); await load(); } catch (e) { fail(e); } finally { setBusy(false); } }}>{tr("Xoá vĩnh viễn")}</button><button className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setRemove(null)}>{tr("Huỷ")}</button></div></div></Modal>}
  </section>;
}
function TrainerManager({ trainers, refresh }: { trainers: Trainer[]; refresh: () => Promise<void> }) {
  const { tr, locale } = useCmsLanguage();
  const [name, setName] = useState(''), [bio, setBio] = useState(''), [editing, setEditing] = useState<string | undefined>(), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function save(data: unknown) { setBusy(true); setError(''); try { await request('trainers/save', data); setName(''); setBio(''); setEditing(undefined); await refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  return <div className="ds-cms-form"><form className="ds-cms-form" onSubmit={e => { e.preventDefault(); void save({ id: editing, name, bio, active: true }); }}><label>{tr("Tên PT")}<input required maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label><label>{tr("Giới thiệu ngắn")}<textarea maxLength={600} value={bio} onChange={e => setBio(e.target.value)}/></label><button className="ds-btn ds-btn-secondary" disabled={busy}>{tr(editing ? 'Lưu PT' : 'Thêm PT')}</button>{editing && <button type="button" className="ds-link" onClick={() => { setEditing(undefined); setName(''); setBio(''); }}>{tr("Huỷ sửa")}</button>}</form>{error && <p className="ds-error" role="alert">{tr(error)}</p>}
    <div className="ds-list">{trainers.map(t => <div className="ds-trainer-row" key={t.id}><span><strong>{t.name}</strong><small>{tr(t.active ? 'Đang hoạt động' : 'Đã ẩn')}</small></span><button disabled={busy} className="ds-link" onClick={() => { setEditing(t.id); setName(t.name); setBio(t.bio); }}>{tr("Sửa")}</button><button disabled={busy} className="ds-link" onClick={() => void save({ id: t.id, name: t.name, bio: t.bio, active: !t.active })}>{tr(t.active ? 'Ẩn PT' : 'Khôi phục')}</button></div>)}</div></div>;
}
// Worked examples for the exercise form (owner request 2026-12-03): one per Today / Workouts card group. The main
// muscle decides the group (shared/plan MUSCLE_GROUP); "Cardio" is the tag; Full body mixes every group.
type ExampleFields = { name: string; places: Place[]; muscles: CmsMuscle[]; equipment: string[]; perSide: boolean; jumping: boolean; cardio: boolean; premium: boolean; tracking: 'reps' | 'timed' };
const EXAMPLES: { card: string; f: ExampleFields }[] = [
  { card: 'Core / Abs · Core', f: { name: 'Plank', places: ['home', 'gym'], muscles: ['abs', 'obliques'], equipment: ['body weight'], perSide: false, jumping: false, cardio: false, premium: false, tracking: 'timed' } },
  { card: 'Legs / Legs · Glutes', f: { name: 'Bodyweight squat', places: ['home', 'gym'], muscles: ['quadriceps', 'gluteal', 'hamstring'], equipment: ['body weight'], perSide: false, jumping: false, cardio: false, premium: false, tracking: 'reps' } },
  { card: 'Chest · Shoulders (Nhà) / Push (Phòng tập)', f: { name: 'Push-up', places: ['home', 'gym'], muscles: ['chest', 'triceps', 'front-deltoids'], equipment: ['body weight'], perSide: false, jumping: false, cardio: false, premium: false, tracking: 'reps' } },
  { card: 'Back · Lats · Biceps / Pull (Phòng tập)', f: { name: 'Lat pulldown', places: ['gym'], muscles: ['upper-back', 'biceps'], equipment: ['machine', 'cable'], perSide: false, jumping: false, cardio: false, premium: false, tracking: 'reps' } },
  { card: 'Cardio', f: { name: 'Jumping jacks', places: ['home', 'gym'], muscles: ['calves', 'quadriceps'], equipment: ['body weight'], perSide: false, jumping: true, cardio: true, premium: false, tracking: 'timed' } },
  { card: 'Legs (từng bên)', f: { name: 'Reverse lunge', places: ['home', 'gym'], muscles: ['quadriceps', 'gluteal'], equipment: ['body weight'], perSide: true, jumping: false, cardio: false, premium: false, tracking: 'reps' } },
];

type Level = 'beginner' | 'intermediate' | 'advanced'; type Role = 'main' | 'warmup' | 'cooldown';
const LEVELS: [Level, string][] = [['beginner', 'Người mới'], ['intermediate', 'Trung bình'], ['advanced', 'Nâng cao']];
// Card names as the app shows them (English UI names) and the muscle groups each card draws from (shared/suggest).
const CARD_NAMES: Record<string, string> = { upperCore: 'Chest · Shoulders · Core', push: 'Chest · Shoulders · Triceps', pull: 'Back · Lats · Biceps', chest: 'Chest', back: 'Back · Lats', shoulders: 'Shoulders', arms: 'Arms · Biceps · Triceps', legs: 'Legs · Glutes', core: 'Abs · Core', cardio: 'Cardio', all: 'Full body' };
const CARDS: Record<Place, string[]> = { home: ['upperCore', 'legs', 'core', 'cardio', 'all'], gym: ['push', 'pull', 'chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'cardio', 'all'] };
/** Live preview: which Today / Workouts cards this exercise will appear in, using the same rules as the app. */
function CardPreview({ places, muscles, cardio, role }: { places: Place[]; muscles: CmsMuscle[]; cardio: boolean; role: Role }) {
  const { tr } = useCmsLanguage();
  const group = muscles[0] ? MUSCLE_GROUP[muscles[0]] ?? null : null;
  const fits = (key: string) => key === 'all' || (key === 'cardio' ? cardio : !!group && (FOCUS_GROUPS[key] ?? []).includes(group));
  return <div className="ds-card-preview" role="status"><strong>{tr("Bài này sẽ xuất hiện ở thẻ")}</strong>
    {role !== 'main' ? <p className="ds-support">{tr("Không vào thẻ nào: chỉ dùng cho phần khởi động / giãn cơ của buổi tập.")}</p>
      : !places.length || !muscles.length ? <p className="ds-support">{tr("Chọn nơi tập và nhóm cơ chính để xem.")}</p>
      : places.map(p => <p key={p}><span>{tr(PLACE_LABELS[p])}:</span> {CARDS[p].filter(fits).map(k => CARD_NAMES[k]).join(', ')}</p>)}
    <small className="ds-support">{tr("Bài chỉ hiện trong app khi đã có video được xuất bản.")}</small></div>;
}

function ExerciseEditor({ exercise, groups, cancel, saved }: { exercise: Exercise | null; groups: CatalogGroup[]; cancel: () => void; saved: (id: string) => Promise<void> }) {
  const { tr, locale } = useCmsLanguage();
  const [f, setF] = useState(() => ({ name: exercise?.name ?? '', places: exercise ? placesOf(exercise) : ['home'] as Place[],
    muscles: musclesOf(exercise ?? undefined), equipment: exercise?.equipment?.length ? exercise.equipment : ['body weight'],
    perSide: !!exercise?.guidance?.perSide, jumping: !!exercise?.tags?.includes('jumping'), cardio: !!exercise?.tags?.includes('cardio'), premium: !!exercise?.tags?.includes('premium'),
    groups: (exercise?.tags ?? []).filter(tag => tag.startsWith('group:')).map(tag => tag.slice(6)),
    difficulty: (['beginner', 'intermediate', 'advanced'].includes(exercise?.difficulty ?? '') ? exercise!.difficulty : 'beginner') as Level, tracking: (exercise?.tracking === 'timed' ? 'timed' : exercise ? 'reps' : 'reps') as 'reps' | 'timed',
    role: (exercise?.tags?.includes('warmup') ? 'warmup' : exercise?.tags?.includes('cooldown') ? 'cooldown' : 'main') as Role }));
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const toggle = <T,>(list: T[], v: T) => list.includes(v) ? list.filter(x => x !== v) : [...list, v];
  const homeOk = !f.places.includes('home') || f.equipment.every(e => HOME_EQUIPMENT.includes(e));
  const ready = f.places.length > 0 && f.muscles.length > 0 && f.equipment.length > 0 && homeOk;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!ready) return; setBusy(true); setError('');
    try { const result = await request<{ id: string }>('catalog/exercise', { ...(exercise ? { id: exercise.id } : {}), name: f.name, places: f.places, primaryMuscles: f.muscles, equipment: f.equipment, perSide: f.perSide, difficulty: f.difficulty, tracking: f.tracking, tags: [...(f.jumping ? ['jumping'] : []), ...(f.cardio ? ['cardio'] : []), ...(f.premium ? ['premium'] : []), ...(f.role !== 'main' ? [f.role] : []), ...f.groups.map(slug => `group:${slug}`)] }); await saved(result.id); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <Modal title={tr(exercise ? 'Sửa thông tin bài tập' : 'Thêm bài tập vào kho')} close={() => { if (!busy) cancel(); }}>
    <form className="ds-cms-form" onSubmit={submit}>
      <p className="ds-support">{tr("AI đọc tên bài, nơi tập và nhóm cơ để xếp bài vào plan và bài tập tự do. Mọi video của bài dùng chung thông tin này.")}</p>
      <details className="ds-cms-examples"><summary>{tr("Xem ví dụ điền thông tin (Core, Legs, Chest, Back, Cardio)")}</summary>
        <p className="ds-support">{tr("Nhóm cơ chính quyết định bài nằm ở thẻ nào trên Today / Workouts. Bài ở Nhà chỉ được dùng thiết bị: trọng lượng cơ thể, dây kháng lực, tạ đơn. Thẻ Full body tự lấy bài từ mọi nhóm, không cần chọn riêng.")}</p>
        <ul>{EXAMPLES.map(x => <li key={x.card}><div><strong>{tr(x.card)}</strong><small>{x.f.name} · {x.f.places.map(p => tr(PLACE_LABELS[p])).join(' + ')} · {tr("Chính")}: {tr(CMS_MUSCLE_LABELS[x.f.muscles[0]])}{x.f.muscles.length > 1 ? ` · ${tr("Phụ")}: ${x.f.muscles.slice(1).map(m => tr(CMS_MUSCLE_LABELS[m])).join(', ')}` : ''} · {x.f.equipment.map(v => tr(EQUIPMENT.find(e => e[0] === v)?.[1] ?? v)).join(', ')}{x.f.cardio ? ` · ${tr("Cardio")}` : ''}{x.f.jumping ? ` · ${tr("Có nhảy")}` : ''}{x.f.perSide ? ` · ${tr("Từng bên")}` : ''}</small></div>
          {!exercise && <button type="button" className="ds-btn ds-btn-secondary" onClick={() => setF({ ...f, ...x.f, places: [...x.f.places], muscles: [...x.f.muscles], equipment: [...x.f.equipment] })}>{tr("Điền thử")}</button>}</li>)}</ul>
      </details>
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
      <fieldset className="ds-metadata-tags ds-choice-row"><legend>{tr("Độ khó")}</legend>{LEVELS.map(([v, l]) => <label key={v} className="ds-chip-radio"><input type="radio" name="difficulty" checked={f.difficulty === v} onChange={() => setF({ ...f, difficulty: v })}/>{tr(l)}</label>)}</fieldset>
      <fieldset className="ds-metadata-tags ds-choice-row"><legend>{tr("Cách tính")}</legend>{([['reps', 'Đếm số lần'], ['timed', 'Tính giây']] as const).map(([v, l]) => <label key={v} className="ds-chip-radio"><input type="radio" name="tracking" checked={f.tracking === v} onChange={() => setF({ ...f, tracking: v })}/>{tr(l)}</label>)}</fieldset>
      <fieldset className="ds-metadata-tags ds-choice-row"><legend>{tr("Loại bài")}</legend>{([['main', 'Bài chính'], ['warmup', 'Khởi động'], ['cooldown', 'Giãn cơ']] as const).map(([v, l]) => <label key={v} className="ds-chip-radio"><input type="radio" name="role" checked={f.role === v} onChange={() => setF({ ...f, role: v })}/>{tr(l)}</label>)}</fieldset>
      <fieldset className="ds-metadata-tags"><legend>{tr("Nhóm tùy chỉnh")}</legend>{groups.filter(group => group.status === 'published' || f.groups.includes(group.slug)).map(group => <label key={group.id} className={`ds-check${group.status === 'hidden' ? ' is-hidden' : ''}`}><input type="checkbox" checked={f.groups.includes(group.slug)} onChange={() => setF({ ...f, groups: toggle(f.groups, group.slug) })}/>{groupTitle(group, locale)}{group.status === 'hidden' ? ` · ${tr("Đã ẩn")}` : ''}</label>)}</fieldset>
      <CardPreview places={f.places} muscles={f.muscles} cardio={f.cardio} role={f.role}/>
      {error && <p role="alert" className="ds-error">{tr(error)}</p>}
      <div className="ds-cms-actions"><button className="ds-btn ds-btn-primary" disabled={busy || !ready}>{tr(busy ? 'Đang lưu…' : exercise ? 'Lưu bài tập' : 'Tạo bài tập')}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={cancel}>{tr("Huỷ")}</button></div>
    </form>
  </Modal>;
}
