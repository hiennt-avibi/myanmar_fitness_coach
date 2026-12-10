'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useEffect, useState, type MouseEvent } from 'react';
import { ChevronDown, ChevronUp, Clock, Plus, Search, Upload, X } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { minutesFor } from '@/shared/plan';
import { suggestedItem } from '@/shared/suggest';
import type { Exercise } from '@/shared/types';
import { exerciseCountFor, isWorkoutMinutes, WORKOUT_MINUTES, type WorkoutMinutes } from '@/shared/workout-length';
import { groupTitle, type CatalogGroup } from './catalog-group-ui';
import { groupOf, placesOf } from './catalog-filters';
import { adminRequest, posOf, uploadCmsImage, type AdminSection, type AdminWorkout, type LibraryVideo, type WorkoutPreview, type WorkoutPreviewItem } from './section-types';

const GROUP_LABELS: Record<string, string> = { chest: 'Ngực', back: 'Lưng', shoulders: 'Vai', arms: 'Tay', legs: 'Chân · mông', core: 'Bụng · core', prep: 'Khởi động / giãn cơ', none: 'Chưa chọn nhóm cơ' };

export type PickedItem = { exerciseId: string; catalogVideoId: string | null };
export type WorkoutDraft = {
  id?: string; sectionId: string; titleEn: string; titleMy: string; imageUrl: string; x: number; y: number;
  minutes: WorkoutMinutes; mode: 'auto' | 'curated'; seed: boolean; items: PickedItem[]; showPicker: boolean;
};

export function workoutDraft(sectionId: string, workout?: AdminWorkout, showPicker = false): WorkoutDraft {
  const pos = posOf(workout?.imagePos ?? '');
  const minutes = workout && isWorkoutMinutes(workout.minutes) ? workout.minutes : 15;
  return workout ? {
    id: workout.id, sectionId, titleEn: workout.titleEn, titleMy: workout.titleMy, imageUrl: workout.imageUrl,
    x: pos.x, y: pos.y, minutes, mode: showPicker ? 'curated' : workout.mode, seed: workout.seed,
    items: workout.items.map(item => ({ exerciseId: item.exerciseId, catalogVideoId: item.catalogVideoId })), showPicker,
  } : { sectionId, titleEn: '', titleMy: '', imageUrl: '', x: 50, y: 40, minutes: 15, mode: showPicker ? 'curated' : 'auto', seed: false, items: [], showPicker };
}

function asExercise(video: LibraryVideo): Exercise {
  const exercise = video.exercise;
  return { id: exercise.id, name: exercise.name, instructions: '', muscles: exercise.primaryMuscles ?? [], equipment: Array.isArray(exercise.equipment) ? exercise.equipment : [], difficulty: 'beginner', source: '', sourceUrl: '', attribution: '', dataLicense: '', mediaStatus: '', primaryMuscles: exercise.primaryMuscles, tags: exercise.tags, tracking: exercise.tracking, guidance: exercise.guidance ?? undefined, translations: [] };
}

