'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useState, type FormEvent, type MouseEvent } from 'react';
import { Upload } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { GroupFields, groupTitle, type CatalogGroup } from './catalog-group-ui';
import { posOf, uploadCmsImage, type AdminSection } from './section-types';

const MUSCLE_KEYS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core', 'abs'] as const;
const SPECIAL_KEYS = ['all', 'stretch', 'cardio'] as const;
const MUSCLE_LABEL: Record<(typeof MUSCLE_KEYS)[number], string> = {
  chest: 'Ngực', back: 'Lưng', shoulders: 'Vai', arms: 'Tay', legs: 'Chân', glutes: 'Mông',
  core: 'Bụng', abs: 'Core',
};
const SPECIAL_LABEL: Record<(typeof SPECIAL_KEYS)[number], string> = {
  all: 'Toàn thân', stretch: 'Giãn cơ', cardio: 'Cardio',
};
const MAX_MUSCLES = 5;
const isBuiltinSpecial = (key: string) => (SPECIAL_KEYS as readonly string[]).includes(key);
const isExclusive = (key: string) => isBuiltinSpecial(key) || key.startsWith('group:');

export type SectionDraft = {
  id?: string; titleEn: string; titleMy: string; imageUrl: string; x: number; y: number;
  muscles: string[]; showOnToday: boolean; showOnWorkouts: boolean; seed: boolean;
};

export function sectionDraft(section?: AdminSection): SectionDraft {
  const pos = posOf(section?.todayImagePos ?? '');
  const muscles = section?.muscles?.length ? [...section.muscles] : [];
  return section ? {
    id: section.id, titleEn: section.titleEn, titleMy: section.titleMy, imageUrl: section.todayImageUrl,
    x: pos.x, y: pos.y, muscles, showOnToday: section.showOnToday, showOnWorkouts: true,
    seed: section.seed,
  } : { titleEn: '', titleMy: '', imageUrl: '', x: 50, y: 40, muscles: [], showOnToday: false, showOnWorkouts: true, seed: false };
}

