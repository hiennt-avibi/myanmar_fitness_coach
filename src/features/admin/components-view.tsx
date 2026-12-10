'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Check, ChevronDown, ChevronUp, Clock, Dumbbell, Home, Plus, Search } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { SECTION_MUSCLE_KEYS } from '@/shared/section-muscle-keys';
import { groupTitle, loadGroups, type CatalogGroup } from './catalog-group-ui';
import { SectionForm, sectionDraft, type SectionDraft } from './section-form';
import { WorkoutForm, workoutDraft, type WorkoutDraft } from './workout-form';
import { adminRequest, type AdminSection, type AdminWorkout, type LibraryVideo, type Place } from './section-types';
import { workoutExerciseChipCount } from './workout-chip';

type RemoveTarget = { kind: 'section' | 'workout'; id: string; title: string };

/** Filter chips: legs stands for Chân · mông (legs OR glutes). Ticks keep Chân/Mông separate. */
const FILTER_MUSCLES = SECTION_MUSCLE_KEYS.filter(key => key !== 'glutes');
const FILTER_SPECIAL = ['all', 'warmup', 'stretch', 'cardio'] as const;
const FILTER_LABEL: Record<string, string> = {
  chest: 'Ngực', back: 'Lưng', shoulders: 'Vai', arms: 'Tay', legs: 'Chân', glutes: 'Mông', core: 'Bụng',
  all: 'Toàn thân', stretch: 'Giãn cơ', warmup: 'Khởi động', cardio: 'Cardio',
};
const matchesFilter = (muscles: string[] | undefined, key: string) => {
  const list = muscles ?? [];
  if (key === 'legs') return list.includes('legs') || list.includes('glutes');
  return list.includes(key);
};

function byWorkouts(rows: AdminSection[]) {
  return [...rows].sort((a, b) => a.workoutsOrder - b.workoutsOrder || a.slug.localeCompare(b.slug));
}