export function WorkoutForm({ draft, videos, groups, section, busy, error, onClose, onError, onSave, onDelete }: {
  draft: WorkoutDraft; videos: LibraryVideo[]; groups: CatalogGroup[]; section: AdminSection | null; busy: boolean; error: string;
  onClose: () => void; onError: (message: string) => void; onSave: (draft: WorkoutDraft, status: 'draft' | 'published') => void; onDelete: () => void;
}) {
  const { tr, locale } = useCmsLanguage();
  const [form, setForm] = useState(draft);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState<'all' | 'home' | 'gym'>('all');
  const [muscle, setMuscle] = useState('all');
  const [preview, setPreview] = useState<{ status: 'idle' | 'loading' | 'error' | 'ok'; data: WorkoutPreview | null }>({ status: 'idle', data: null });
  const [previewTick, setPreviewTick] = useState(0);
  const ready = videos.filter(video => video.status === 'published' && video.rightsConfirmed);
  const videoGroup = (video: LibraryVideo) => {
    const tags = video.exercise.tags ?? [];
    if (tags.some(tag => tag === 'warmup' || tag === 'cooldown')) return 'prep';
    return groupOf({ primaryMuscles: video.exercise.primaryMuscles }) ?? 'none';
  };
  const library = ready.filter(video => {
    const exercise = video.exercise;
    const places = placesOf({ id: exercise.id, equipment: exercise.equipment, tags: exercise.tags });
    const text = `${video.title} ${exercise.name}`.toLocaleLowerCase();
    const muscleOk = muscle === 'all' || (muscle.startsWith('group:') ? (exercise.tags ?? []).includes(muscle) : videoGroup(video) === muscle);
    return (place === 'all' || places.includes(place)) && muscleOk && text.includes(query.trim().toLocaleLowerCase());
  });
  const chosen = form.items.map(item => ({
    item,
    video: videos.find(row => row.id === item.catalogVideoId) ?? videos.find(row => row.exerciseId === item.exerciseId && row.status === 'published' && row.rightsConfirmed) ?? null,
  }));
  const estimate = form.mode === 'auto' ? (preview.data?.minutes || 0) : minutesFor(chosen.flatMap(row => row.video ? [suggestedItem(asExercise(row.video), 'beginner')] : []));
  useEffect(() => {
    if (form.mode !== 'auto') return;
    if (!section?.id) { setPreview({ status: 'idle', data: null }); return; }
    let cancelled = false;
    setPreview(current => ({ status: 'loading', data: current.data }));
    void adminRequest<WorkoutPreview>(`sections/workout-preview?sectionId=${encodeURIComponent(section.id)}&minutes=${form.minutes}`)
      .then(data => { if (!cancelled) setPreview({ status: 'ok', data }); })
      .catch(() => { if (!cancelled) setPreview({ status: 'error', data: null }); });
    return () => { cancelled = true; };
  }, [form.mode, form.minutes, section?.id, section?.focus, previewTick]);
  const muscleText = (key: string) => key ? tr(GROUP_LABELS[key] ?? key) : '';
  const doseText = (item: WorkoutPreviewItem) => item.unit === 'seconds'
    ? tr("{0} giây").replaceAll('{0}', String(item.target))
    : tr("{0} rep").replaceAll('{0}', String(item.target));
  const cap = exerciseCountFor(form.minutes);
  const atCap = form.items.length >= cap;
  const over = form.mode === 'curated' && form.items.length > cap;
  const overText = tr('Đang chọn {x} video, tối đa {n}. Bỏ bớt {over} video trước khi lưu')
    .replaceAll('{x}', String(form.items.length)).replaceAll('{n}', String(cap)).replaceAll('{over}', String(form.items.length - cap));
  const maxText = tr('Tối đa {n} video cho bài {m} phút').replaceAll('{n}', String(cap)).replaceAll('{m}', String(form.minutes));
  async function upload(file: File | undefined) {
    if (!file) return;
    setUploading(true); onError('');
    try { const imageUrl = await uploadCmsImage(file); setForm(current => ({ ...current, imageUrl })); }
    catch (e) { onError((e as Error).message); }
    finally { setUploading(false); }
  }
  function point(event: MouseEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, Math.round((event.clientX - rect.left) / rect.width * 100)));
    const y = Math.min(100, Math.max(0, Math.round((event.clientY - rect.top) / rect.height * 100)));
    setForm(current => ({ ...current, x, y }));
  }
  function add(video: LibraryVideo) {
    setForm(current => current.items.some(item => item.exerciseId === video.exerciseId) || current.items.length >= exerciseCountFor(current.minutes) ? current : { ...current, mode: 'curated', items: [...current.items, { exerciseId: video.exerciseId, catalogVideoId: video.id }] });
  }
  function move(index: number, dir: -1 | 1) {
    setForm(current => {
      const next = index + dir;
      if (next < 0 || next >= current.items.length) return current;
      const items = [...current.items];
      const [item] = items.splice(index, 1);
      items.splice(next, 0, item);
      return { ...current, items };
    });
  }
  function save(status: 'draft' | 'published') {
    if (!form.imageUrl) { onError('Hãy tải ảnh của bài.'); return; }
    if (over) { onError(overText); return; }
    if (status === 'published' && form.mode === 'curated' && form.items.length < 1) { onError('Bài chọn video cần ít nhất một video trước khi xuất bản.'); return; }
    onSave(form, status);
  }
  return <Modal wide title={tr(form.id ? 'Sửa bài' : 'Thêm bài')} close={() => { if (!busy && !uploading) onClose(); }}>
    <form className="ds-cms-form hc-card-form hc-workout-form" onSubmit={event => event.preventDefault()}>
      <div className="hc-split">
        <div>
          <div className="hc-focal-slot">
            <button type="button" className="hc-focal" onClick={point} aria-label={tr("Bấm lên ảnh để chọn điểm lấy nét")}>
              <i style={{ backgroundImage: form.imageUrl ? `url(${form.imageUrl})` : undefined, backgroundPosition: `${form.x}% ${form.y}%` }}/>
              <strong>{form.titleEn || tr("Ảnh bài")}</strong>
            </button>
          </div>
          <div className="ds-upload-row"><label className="ds-file"><Upload size={20}/>{tr(uploading ? 'Đang tải lên…' : 'Tải ảnh bài')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0])}/></label><small>{tr("JPG, PNG hoặc WebP")}</small></div>
          <label className="hc-range"><span>{tr("Điểm lấy nét ngang")}</span><input type="range" min={0} max={100} value={form.x} onChange={e => setForm({ ...form, x: Number(e.target.value) })}/></label>
          <label className="hc-range"><span>{tr("Điểm lấy nét dọc")}</span><input type="range" min={0} max={100} value={form.y} onChange={e => setForm({ ...form, y: Number(e.target.value) })}/></label>
        </div>
        <div>
          <label>{tr("Tiêu đề tiếng Anh")}<input required maxLength={120} value={form.titleEn} onChange={e => setForm({ ...form, titleEn: e.target.value })}/></label>
          <label>{tr("Tiêu đề tiếng Myanmar")}<input required maxLength={120} value={form.titleMy} onChange={e => setForm({ ...form, titleMy: e.target.value })}/></label>
          <label>{tr("Kiểu")}<select value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value as WorkoutDraft['mode'], showPicker: e.target.value === 'curated' })}><option value="auto">{tr("Tự động theo nhóm cơ")}</option><option value="curated">{tr("Chọn video")}</option></select></label>
          <label>{tr("Phút")}<select value={form.minutes} onChange={e => setForm({ ...form, minutes: Number(e.target.value) as WorkoutDraft['minutes'] })}>{WORKOUT_MINUTES.map(minutes => <option key={minutes} value={minutes}>{minutes}</option>)}</select></label>
          <p className="ds-support">{tr("{m} phút · {n} bài").replaceAll('{m}', String(form.minutes)).replaceAll('{n}', String(cap))}</p>
        </div>
      </div>
      {form.mode === 'curated' && <div className="hc-picker">
        <section>
          <h3>{tr("Kho video")}</h3>
          <label className="ds-search"><Search size={18}/><input type="search" aria-label={tr("Tìm video")} placeholder={tr("Tìm video hoặc bài tập")} value={query} onChange={e => setQuery(e.target.value)}/></label>
          <div className="hc-picker-filters">
            <select aria-label={tr("Nơi tập")} value={place} onChange={e => setPlace(e.target.value as typeof place)}><option value="all">{tr("Tất cả")}</option><option value="home">{tr("Nhà")}</option><option value="gym">{tr("Phòng tập")}</option></select>
            <select aria-label={tr("Nhóm cơ")} value={muscle} onChange={e => setMuscle(e.target.value)}><option value="all">{tr("Tất cả nhóm cơ")}</option>{Object.entries(GROUP_LABELS).map(([key, label]) => <option key={key} value={key}>{tr(label)}</option>)}{groups.filter(group => group.status === 'published').map(group => <option key={group.id} value={`group:${group.slug}`}>{groupTitle(group, locale)}</option>)}</select>
          </div>
          <p className="ds-support">{tr("Chỉ video đã xuất bản và đã xác nhận quyền.")}</p>
          {atCap && <p className="ds-support">{maxText}</p>}
          <div className="hc-picker-col">{library.map(video => <div key={video.id} className="hc-pick-row"><span className="hc-pick-thumb">{video.posterUrl ? <img src={video.posterUrl} alt=""/> : <Clock size={16}/>}</span><span><strong>{video.title}</strong><small>{video.exercise.name}</small></span><button type="button" className="ds-icon-action" aria-label={tr(`Thêm ${video.title}`)} disabled={form.items.some(item => item.exerciseId === video.exerciseId) || atCap} onClick={() => add(video)}><Plus size={18}/></button></div>)}</div>
        </section>
        <section>
          <h3>{tr("Trong bài này ({0})").replaceAll('{0}', String(form.items.length))}</h3>
          <p className="ds-support"><Clock size={14} aria-hidden="true"/>{tr("Khoảng {0} phút").replaceAll('{0}', String(estimate || 0))}</p>
          <div className="hc-picker-col">{chosen.map((row, index) => <div key={row.item.catalogVideoId ?? row.item.exerciseId} className="hc-pick-row"><span className="hc-pick-thumb">{row.video?.posterUrl ? <img src={row.video.posterUrl} alt=""/> : <Clock size={16}/>}</span><span><strong>{index + 1}. {row.video?.title ?? row.item.exerciseId}</strong><small>{row.video?.exercise.name ?? ''}</small></span><button type="button" className="ds-icon-action" aria-label={tr("Đưa lên")} disabled={index === 0} onClick={() => move(index, -1)}><ChevronUp size={16}/></button><button type="button" className="ds-icon-action" aria-label={tr("Đưa xuống")} disabled={index === chosen.length - 1} onClick={() => move(index, 1)}><ChevronDown size={16}/></button><button type="button" className="ds-icon-action" aria-label={tr("Bỏ video")} onClick={() => setForm(current => ({ ...current, items: current.items.filter(item => item.exerciseId !== row.item.exerciseId) }))}><X size={16}/></button></div>)}{!chosen.length && <p className="ds-support">{tr("Chưa chọn video.")}</p>}</div>
        </section>
      </div>}
      {form.mode === 'auto' && <div className="hc-auto-preview">
        <h3>{tr("Video hệ thống sẽ chọn")}</h3>
        {!section?.id ? <p className="ds-support">{tr("Lưu nhóm để xem bài tự chọn")}</p> : <>
          <p className="ds-support">{tr("Ví dụ theo nhóm cơ của nhóm này. Mỗi người dùng có thể nhận bài khác nhau theo trình độ và nơi tập.")}</p>
          {preview.status === 'loading' && <p role="status">{tr("Đang tải video xem trước…")}</p>}
          {preview.status === 'error' && <p className="ds-error" role="alert">{tr("Không xem trước được. Thử lại.")}<button type="button" className="ds-link" onClick={() => setPreviewTick(n => n + 1)}>{tr("Thử lại")}</button></p>}
          {preview.data && <p className="ds-support"><Clock size={14} aria-hidden="true"/>{tr("Khoảng {0} phút").replaceAll('{0}', String(estimate || 0))}</p>}
          {preview.status === 'ok' && preview.data?.short && <p className="ds-support">{tr("Chưa đủ video cho nhóm này")}</p>}
          {preview.status === 'ok' && preview.data && <div className="hc-picker-col" data-auto-preview>{preview.data.items.map((item, index) => <div key={item.exerciseId} className="hc-pick-row"><span className="hc-pick-thumb">{item.posterUrl ? <img src={item.posterUrl} alt=""/> : <Clock size={16}/>}</span><span><strong>{index + 1}. {item.title}</strong><small>{[item.name, muscleText(item.muscle), doseText(item)].filter(Boolean).join(' · ')}</small></span></div>)}{!preview.data.items.length && <p className="ds-support">{tr("Chưa đủ video cho nhóm này")}</p>}</div>}
        </>}
      </div>}
      {!form.seed && form.id && <button type="button" className="ds-link" disabled={busy} onClick={onDelete}>{tr("Xóa bài")}</button>}
      {form.seed && <p className="ds-support">{tr("Bài gốc chỉ được ẩn, không xóa.")}</p>}
      <div className="ds-cms-actions">
        {(error || over) && <p role="alert" className="ds-error">{error ? tr(error) : overText}</p>}
        <button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading} onClick={onClose}>{tr("Huỷ")}</button>
        <button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading || over} onClick={() => save('draft')}>{tr(busy ? 'Đang lưu…' : 'Lưu nháp')}</button>
        <button type="button" className="ds-btn ds-btn-primary" disabled={busy || uploading || over} onClick={() => save('published')}>{tr("Lưu và xuất bản")}</button>
      </div>
    </form>
  </Modal>;
}