export function SectionForm({ draft, groups, busy, error, onClose, onError, onSave, onDelete, onGroups }: {
  draft: SectionDraft; groups: CatalogGroup[]; busy: boolean; error: string;
  onClose: () => void; onError: (message: string) => void; onSave: (draft: SectionDraft, status: 'draft' | 'published') => void; onDelete: () => void; onGroups: (groups: CatalogGroup[]) => void;
}) {
  const { tr, locale } = useCmsLanguage();
  const [form, setForm] = useState(draft);
  const [addingGroup, setAddingGroup] = useState(false);
  const [uploading, setUploading] = useState(false);
  const specialOn = form.muscles.length === 1 && isExclusive(form.muscles[0]);
  const atCap = form.muscles.length >= MAX_MUSCLES;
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
  function pickMuscle(key: string) {
    setAddingGroup(false);
    setForm(current => {
      if (current.muscles.includes(key)) return { ...current, muscles: current.muscles.filter(item => item !== key) };
      if (current.muscles.length === 1 && isExclusive(current.muscles[0])) return { ...current, muscles: [key] };
      if (current.muscles.length >= MAX_MUSCLES) return current;
      return { ...current, muscles: [...current.muscles, key] };
    });
  }
  /** Built-in specials and custom groups are exclusive; tap again to clear. */
  function pickExclusive(key: string) {
    setAddingGroup(false);
    setForm(current => ({ ...current, muscles: current.muscles.length === 1 && current.muscles[0] === key ? [] : [key] }));
  }
  function submit(event: FormEvent) { event.preventDefault(); }
  function save(status: 'draft' | 'published') {
    if (!form.muscles.length) { onError('Hãy chọn nhóm cơ.'); return; }
    onSave(form, status);
  }
  const customRank = (slug: string) => (slug === 'yoga' ? 0 : slug === 'pilates' ? 1 : 10);
  const custom = groups
    .filter(group => group.status === 'published' || form.muscles.includes(`group:${group.slug}`))
    .sort((a, b) => customRank(a.slug) - customRank(b.slug) || a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
  return <Modal title={tr(form.id ? 'Sửa nhóm' : 'Thêm nhóm')} close={() => { if (!busy && !uploading) onClose(); }}>
    <form className="ds-cms-form hc-card-form" onSubmit={submit}>
      <div className="hc-focal-slot">
        <button type="button" className="hc-focal" onClick={point} aria-label={tr("Bấm lên ảnh để chọn điểm lấy nét")}>
          <i style={{ backgroundImage: form.imageUrl ? `url(${form.imageUrl})` : undefined, backgroundPosition: `${form.x}% ${form.y}%` }}/>
          <strong>{form.titleEn || tr("Ảnh Today")}</strong>
        </button>
      </div>
      <label>{tr("Tiêu đề tiếng Anh")}<input required maxLength={120} value={form.titleEn} onChange={e => setForm({ ...form, titleEn: e.target.value })}/></label>
      <label>{tr("Tiêu đề tiếng Myanmar")}<input required maxLength={120} value={form.titleMy} onChange={e => setForm({ ...form, titleMy: e.target.value })}/></label>
      <div className="ds-upload-row"><label className="ds-file"><Upload size={20}/>{tr(uploading ? 'Đang tải lên…' : 'Tải ảnh Today')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0])}/></label><small>{tr("Ảnh Today khác ảnh từng bài. JPG, PNG hoặc WebP.")}</small></div>
      <label className="hc-range"><span>{tr("Điểm lấy nét ngang")}</span><input type="range" min={0} max={100} value={form.x} onChange={e => setForm({ ...form, x: Number(e.target.value) })}/></label>
      <label className="hc-range"><span>{tr("Điểm lấy nét dọc")}</span><input type="range" min={0} max={100} value={form.y} onChange={e => setForm({ ...form, y: Number(e.target.value) })}/></label>
      <label className="ds-check hc-today-toggle"><input type="checkbox" checked={form.showOnToday} onChange={e => setForm({ ...form, showOnToday: e.target.checked })}/>{tr("Hiện trong Today")}</label>
      <fieldset className="ds-metadata-tags"><legend>{tr("Nhóm cơ")}</legend>
        {MUSCLE_KEYS.map(key => {
          const on = form.muscles.includes(key);
          return <label key={key} className="ds-check"><input type="checkbox" checked={on} disabled={specialOn || (!on && atCap)} onChange={() => pickMuscle(key)}/>{tr(MUSCLE_LABEL[key])}</label>;
        })}
        {atCap && !specialOn && <small className="ds-support">{tr("Tối đa 5 nhóm")}</small>}
        {!form.muscles.length && <small className="ds-error">{tr("Hãy chọn nhóm cơ.")}</small>}
      </fieldset>
      <fieldset className="ds-metadata-tags ds-choice-row"><legend>{tr("Loại đặc biệt")}</legend>
        {SPECIAL_KEYS.map(key => {
          const on = form.muscles.length === 1 && form.muscles[0] === key;
          return <button key={key} type="button" className={`ds-chip-toggle${on ? ' on' : ''}`} aria-pressed={on} disabled={busy} onClick={() => pickExclusive(key)}>{tr(SPECIAL_LABEL[key])}</button>;
        })}
        {custom.map(group => {
          const key = `group:${group.slug}`;
          const on = form.muscles.length === 1 && form.muscles[0] === key;
          return <button key={group.id} type="button" className={`ds-chip-toggle${on ? ' on' : ''}${group.status === 'hidden' ? ' is-hidden' : ''}`} aria-pressed={on} disabled={busy} onClick={() => pickExclusive(key)}>{groupTitle(group, locale)}{group.status === 'hidden' ? ` · ${tr("Đã ẩn")}` : ''}</button>;
        })}
        <button type="button" className="ds-link" disabled={busy || specialOn || (!addingGroup && atCap && !form.muscles.some(key => key.startsWith('group:')))} onClick={() => setAddingGroup(true)}>{tr("+ Thêm nhóm mới")}</button>
      </fieldset>
      {addingGroup && !specialOn && <GroupFields onDone={(next, slug) => {
        onGroups(next); setAddingGroup(false);
        setForm(current => {
          const key = `group:${slug}`;
          if (current.muscles.length === 1 && current.muscles[0] === key) return current;
          return { ...current, muscles: [key] };
        });
      }}/>}
      {form.seed && <p className="ds-support">{tr("Nhóm gốc chỉ được ẩn, không xóa.")}</p>}
      {!form.seed && form.id && <button type="button" className="ds-link" disabled={busy} onClick={onDelete}>{tr("Xóa nhóm")}</button>}
      <div className="ds-cms-actions">
        {error && <p role="alert" className="ds-error">{tr(error)}</p>}
        <button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading} onClick={onClose}>{tr("Huỷ")}</button>
        <button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading || !form.muscles.length} onClick={() => save('draft')}>{tr(busy ? 'Đang lưu…' : 'Lưu nháp')}</button>
        <button type="button" className="ds-btn ds-btn-primary" disabled={busy || uploading || !form.muscles.length} onClick={() => save('published')}>{tr("Lưu và xuất bản")}</button>
      </div>
    </form>
  </Modal>;
}
