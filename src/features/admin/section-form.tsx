'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useState, type FormEvent, type MouseEvent } from 'react';
import { Upload } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { GYM_BANNERS, HOME_BANNERS } from '@/features/home/workout-catalog';
import { GroupFields, groupTitle, type CatalogGroup } from './catalog-group-ui';
import { posOf, uploadCmsImage, type AdminSection } from './section-types';

const FOCUSES = [...new Set([...HOME_BANNERS, ...GYM_BANNERS].map(banner => banner.focus))];
const FOCUS_VI: Record<string, string> = {
  stretch: 'Giãn cơ', all: 'Toàn thân', push: 'Đẩy', pull: 'Kéo', chest: 'Ngực', back: 'Lưng', shoulders: 'Vai',
  arms: 'Tay', legs: 'Chân', core: 'Bụng', cardio: 'Cardio', upperCore: 'Thân trên và bụng',
};

export type SectionDraft = {
  id?: string; titleEn: string; titleMy: string; imageUrl: string; x: number; y: number;
  focus: string; showOnToday: boolean; showOnWorkouts: boolean; seed: boolean; todayRank: number;
};

export function sectionDraft(section: AdminSection | undefined, todayRank: number): SectionDraft {
  const pos = posOf(section?.todayImagePos ?? '');
  return section ? {
    id: section.id, titleEn: section.titleEn, titleMy: section.titleMy, imageUrl: section.todayImageUrl,
    x: pos.x, y: pos.y, focus: section.focus ?? '', showOnToday: section.showOnToday, showOnWorkouts: section.showOnWorkouts,
    seed: section.seed, todayRank,
  } : { titleEn: '', titleMy: '', imageUrl: '', x: 50, y: 40, focus: '', showOnToday: false, showOnWorkouts: true, seed: false, todayRank };
}

export function SectionForm({ draft, groups, placeCount, busy, error, onClose, onError, onSave, onDelete, onGroups }: {
  draft: SectionDraft; groups: CatalogGroup[]; placeCount: number; busy: boolean; error: string;
  onClose: () => void; onError: (message: string) => void; onSave: (draft: SectionDraft, status: 'draft' | 'published') => void; onDelete: () => void; onGroups: (groups: CatalogGroup[]) => void;
}) {
  const { tr, locale } = useCmsLanguage();
  const [form, setForm] = useState(draft);
  const [addingGroup, setAddingGroup] = useState(false);
  const [uploading, setUploading] = useState(false);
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
  function submit(event: FormEvent) { event.preventDefault(); }
  return <Modal title={tr(form.id ? 'Sửa nhóm' : 'Thêm nhóm')} close={() => { if (!busy && !uploading) onClose(); }}>
    <form className="ds-cms-form hc-card-form" onSubmit={submit}>
      <button type="button" className="hc-focal" onClick={point} aria-label={tr("Bấm lên ảnh để chọn điểm lấy nét")}>
        <i style={{ backgroundImage: form.imageUrl ? `url(${form.imageUrl})` : undefined, backgroundPosition: `${form.x}% ${form.y}%` }}/>
        <strong>{form.titleEn || tr("Ảnh Today")}</strong>
      </button>
      <label>{tr("Tiêu đề tiếng Anh")}<input required maxLength={120} value={form.titleEn} onChange={e => setForm({ ...form, titleEn: e.target.value })}/></label>
      <label>{tr("Tiêu đề tiếng Myanmar")}<input required maxLength={120} value={form.titleMy} onChange={e => setForm({ ...form, titleMy: e.target.value })}/></label>
      <div className="ds-upload-row"><label className="ds-file"><Upload size={20}/>{tr(uploading ? 'Đang tải lên…' : 'Tải ảnh Today')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={e => void upload(e.target.files?.[0])}/></label><small>{tr("Ảnh Today khác ảnh từng bài. JPG, PNG hoặc WebP.")}</small></div>
      <label>{tr("Điểm lấy nét ngang")}<input type="range" min={0} max={100} value={form.x} onChange={e => setForm({ ...form, x: Number(e.target.value) })}/></label>
      <label>{tr("Điểm lấy nét dọc")}<input type="range" min={0} max={100} value={form.y} onChange={e => setForm({ ...form, y: Number(e.target.value) })}/></label>
      <label className="ds-check"><input type="checkbox" checked={form.showOnToday} onChange={e => setForm({ ...form, showOnToday: e.target.checked })}/>{tr("Hiện trên Today")}</label>
      <label className="ds-check"><input type="checkbox" checked={form.showOnWorkouts} onChange={e => setForm({ ...form, showOnWorkouts: e.target.checked })}/>{tr("Hiện trên Workouts")}</label>
      <label>{tr("Nhóm cơ")}<select required={!form.id} value={form.focus} onChange={e => { if (e.target.value === '__add__') { setAddingGroup(true); return; } setAddingGroup(false); setForm({ ...form, focus: e.target.value }); }}><option value="">{tr("Chọn nhóm cơ")}</option>{FOCUSES.map(focus => <option key={focus} value={focus}>{tr(FOCUS_VI[focus] ?? focus)}</option>)}{groups.filter(group => group.status === 'published' || `group:${group.slug}` === form.focus).map(group => <option key={group.id} value={`group:${group.slug}`}>{groupTitle(group, locale)}{group.status === 'hidden' ? ` · ${tr("Đã ẩn")}` : ''}</option>)}<option value="__add__">{tr("+ Thêm nhóm mới")}</option></select></label>
      {addingGroup && <GroupFields onDone={(next, slug) => { onGroups(next); setAddingGroup(false); setForm(current => ({ ...current, focus: `group:${slug}` })); }}/>}
      <label>{tr("Thứ tự Today")}<input type="number" min={1} max={Math.max(1, placeCount)} value={form.todayRank} onChange={e => setForm({ ...form, todayRank: Number(e.target.value) || 1 })}/></label>
      {form.seed && <p className="ds-support">{tr("Nhóm gốc chỉ được ẩn, không xóa.")}</p>}
      {!form.seed && form.id && <button type="button" className="ds-link" disabled={busy} onClick={onDelete}>{tr("Xóa nhóm")}</button>}
      <div className="ds-cms-actions">
        {error && <p role="alert" className="ds-error">{tr(error)}</p>}
        <button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading} onClick={onClose}>{tr("Huỷ")}</button>
        <button type="button" className="ds-btn ds-btn-secondary" disabled={busy || uploading} onClick={() => onSave(form, 'draft')}>{tr(busy ? 'Đang lưu…' : 'Lưu nháp')}</button>
        <button type="button" className="ds-btn ds-btn-primary" disabled={busy || uploading} onClick={() => onSave(form, 'published')}>{tr("Lưu và xuất bản")}</button>
      </div>
    </form>
  </Modal>;
}
