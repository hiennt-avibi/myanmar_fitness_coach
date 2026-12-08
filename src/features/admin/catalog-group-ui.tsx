'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useState } from 'react';

export type CatalogGroup = {
  id: string; slug: string; sortOrder: number; status: 'published' | 'hidden';
  titleVi: string; titleEn: string; titleMy: string;
};

const KNOWN: Record<string, string> = {
  SLUG_RESERVED: 'Không dùng được tên nhóm hệ thống.',
  SLUG_TAKEN: 'Nhóm này đã có.',
  SLUG_REQUIRED: 'Tên nhóm chưa hợp lệ.',
  SLUG_LOCKED: 'Không lưu được. Kiểm tra nội dung và thử lại.',
  GROUP_ON_CARD: 'Nhóm đang được thẻ dùng. Chỉ có thể ẩn.',
  GROUP_UNKNOWN: 'Nhóm này không còn.',
  NOT_FOUND: 'Nhóm này không còn.',
};

type GroupError = { key: string; count?: number };
type GroupResult = { ok: true; groups: CatalogGroup[] } | ({ ok: false } & GroupError);

export function slugFromName(name: string) {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
}

export function groupTitle(group: CatalogGroup, locale: string) {
  if (locale === 'en') return group.titleEn;
  if (locale === 'my-MM') return group.titleMy;
  return group.titleVi || group.titleEn;
}

export async function loadGroups(): Promise<CatalogGroup[]> {
  const response = await fetch('/api/admin/groups', { cache: 'no-store' });
  if (!response.ok) return [];
  const body = await response.json() as { groups?: CatalogGroup[] };
  return Array.isArray(body.groups) ? body.groups : [];
}

async function postGroup(route: string, data: unknown): Promise<GroupResult> {
  const response = await fetch(`/api/admin/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), cache: 'no-store' });
  const body = await response.json().catch(() => ({})) as { error?: string; count?: number; groups?: CatalogGroup[] };
  if (!response.ok) {
    if (body.error === 'GROUP_IN_USE') return { ok: false, key: 'Nhóm đang có {0} bài tập', count: Number(body.count) || 0 };
    return { ok: false, key: KNOWN[body.error ?? ''] ?? 'Không lưu được. Kiểm tra nội dung và thử lại.' };
  }
  return { ok: true, groups: body.groups ?? [] };
}

function GroupErrorText({ error }: { error: GroupError | null }) {
  const { tr } = useCmsLanguage();
  if (!error) return null;
  return <p className="ds-error" role="alert">{tr(error.key).replaceAll('{0}', String(error.count ?? 0))}</p>;
}

/** English name, Myanmar name, and the button that creates a published group. */
export function GroupFields({ onDone }: { onDone: (groups: CatalogGroup[], slug: string) => void }) {
  const { tr } = useCmsLanguage();
  const [titleEn, setTitleEn] = useState(''), [titleMy, setTitleMy] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState<GroupError | null>(null);
  async function add() {
    const slug = slugFromName(titleEn);
    if (!slug) { setError({ key: 'Tên nhóm chưa hợp lệ.' }); return; }
    setBusy(true); setError(null);
    const result = await postGroup('groups/save', { slug, titleVi: titleEn.trim(), titleEn: titleEn.trim(), titleMy: titleMy.trim(), status: 'published' });
    setBusy(false);
    if (!result.ok) { setError(result); return; }
    setTitleEn(''); setTitleMy('');
    onDone(result.groups, slug);
  }
  return <div className="hc-group-add">
    <label>{tr("Tên nhóm tiếng Anh")}<input maxLength={40} value={titleEn} onChange={e => setTitleEn(e.target.value)}/></label>
    <label>{tr("Tên nhóm tiếng Myanmar")}<input maxLength={40} value={titleMy} onChange={e => setTitleMy(e.target.value)}/></label>
    <GroupErrorText error={error}/>
    <button type="button" className="ds-btn ds-btn-secondary" disabled={busy || !titleEn.trim() || !titleMy.trim()} onClick={() => void add()}>{tr(busy ? 'Đang lưu…' : 'Thêm nhóm')}</button>
  </div>;
}

/** The add block plus rename, hide, and delete for every custom group. */
export function GroupManager({ groups, onChange }: { groups: CatalogGroup[]; onChange: (groups: CatalogGroup[]) => void }) {
  const { tr, locale } = useCmsLanguage();
  const [drafts, setDrafts] = useState<Record<string, { titleEn: string; titleMy: string }>>({});
  const [busy, setBusy] = useState(false), [error, setError] = useState<GroupError | null>(null);
  const draftOf = (group: CatalogGroup) => drafts[group.id] ?? { titleEn: group.titleEn, titleMy: group.titleMy };
  async function run(task: () => Promise<GroupResult>) {
    setBusy(true); setError(null);
    const result = await task();
    setBusy(false);
    if (!result.ok) { setError(result); return; }
    setDrafts({});
    onChange(result.groups);
  }
  return <div className="hc-group-panel">
    <GroupFields onDone={next => { setDrafts({}); onChange(next); }}/>
    <div className="hc-group-list">{groups.map(group => {
      const draft = draftOf(group);
      return <div key={group.id} className={`hc-group-row${group.status === 'hidden' ? ' is-hidden' : ''}`}>
        <strong>{groupTitle(group, locale)}{group.status === 'hidden' ? ` · ${tr('Đã ẩn')}` : ''}</strong>
        <label>{tr("Tên nhóm tiếng Anh")}<input maxLength={40} value={draft.titleEn} onChange={e => setDrafts(s => ({ ...s, [group.id]: { ...draft, titleEn: e.target.value } }))}/></label>
        <label>{tr("Tên nhóm tiếng Myanmar")}<input maxLength={40} value={draft.titleMy} onChange={e => setDrafts(s => ({ ...s, [group.id]: { ...draft, titleMy: e.target.value } }))}/></label>
        <div className="hc-group-actions">
          <button type="button" className="ds-btn ds-btn-secondary" disabled={busy || !draft.titleEn.trim() || !draft.titleMy.trim()} onClick={() => void run(() => postGroup('groups/save', { id: group.id, titleVi: group.titleVi, titleEn: draft.titleEn.trim(), titleMy: draft.titleMy.trim(), status: group.status }))}>{tr("Lưu tên")}</button>
          <button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => void run(() => postGroup('groups/save', { id: group.id, titleVi: group.titleVi, titleEn: group.titleEn, titleMy: group.titleMy, status: group.status === 'hidden' ? 'published' : 'hidden' }))}>{tr(group.status === 'hidden' ? 'Hiện nhóm' : 'Ẩn nhóm')}</button>
          <button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => void run(() => postGroup('groups/delete', { id: group.id }))}>{tr("Xóa nhóm")}</button>
        </div>
      </div>;
    })}</div>
    <GroupErrorText error={error}/>
  </div>;
}
