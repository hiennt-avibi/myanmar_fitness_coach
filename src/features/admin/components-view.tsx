'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Clock, Dumbbell, Home, MoreHorizontal, Plus, Search } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { loadGroups, type CatalogGroup } from './catalog-group-ui';
import { SectionForm, sectionDraft, type SectionDraft } from './section-form';
import { WorkoutForm, workoutDraft, type WorkoutDraft } from './workout-form';
import { adminRequest, type AdminSection, type AdminWorkout, type LibraryVideo, type Place } from './section-types';

type RemoveTarget = { kind: 'section' | 'workout'; id: string; title: string };

function byWorkouts(rows: AdminSection[]) {
  return [...rows].sort((a, b) => a.workoutsOrder - b.workoutsOrder || a.slug.localeCompare(b.slug));
}
function byToday(rows: AdminSection[]) {
  return [...rows].sort((a, b) => a.todayOrder - b.todayOrder || a.slug.localeCompare(b.slug));
}

export function ComponentsView() {
  const { tr } = useCmsLanguage();
  const [place, setPlace] = useState<Place>('home');
  const [sections, setSections] = useState<AdminSection[] | null>(null);
  const [groups, setGroups] = useState<CatalogGroup[]>([]);
  const [videos, setVideos] = useState<LibraryVideo[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [sectionForm, setSectionForm] = useState<SectionDraft | null>(null);
  const [workoutForm, setWorkoutForm] = useState<WorkoutDraft | null>(null);
  const [remove, setRemove] = useState<RemoveTarget | null>(null);
  const [menu, setMenu] = useState('');
  const [preview, setPreview] = useState(false);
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
  const shown = ordered.filter(section => !needle || `${section.titleEn} ${section.titleMy} ${section.workouts.map(workout => `${workout.titleEn} ${workout.titleMy}`).join(' ')}`.toLocaleLowerCase().includes(needle));
  async function reorder(workoutsOrder: string[], todayOrder: string[]) {
    setBusy(true); setError('');
    try { setSections((await adminRequest<{ sections: AdminSection[] }>('sections/reorder', { place, workoutsOrder, todayOrder })).sections); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function moveSection(id: string, dir: -1 | 1) {
    const index = ordered.findIndex(section => section.id === id), next = index + dir;
    if (index < 0 || next < 0 || next >= ordered.length || busy || needle) return;
    const ids = ordered.map(section => section.id);
    const [item] = ids.splice(index, 1);
    ids.splice(next, 0, item);
    await reorder(ids, byToday(ordered).map(section => section.id));
  }
  async function moveWorkout(section: AdminSection, id: string, dir: -1 | 1) {
    const ids = [...section.workouts].sort((a, b) => a.position - b.position).map(workout => workout.id);
    const index = ids.indexOf(id), next = index + dir;
    if (index < 0 || next < 0 || next >= ids.length || busy) return;
    const [item] = ids.splice(index, 1);
    ids.splice(next, 0, item);
    setBusy(true); setError('');
    try { setSections((await adminRequest<{ sections: AdminSection[] }>('workouts/reorder', { sectionId: section.id, ids })).sections); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function saveSection(draft: SectionDraft, status: 'draft' | 'published') {
    if (!draft.focus || (draft.showOnToday && !draft.imageUrl)) { setError('Không lưu được. Kiểm tra nội dung và thử lại.'); return; }
    setBusy(true); setError('');
    const before = new Set((sections ?? []).map(section => section.id));
    try {
      const saved = await adminRequest<{ sections: AdminSection[] }>('sections/save', {
        ...(draft.id ? { id: draft.id } : {}), titleEn: draft.titleEn, titleMy: draft.titleMy,
        todayImageUrl: draft.imageUrl || null, todayImagePos: `${draft.x}% ${draft.y}%`, focus: draft.focus,
        showOnToday: draft.showOnToday, showOnWorkouts: draft.showOnWorkouts, status, place,
      });
      const id = draft.id ?? saved.sections.find(section => !before.has(section.id))?.id;
      let rows = saved.sections;
      if (id) {
        const today = byToday(rows);
        const from = today.findIndex(section => section.id === id);
        const to = Math.min(today.length - 1, Math.max(0, draft.todayRank - 1));
        if (from >= 0 && from !== to) {
          const next = [...today];
          const [item] = next.splice(from, 1);
          next.splice(to, 0, item);
          rows = (await adminRequest<{ sections: AdminSection[] }>('sections/reorder', { place, workoutsOrder: byWorkouts(rows).map(section => section.id), todayOrder: next.map(section => section.id) })).sections;
        }
      }
      setSections(rows); setSectionForm(null); setNotice(status === 'draft' && draft.seed ? 'Đã ẩn nhóm. Nhóm gốc vẫn còn trong CMS.' : 'Đã lưu nhóm.');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function saveWorkout(draft: WorkoutDraft, status: 'draft' | 'published') {
    setBusy(true); setError('');
    try {
      setSections((await adminRequest<{ sections: AdminSection[] }>('workouts/save', {
        ...(draft.id ? { id: draft.id } : {}), sectionId: draft.sectionId, titleEn: draft.titleEn, titleMy: draft.titleMy,
        imageUrl: draft.imageUrl, imagePos: `${draft.x}% ${draft.y}%`, minutes: draft.minutes, mode: draft.mode, status,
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
  const visible = (sections ?? []).filter(section => section.status === 'published' && section.showOnWorkouts);
  return <section className="ds-cms hc-board">
    <div className="ds-section-head"><div><span className="ds-eyebrow">{tr("Trang Workouts")}</span><h1>{tr("Thêm Component")}</h1><p className="ds-support">{tr("Sửa nhóm và bài đúng như trang Workouts. Today dùng ảnh riêng của nhóm.")}</p></div></div>
    <div className="ds-segmented" role="radiogroup" aria-label={tr("Nơi tập")}>{(['home', 'gym'] as const).map(item => <button key={item} type="button" role="radio" aria-checked={place === item} className={place === item ? 'on' : ''} onClick={() => setPlace(item)}>{item === 'home' ? <Home size={16} aria-hidden="true"/> : <Dumbbell size={16} aria-hidden="true"/>}{tr(item === 'home' ? 'Nhà' : 'Phòng tập')}</button>)}</div>
    <div className="hc-toolbar">
      <label className="ds-search"><Search size={18}/><input type="search" aria-label={tr("Tìm nhóm hoặc bài")} placeholder={tr("Tìm nhóm hoặc bài")} value={query} onChange={e => setQuery(e.target.value)}/></label>
      <button type="button" className="ds-btn ds-btn-secondary" disabled={!sections} onClick={() => { setError(''); setNotice(''); setPreview(true); }}>{tr("Xem như người dùng")}</button>
      <button type="button" className="ds-btn ds-btn-primary" disabled={!sections} onClick={() => { setError(''); setNotice(''); setSectionForm(sectionDraft(undefined, (sections?.length ?? 0) + 1)); }}><Plus size={18}/>{tr("Thêm nhóm")}</button>
    </div>
    {notice && <p className="ds-cms-success" role="status"><Check size={18}/>{tr(notice)}</p>}
    {error && !sectionForm && !workoutForm && !remove && <div className="ds-empty" role="alert">{tr(error)}<button className="ds-link" onClick={() => void load()}>{tr("Thử lại")}</button></div>}
    {!sections && !error ? <p role="status">{tr("Đang tải nhóm…")}</p> : shown.map(section => {
      const hidden = section.status !== 'published';
      const workouts = [...section.workouts].sort((a, b) => a.position - b.position);
      return <section key={section.id} className={`hc-sec ${hidden ? 'is-hidden' : ''}`}>
        <header className="hc-sec-hd">
          <div><h2>{section.titleEn}</h2><small>{section.titleMy}</small></div>
          <span className="ds-cms-place-tags">{section.showOnToday && <em>{tr("Hiện trên Today")}</em>}{section.showOnWorkouts && <em>{tr("Hiện trên Workouts")}</em>}{hidden && <em>{tr("Đã ẩn")}</em>}</span>
          <button type="button" className="ds-btn ds-btn-secondary" onClick={() => { setError(''); setSectionForm(sectionDraft(section, byToday(ordered).findIndex(row => row.id === section.id) + 1)); }}>{tr("Sửa")}</button>
          <button type="button" className="ds-icon-action" aria-label={tr("Đưa lên")} disabled={busy || !!needle || ordered[0]?.id === section.id} onClick={() => void moveSection(section.id, -1)}><ChevronUp size={18}/></button>
          <button type="button" className="ds-icon-action" aria-label={tr("Đưa xuống")} disabled={busy || !!needle || ordered[ordered.length - 1]?.id === section.id} onClick={() => void moveSection(section.id, 1)}><ChevronDown size={18}/></button>
        </header>
        <div className="hc-wk-row">{workouts.map((workout, index) => <div key={workout.id} className="hc-wk">
          <button type="button" className={`mf-qc ${workout.status === 'draft' ? 'is-hidden' : ''}`} onClick={() => { setError(''); setWorkoutForm(workoutDraft(section.id, workout)); }}>
            <i className="mf-qc-img" style={{ backgroundImage: workout.imageUrl ? `url(${workout.imageUrl})` : undefined, backgroundPosition: workout.imagePos }} aria-hidden="true"/>
            <span className="mf-qc-chips"><span><Clock size={12} aria-hidden="true"/>{workout.minutes} {tr("Phút")}</span>{workout.mode === 'curated' && <span>{tr("{0} bài tập").replaceAll('{0}', String(workout.items.length))}</span>}</span>
            <span className="mf-qc-tx"><strong>{workout.titleEn}</strong>{section.titleEn !== workout.titleEn && <small>{section.titleEn}</small>}</span>
          </button>
          <div className="hc-wk-bar">
            <button type="button" onClick={() => { setError(''); setWorkoutForm(workoutDraft(section.id, workout)); }}>{tr("Sửa")}</button>
            <button type="button" onClick={() => { setError(''); setWorkoutForm(workoutDraft(section.id, workout, true)); }}>{tr("Video ({0})").replaceAll('{0}', String(workout.mode === 'curated' ? workout.items.length : 0))}</button>
            <button type="button" aria-label={tr("Đưa lên")} disabled={busy || index === 0} onClick={() => void moveWorkout(section, workout.id, -1)}><ChevronUp size={14}/></button>
            <button type="button" aria-label={tr("Đưa xuống")} disabled={busy || index === workouts.length - 1} onClick={() => void moveWorkout(section, workout.id, 1)}><ChevronDown size={14}/></button>
            <button type="button" aria-pressed={workout.status === 'published'} disabled={busy} onClick={() => void toggleWorkout(section, workout)}>{tr(workout.status === 'published' ? 'Hiện' : 'Ẩn')}</button>
            {!workout.seed && <span className="hc-menu"><button type="button" aria-expanded={menu === workout.id} aria-label={tr("Thêm thao tác")} onClick={() => setMenu(menu === workout.id ? '' : workout.id)}><MoreHorizontal size={16}/></button>{menu === workout.id && <button type="button" onClick={() => { setMenu(''); setError(''); setRemove({ kind: 'workout', id: workout.id, title: workout.titleEn }); }}>{tr("Xóa")}</button>}</span>}
          </div>
        </div>)}
        <button type="button" className="mf-qc hc-add-card" onClick={() => { setError(''); setWorkoutForm(workoutDraft(section.id)); }}><Plus size={28} aria-hidden="true"/><span>{tr("Thêm bài")}</span></button>
        </div>
      </section>;
    })}
    {sections && !shown.length && <div className="ds-empty"><h2>{tr(needle ? 'Không có nhóm phù hợp' : 'Chưa có nhóm')}</h2></div>}
    {sectionForm && <SectionForm key={sectionForm.id ?? 'new-section'} draft={sectionForm} groups={groups} placeCount={sections?.length ?? 1} busy={busy} error={error} onError={setError} onGroups={setGroups} onClose={() => { if (!busy) { setSectionForm(null); setError(''); } }} onSave={(draft, status) => void saveSection(draft, status)} onDelete={() => sectionForm.id && setRemove({ kind: 'section', id: sectionForm.id, title: sectionForm.titleEn })}/>}
    {workoutForm && <WorkoutForm key={`${workoutForm.id ?? 'new-workout'}-${workoutForm.showPicker}`} draft={workoutForm} videos={videos} groups={groups} busy={busy} error={error} onError={setError} onClose={() => { if (!busy) { setWorkoutForm(null); setError(''); } }} onSave={(draft, status) => void saveWorkout(draft, status)} onDelete={() => workoutForm.id && setRemove({ kind: 'workout', id: workoutForm.id, title: workoutForm.titleEn })}/>}
    {remove && <Modal title={tr(remove.kind === 'section' ? 'Xóa nhóm này?' : 'Xóa bài này?')} close={() => { if (!busy) { setRemove(null); setError(''); } }}><div className="ds-cms-form"><p><strong>{remove.title}</strong></p><p>{tr(remove.kind === 'section' ? 'Nhóm và các bài của nó sẽ bị xóa khỏi CMS, không khôi phục được.' : 'Bài này sẽ bị xóa khỏi CMS, không khôi phục được.')}</p>{error && <p className="ds-error" role="alert">{tr(error)}</p>}<div className="ds-cms-actions"><button type="button" className="ds-btn ds-btn-primary" disabled={busy} onClick={() => void destroy()}>{tr("Xoá")}</button><button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => setRemove(null)}>{tr("Huỷ")}</button></div></div></Modal>}
    {preview && <Modal title={tr("Xem như người dùng")} close={() => setPreview(false)}><div className="hc-phone">{visible.map(section => <section key={section.id}><h2>{section.titleEn}</h2><div className="mf-qc-row">{section.workouts.filter(workout => workout.status === 'published').map(workout => <div key={workout.id} className="mf-qc"><i className="mf-qc-img" style={{ backgroundImage: workout.imageUrl ? `url(${workout.imageUrl})` : undefined, backgroundPosition: workout.imagePos }} aria-hidden="true"/><span className="mf-qc-chips"><span><Clock size={12} aria-hidden="true"/>{workout.minutes} {tr("Phút")}</span></span><span className="mf-qc-tx"><strong>{workout.titleEn}</strong></span></div>)}</div></section>)}{!visible.length && <p>{tr("Chưa có nhóm đang hiện.")}</p>}</div><p className="ds-support">{tr("Bản nháp không hiện trong xem trước.")}</p></Modal>}
  </section>;
}
