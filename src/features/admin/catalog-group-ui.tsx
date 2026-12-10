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
  const latin = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
  if (latin) return latin;
  let hash = 0;
  for (const ch of name.trim()) hash = (Math.imul(hash, 33) + (ch.codePointAt(0) ?? 0)) >>> 0;
  return `g${hash.toString(36)}`.slice(0, 30);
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

/** One name, in any language, and the button that creates a published group. */
export function GroupFields({ onDone }: { onDone: (groups: CatalogGroup[], slug: string) => void }) {
  const { tr } = useCmsLanguage();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState<GroupError | null>(null);
  async function add() {
    const title = name.trim();
    const slug = slugFromName(title);
    if (!title || !slug) { setError({ key: 'Tên nhóm chưa hợp lệ.' }); return; }
    setBusy(true); setError(null);
    const result = await postGroup('groups/save', { slug, titleVi: title, titleEn: title, titleMy: title, status: 'published' });
    setBusy(false);
    if (!result.ok) { setError(result); return; }
    setName('');
    onDone(result.groups, slug);
  }
  return <div className="hc-group-add">
    <label>{tr("Tên nhóm")}<input maxLength={40} value={name} onChange={e => setName(e.target.value)}/></label>
    <GroupErrorText error={error}/>
    <button type="button" className="ds-btn ds-btn-secondary" disabled={busy || !name.trim()} onClick={() => void add()}>{tr(busy ? 'Đang lưu…' : 'Thêm nhóm')}</button>
  </div>;
}
