'use client';
import { useEffect, useState } from 'react';
import type { TrainingModes } from '@/shared/training-modes';

export function TrainingModesView() {
  const [modes, setModes] = useState<TrainingModes | null>(null);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  useEffect(() => { fetch('/api/admin/training-modes', { cache: 'no-store' }).then(async r => { if (!r.ok) throw Error(); setModes(await r.json()); }).catch(() => setMessage('Không tải được cấu hình. Hãy tải lại trang.')); }, []);
  async function save() {
    if (!modes || busy) return;
    setBusy(true); setMessage('');
    try {
      const r = await fetch('/api/admin/training-modes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(modes) });
      if (!r.ok) throw Error();
      setModes(await r.json()); setMessage('Đã lưu. App áp dụng khi tải lại hoặc mở lại.');
    } catch { setMessage('Không lưu được cấu hình. Thử lại.'); } finally { setBusy(false); }
  }
  return <section className="panel form-stack"><h1>Chế độ tập luyện</h1><p>Bật cả Home và Gym hoặc chỉ một chế độ. App chỉ hiển thị bài tập và chương trình phù hợp. Phải giữ ít nhất một chế độ.</p>
    {modes && <>{(['home', 'gym'] as const).map(p => <label className="check" key={p}><input type="checkbox" checked={modes[p]} disabled={busy} onChange={e => setModes({ ...modes, [p]: e.target.checked })}/>{p === 'home' ? 'Home · Tập tại nhà' : 'Gym · Phòng tập'}</label>)}<button className="button primary" disabled={busy || (!modes.home && !modes.gym)} onClick={() => void save()}>{busy ? 'Đang lưu…' : 'Lưu cấu hình'}</button></>}
    {message && <p role="status">{message}</p>}
  </section>;
}