export function ComponentsView() {
  const { tr, locale } = useCmsLanguage();
  const [place, setPlace] = useState<Place>('home');
  const [sections, setSections] = useState<AdminSection[] | null>(null);
  const [groups, setGroups] = useState<CatalogGroup[]>([]);
  const [videos, setVideos] = useState<LibraryVideo[]>([]);
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [sectionForm, setSectionForm] = useState<SectionDraft | null>(null);
  const [workoutForm, setWorkoutForm] = useState<WorkoutDraft | null>(null);
  const [remove, setRemove] = useState<RemoveTarget | null>(null);
  const [drag, setDrag] = useState<{ sectionId: string; id: string; ids: string[] } | null>(null);
  const dragged = useRef(false);
  async function load(next = place) {
    try {
      const [body, catalog] = await Promise.all([
        adminRequest<{ sections: AdminSection[] }>(`sections?place=${next}`),
        adminRequest<{ videos: LibraryVideo[]; exercises: LibraryVideo['exercise'][] }>('catalog').catch(() => ({ videos: [] as LibraryVideo[], exercises: [] as LibraryVideo['exercise'][] })),
      ]);
      const details = new Map(catalog.exercises.map(exercise => [exercise.id, exercise]));
      setSections(body.sections);
      setVideos(catalog.videos.map(video => ({ ...video, exercise: { ...video.exercise, ...details.get(video.exerciseId) } })));
      setGroups(await loadGroups());
      setError('');
    } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => { void load(place); }, [place]);
  const ordered = byWorkouts(sections ?? []);
  const needle = query.trim().toLocaleLowerCase();
  const filtered = muscleFilter ? ordered.filter(section => matchesFilter(section.muscles, muscleFilter)) : ordered;
  const shown = filtered.filter(section => !needle || `${section.titleEn} ${section.titleMy} ${section.workouts.map(workout => `${workout.titleEn} ${workout.titleMy}`).join(' ')}`.toLocaleLowerCase().includes(needle));
  const muscleCount = (key: string) => ordered.filter(section => matchesFilter(section.muscles, key)).length;
  const customRank = (slug: string) => (slug === 'yoga' ? 0 : slug === 'pilates' ? 1 : 10);
  const customFilters = groups
    .filter(group => group.status === 'published' || ordered.some(section => (section.muscles ?? []).includes(`group:${group.slug}`)))
    .sort((a, b) => customRank(a.slug) - customRank(b.slug) || a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
  const muscleLabel = (key: string) => {
    if (FILTER_LABEL[key]) return tr(FILTER_LABEL[key]);
    if (key.startsWith('group:')) {
      const row = groups.find(group => `group:${group.slug}` === key);
      return row ? groupTitle(row, locale) : key.slice('group:'.length);
    }
    return key;
  };
  const filterLocked = !!needle || !!muscleFilter;
  async function reorder(workoutsOrder: string[], todayOrder: string[]) {
    setBusy(true); setError('');
    try { setSections((await adminRequest<{ sections: AdminSection[] }>('sections/reorder', { place, workoutsOrder, todayOrder })).sections); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function moveSection(id: string, dir: -1 | 1) {
    const index = ordered.findIndex(section => section.id === id), next = index + dir;
    if (index < 0 || next < 0 || next >= ordered.length || busy || filterLocked) return;
    const ids = ordered.map(section => section.id);
    const [item] = ids.splice(index, 1);
    ids.splice(next, 0, item);
    await reorder(ids, ids);
  }
  async function saveWorkoutOrder(sectionId: string, ids: string[]) {
    setBusy(true); setError('');
    try { setSections((await adminRequest<{ sections: AdminSection[] }>('workouts/reorder', { sectionId, ids })).sections); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); setDrag(null); }
  }
  function grip(event: PointerEvent<HTMLButtonElement>, section: AdminSection, workoutId: string) {
    if (event.button !== 0 || busy) return;
    const startX = event.clientX, pointerId = event.pointerId;
    const origin = [...section.workouts].sort((a, b) => a.position - b.position).map(workout => workout.id);
    let ids = origin.slice();
    dragged.current = false;
    const row = event.currentTarget.closest('.hc-wk-row');
    const onMove = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!dragged.current && Math.abs(ev.clientX - startX) < 8) return;
      dragged.current = true;
      ev.preventDefault();
      const cards = [...(row?.querySelectorAll<HTMLElement>('[data-workout]') ?? [])];
      const hit = cards.find(card => { const box = card.getBoundingClientRect(); return ev.clientX >= box.left && ev.clientX < box.right; });
      const over = hit?.dataset.workout;
      if (!over) return;
      const from = ids.indexOf(workoutId), to = ids.indexOf(over);
      if (from < 0 || to < 0 || from === to) return;
      const next = ids.slice();
      next.splice(from, 1);
      next.splice(to, 0, workoutId);
      ids = next;
      setDrag({ sectionId: section.id, id: workoutId, ids: next });
    };
    const onUp = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (!dragged.current) return;
      window.setTimeout(() => { dragged.current = false; }, 0);
      const same = ids.length === origin.length && ids.every((id, index) => id === origin[index]);
      if (same) setDrag(null);
      else void saveWorkoutOrder(section.id, ids);
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
  }
  async function saveSection(draft: SectionDraft, status: 'draft' | 'published') {
    if (!draft.muscles.length || (draft.showOnToday && !draft.imageUrl)) { setError('Không lưu được. Kiểm tra nội dung và thử lại.'); return; }
    setBusy(true); setError('');
    try {
      const saved = await adminRequest<{ sections: AdminSection[] }>('sections/save', {
        ...(draft.id ? { id: draft.id } : {}), titleEn: draft.titleEn, titleMy: draft.titleMy,
        todayImageUrl: draft.imageUrl || null, todayImagePos: `${draft.x}% ${draft.y}%`, muscles: draft.muscles,
        showOnToday: draft.showOnToday, showOnWorkouts: true, status, place,
      });
      setSections(saved.sections); setSectionForm(null); setNotice(status === 'draft' && draft.seed ? 'Đã ẩn nhóm. Nhóm gốc vẫn còn trong CMS.' : 'Đã lưu nhóm.');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function saveWorkout(draft: WorkoutDraft, status: 'draft' | 'published') {
    setBusy(true); setError('');
    try {
      setSections((await adminRequest<{ sections: AdminSection[] }>('workouts/save', {
        ...(draft.id ? { id: draft.id } : {}), sectionId: draft.sectionId, titleEn: draft.titleEn, titleMy: draft.titleMy,
        imageUrl: draft.imageUrl, imagePos: `${draft.x}% ${draft.y}%`, minutes: draft.minutes, mode: draft.mode, status,
        muscles: draft.mode === 'auto' ? draft.muscles : [],
        items: draft.mode === 'curated' ? draft.items.map(item => ({ exerciseId: item.exerciseId, catalogVideoId: item.catalogVideoId })) : [],
      })).sections);
      setWorkoutForm(null); setNotice('Đã lưu bài.');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function toggleWorkout(section: AdminSection, workout: AdminWorkout) {
    const next = workoutDraft(section.id, workout);
    await saveWorkout(next, workout.status === 'published' ? 'draft' : 'published');
  }
  async function destroy() {
    if (!remove) return;
    setBusy(true); setError('');
    try {
      setSections((await adminRequest<{ sections: AdminSection[] }>(remove.kind === 'section' ? 'sections/delete' : 'workouts/delete', { id: remove.id })).sections);
      setRemove(null); setSectionForm(null); setWorkoutForm(null);
      setNotice(remove.kind === 'section' ? 'Đã xóa nhóm.' : 'Đã xóa bài.');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="ds-cms hc-board">
    <div className="ds-section-head"><div><span className="ds-eyebrow">{tr("Trang Workouts")}</span><h1>{tr("Thêm Component")}</h1><p className="ds-support">{tr("Sửa nhóm và bài đúng như trang Workouts. Today dùng ảnh riêng của nhóm.")}</p></div></div>
    <div className="ds-segmented" role="radiogroup" aria-label={tr("Nơi tập")}>{(['home', 'gym'] as const).map(item => <button key={item} type="button" role="radio" aria-checked={place === item} className={place === item ? 'on' : ''} onClick={() => { setPlace(item); setMuscleFilter(''); }}>{item === 'home' ? <Home size={16} aria-hidden="true"/> : <Dumbbell size={16} aria-hidden="true"/>}{tr(item === 'home' ? 'Nhà' : 'Phòng tập')}</button>)}</div>
    <div className="ds-cms-groups" role="group" aria-label={tr("Nhóm cơ")}>
      <button type="button" aria-pressed={!muscleFilter} className={!muscleFilter ? 'on' : ''} onClick={() => setMuscleFilter('')} >{tr("Tất cả")}<span>{ordered.length}</span></button>
      {[...FILTER_MUSCLES, ...FILTER_SPECIAL].map(key => {
        const n = muscleCount(key);
        const label = key === 'legs' ? 'Chân · mông' : FILTER_LABEL[key];
        return <button key={key} type="button" aria-pressed={muscleFilter === key} className={`${muscleFilter === key ? 'on' : ''} ${n === 0 ? 'empty' : ''}`} onClick={() => setMuscleFilter(key)}>{tr(label)}<span>{n}</span></button>;
      })}
      {customFilters.map(group => {
        const key = `group:${group.slug}`;
        const n = muscleCount(key);
        return <button key={group.id} type="button" aria-pressed={muscleFilter === key} className={`${muscleFilter === key ? 'on' : ''} ${n === 0 ? 'empty' : ''} ${group.status === 'hidden' ? 'is-hidden' : ''}`} onClick={() => setMuscleFilter(key)}>{groupTitle(group, locale)}{group.status === 'hidden' ? ` · ${tr("Đã ẩn")}` : ''}<span>{n}</span></button>;
      })}
    </div>
    <div className="hc-toolbar">
      <label className="ds-search"><Search size={18}/><input type="search" aria-label={tr("Tìm nhóm hoặc bài")} placeholder={tr("Tìm nhóm hoặc bài")} value={query} onChange={e => setQuery(e.target.value)}/></label>
      <button type="button" className="ds-btn ds-btn-primary" disabled={!sections} onClick={() => { setError(''); setNotice(''); setSectionForm(sectionDraft()); }}><Plus size={18}/>{tr("Thêm nhóm")}</button>
    </div>
    {notice && <p className="ds-cms-success" role="status"><Check size={18}/>{tr(notice)}</p>}
    {error && !sectionForm && !workoutForm && !remove && <div className="ds-empty" role="alert">{tr(error)}<button className="ds-link" onClick={() => void load()}>{tr("Thử lại")}</button></div>}
    {!sections && !error ? <p role="status">{tr("Đang tải nhóm…")}</p> : shown.map(section => {
      const hidden = section.status !== 'published';
      const sorted = [...section.workouts].sort((a, b) => a.position - b.position);
      const workouts = drag?.sectionId === section.id ? drag.ids.flatMap(id => { const workout = sorted.find(item => item.id === id); return workout ? [workout] : []; }) : sorted;
      return <section key={section.id} className={`hc-sec ${hidden ? 'is-hidden' : ''}`}>
        <header className="hc-sec-hd">
          <div><h2>{section.titleEn}</h2><small>{section.titleMy}</small></div>
          <span className="ds-cms-place-tags">
            {(section.muscles ?? []).map(key => <em key={key} className="grp">{muscleLabel(key)}</em>)}
            {section.showOnToday && <em>{tr("Hiện trong Today")}</em>}
            {hidden && <em>{tr("Đã ẩn")}</em>}
          </span>
          <button type="button" className="ds-btn ds-btn-secondary" onClick={() => { setError(''); setSectionForm(sectionDraft(section)); }}>{tr("Sửa")}</button>
          <button type="button" className="ds-icon-action" aria-label={tr("Đưa lên")} disabled={busy || filterLocked || ordered[0]?.id === section.id} onClick={() => void moveSection(section.id, -1)}><ChevronUp size={18}/></button>
          <button type="button" className="ds-icon-action" aria-label={tr("Đưa xuống")} disabled={busy || filterLocked || ordered[ordered.length - 1]?.id === section.id} onClick={() => void moveSection(section.id, 1)}><ChevronDown size={18}/></button>
        </header>
        <div className="hc-wk-row">{workouts.map(workout => <div key={workout.id} className={`hc-wk ${drag?.sectionId === section.id && drag.id === workout.id ? 'is-dragging' : ''}`} data-workout={workout.id}>
          <button type="button" className={`mf-qc ${workout.status === 'draft' ? 'is-hidden' : ''}`} onPointerDown={event => grip(event, section, workout.id)} onClick={() => { if (dragged.current) { dragged.current = false; return; } setError(''); setWorkoutForm(workoutDraft(section.id, workout)); }}>
            <i className="mf-qc-img" style={{ backgroundImage: workout.imageUrl ? `url(${workout.imageUrl})` : undefined, backgroundPosition: workout.imagePos }} aria-hidden="true"/>
            <span className="mf-qc-chips"><span><Clock size={12} aria-hidden="true"/>{workout.minutes} {tr("Phút")}</span><span>{tr("{0} bài tập").replaceAll('{0}', String(workoutExerciseChipCount(workout)))}</span></span>
            <span className="mf-qc-tx"><strong>{workout.titleEn}</strong></span>
            {!!workout.muscles?.length && <span className="ds-cms-place-tags hc-wk-muscles">{workout.muscles.map(key => <em key={key} className="grp">{muscleLabel(key)}</em>)}</span>}
          </button>
          <div className="hc-wk-bar">
            <button type="button" onClick={() => { setError(''); setWorkoutForm(workoutDraft(section.id, workout)); }}>{tr("Sửa")}</button>
            <button type="button" disabled={busy} onClick={() => void toggleWorkout(section, workout)}>{tr(workout.status === 'published' ? 'Ẩn' : 'Hiện')}</button>
            {!workout.seed && <button type="button" className="hc-delete" disabled={busy} onClick={() => { setError(''); setRemove({ kind: 'workout', id: workout.id, title: workout.titleEn }); }}>{tr("Xoá")}</button>}
          </div>
        </div>)}
        <button type="button" className="mf-qc hc-add-card" onClick={() => { setError(''); setWorkoutForm(workoutDraft(section.id)); }}><Plus size={28} aria-hidden="true"/><span>{tr("Thêm bài")}</span></button>
        </div>
      </section>;
    })}
    {sections && !shown.length && <div className="ds-empty"><h2>{tr(needle ? 'Không có nhóm phù hợp' : muscleFilter ? 'Chưa có nhóm bài với nhóm cơ này' : 'Chưa có nhóm')}</h2>{muscleFilter && !needle && <button type="button" className="ds-link" onClick={() => setMuscleFilter('')}>{tr("Bỏ bộ lọc")}</button>}</div>}
    {sectionForm && <SectionForm key={sectionForm.id ?? 'new-section'} draft={sectionForm} groups={groups} busy={busy} error={error} onError={setError} onClose={() => { if (!busy) { setSectionForm(null); setError(''); } }} onSave={(draft, status) => void saveSection(draft, status)} onDelete={() => sectionForm.id && setRemove({ kind: 'section', id: sectionForm.id, title: sectionForm.titleEn })}/>}
    {workoutForm && <WorkoutForm key={`${workoutForm.id ?? 'new-workout'}-${workoutForm.showPicker}`} draft={workoutForm} videos={videos} groups={groups} section={sections?.find(row => row.id === workoutForm.sectionId) ?? null} busy={busy} error={error} onError={setError} onClose={() => { if (!busy) { setWorkoutForm(null); setError(''); } }} onSave={(draft, status) => void saveWorkout(draft, status)} onDelete={() => workoutForm.id && setRemove({ kind: 'workout', id: workoutForm.id, title: workoutForm.titleEn })}/>}
    {remove && <Modal title={tr(remove.kind === 'section' ? 'Xóa nhóm này?' : 'Xóa bài này?')} close={() => { if (!busy) { setRemove(null); setError(''); } }}><div className="ds-cms-form"><p><strong>{remove.title}</strong></p><p>{tr(remove.kind === 'section' ? 'Nhóm và các bài của nó sẽ bị xóa khỏi CMS, không khôi phục được.' : 'Bài này sẽ bị xóa khỏi CMS, không khôi phục được.')}</p>{error && <p className="ds-error" role="alert">{tr(error)}</p>}<div className="ds-cms-actions"><button type="button" className="ds-btn ds-btn-primary" disabled={busy} onClick={() => void destroy()}>{tr("Xoá")}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setRemove(null)}>{tr("Huỷ")}</button></div></div></Modal>}
  </section>;
}
