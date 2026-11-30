'use client';
import { useEffect, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Modal } from '@/shared/ui';

// CMS purchase history: every purchase attempt (id, account, package, period, status/error), newest first.
type Row = { id: string; at: string; status: 'ok' | 'duplicate' | 'failed' | 'reversed'; channel: string; userId: string; email?: string; code?: string; name?: string; kind?: string;
  price?: number; currency?: string; packageCredits?: number; topupCredits?: number; from?: string | null; until?: string | null; ref?: string; actor?: string; note?: string; error?: string;
  reverses?: string; taken?: { packageCredits: number; topupCredits: number; seconds: number }; reversedBy: Row | null };
const STATUS: Record<Row['status'], string> = { ok: 'Thành công', duplicate: 'Trùng (không cộng)', failed: 'Lỗi', reversed: 'Thu hồi' };
const CHANNEL: Record<string, string> = { demo: 'Mua thử', mytel: 'Mytel', cms: 'CMS cấp', other: 'Khác' };
const ERR: Record<string, string> = { DEMO_PURCHASE_OFF: 'Mua thử đang tắt', UNKNOWN_PACKAGE: 'Gói không tồn tại / đang ẩn', NOT_FOUND: 'Không tìm thấy tài khoản', REQUEST_FAILED: 'Lỗi máy chủ', INVALID_INPUT: 'Dữ liệu sai' };
const dt = (v?: string | null) => v ? new Date(v).toLocaleString('vi-VN', { timeZone: 'Asia/Yangon', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const num = (n?: number) => new Intl.NumberFormat('en-US').format(n ?? 0);

export function PurchasesView() {
  const [rows, setRows] = useState<Row[] | null>(null), [q, setQ] = useState(''), [status, setStatus] = useState(''), [error, setError] = useState('');
  const [undo, setUndo] = useState<Row | null>(null), [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  async function load() {
    try { const r = await fetch(`/api/admin/billing/purchases?q=${encodeURIComponent(q)}&status=${status}`, { cache: 'no-store' }); if (!r.ok) throw new Error(); setRows(await r.json()); setError(''); }
    catch { setError('Không tải được lịch sử mua. Thử lại.'); }
  }
  useEffect(() => { void load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  async function reverse() {
    if (!undo) return; setBusy(true);
    try {
      const r = await fetch('/api/admin/billing/reverse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: undo.id, reason }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error === 'ALREADY_REVERSED' ? 'Giao dịch này đã được thu hồi.' : 'Không thu hồi được. Thử lại.');
      const short = d.taken.packageCredits + d.taken.topupCredits < d.asked.packageCredits + d.asked.topupCredits;
      setNotice(`Đã thu hồi ${num(d.taken.packageCredits + d.taken.topupCredits)} credit${d.taken.seconds ? ` và ${Math.round(d.taken.seconds / 86400 * 10) / 10} ngày` : ''}${short ? ' (khách đã dùng bớt credit nên thu lại được ít hơn)' : ''}. Tiền thật phải hoàn ở phía Mytel.`);
      setUndo(null); setReason(''); await load();
    } catch (e) { setNotice((e as Error).message); } finally { setBusy(false); }
  }
  return <section className="ds-cms">
    <div className="ds-section-head"><div><span className="ds-eyebrow">Kinh doanh</span><h1>Lịch sử mua</h1>
      <p className="ds-support">Mỗi lần mua / cấp gói một dòng, kể cả lần lỗi. Lưu trong file nhật ký trên máy chủ, còn lại kể cả khi tài khoản bị xoá. “Thu hồi” lấy lại đúng phần credit và số ngày mà lần mua đó đã cộng (dùng khi khách bị trừ tiền 2 lần hoặc cấp nhầm).</p></div></div>
    <form className="ds-filter-fields" onSubmit={e => { e.preventDefault(); void load(); }}>
      <label><span className="sr-only">Tìm</span><input value={q} maxLength={100} placeholder="Email, mã gói, mã giao dịch…" onChange={e => setQ(e.target.value)}/></label>
      <label><span className="sr-only">Trạng thái</span><select value={status} onChange={e => setStatus(e.target.value)}><option value="">Mọi trạng thái</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <button className="ds-btn ds-btn-secondary"><Search size={16}/> Tìm</button>
    </form>
    {notice && <p className="ds-cms-success" role="status">{notice}</p>}
    {error ? <p className="ds-error" role="alert">{error}</p> : !rows ? <p role="status">Đang tải…</p> : !rows.length ? <div className="ds-empty">Chưa có giao dịch nào khớp.</div> :
      <div className="table-scroll"><table className="admin-table purchases-table"><thead><tr>
        <th>Thời gian</th><th>Mã</th><th>Tài khoản</th><th>Gói</th><th>Từ ngày</th><th>Đến ngày</th><th>Trạng thái</th><th>Kênh</th><th>Giá</th><th>Credit</th><th>Người thao tác / ghi chú</th><th/>
      </tr></thead><tbody>{rows.map(r => <tr key={r.id} className={`purchase-${r.status}`}>
        <td>{dt(r.at)}</td>
        <td><code title={r.id}>{r.id.slice(0, 8)}</code>{r.ref?.startsWith('mytel:') && <small className="muted"> · {r.ref.slice(6)}</small>}</td>
        <td>{r.email ?? r.userId}</td>
        <td>{r.name ?? r.code ?? '—'}</td>
        <td>{r.kind === 'topup' ? 'Credit lẻ' : dt(r.from)}</td>
        <td>{r.kind === 'topup' ? 'Không hết hạn' : dt(r.until)}</td>
        <td><strong>{STATUS[r.status]}</strong>{r.error && <small className="error-text"> · {ERR[r.error] ?? r.error}</small>}{r.reversedBy && <small className="muted"> · đã thu hồi {dt(r.reversedBy.at)}</small>}{r.reverses && <small className="muted"> · của {r.reverses.slice(0, 8)}</small>}</td>
        <td>{CHANNEL[r.channel] ?? r.channel}</td>
        <td>{r.price ? `${num(r.price)} ${r.currency ?? ''}` : '—'}</td>
        <td>{r.status === 'ok' ? `+${num((r.packageCredits ?? 0) + (r.topupCredits ?? 0))}` : r.taken ? `−${num(r.taken.packageCredits + r.taken.topupCredits)}` : '—'}</td>
        <td><small>{[r.actor, r.note].filter(Boolean).join(' · ') || '—'}</small></td>
        <td>{r.status === 'ok' && !r.reversedBy && <button type="button" className="ds-btn ds-btn-secondary" onClick={() => { setUndo(r); setReason(''); setNotice(''); }}><RotateCcw size={15}/> Thu hồi</button>}</td>
      </tr>)}</tbody></table></div>}
    {undo && <Modal title="Thu hồi giao dịch" close={() => setUndo(null)}>
      <p>{undo.email ?? undo.userId} · {undo.name} · {dt(undo.at)}. Hệ thống trừ lại {num((undo.packageCredits ?? 0) + (undo.topupCredits ?? 0))} credit (phần khách chưa dùng){undo.kind !== 'topup' ? ' và rút ngắn hạn gói đúng số ngày lần mua này đã cộng' : ''}. Mỗi giao dịch chỉ thu hồi được một lần.</p>
      <label className="ds-cms-form">Lý do (bắt buộc)<input maxLength={200} value={reason} placeholder="VD: Mytel trừ tiền 2 lần, mã hỗ trợ #123" onChange={e => setReason(e.target.value)}/></label>
      <div className="ds-cms-actions"><button type="button" className="ds-btn ds-btn-primary" disabled={busy || reason.trim().length < 3} onClick={() => void reverse()}>Thu hồi</button><button type="button" className="ds-btn ds-btn-secondary" onClick={() => setUndo(null)}>Huỷ</button></div>
    </Modal>}
  </section>;
}
