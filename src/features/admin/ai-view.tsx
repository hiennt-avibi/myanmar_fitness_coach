'use client';
import { useCmsLanguage } from '@/shared/cms-language';
import { useEffect, useState } from 'react';
import { Check, KeyRound, PlugZap, RotateCcw } from 'lucide-react';

// CMS "AI": gateway (base URL, key, models) and the editable prompts. The key is write-only: the server never returns it.
type Ai = { baseUrl: string; model: string; visionModel: string; coachPrompt: string; planPrompt: string; hasKey: boolean; keyHint: string; keyUnreadable: boolean;
  env: { baseUrl: string; model: string; visionModel: string; hasKey: boolean };
  effective: { baseUrl: string; model: string; visionModel: string; ready: boolean; keyFrom: 'cms' | 'env' | 'none' };
  defaults: { coachPrompt: string; planPrompt: string }; updatedAt: string | null; updatedBy: string | null };
const TEST_ERR: Record<string, string> = { NOT_CONFIGURED: 'Chưa có địa chỉ API hoặc API key.', KEY_REJECTED: 'API key bị từ chối.', GATEWAY_ERROR: 'Cổng AI trả lỗi.', TIMEOUT: 'Quá thời gian chờ (10 giây).', NETWORK_ERROR: 'Không kết nối được tới địa chỉ API.' };
const SAVE_ERR: Record<string, string> = { INVALID_INPUT: 'Dữ liệu chưa hợp lệ: địa chỉ API phải là https://…, tên model không có dấu cách.', ENCRYPTION_KEY_MISSING: 'Máy chủ thiếu khóa mã hoá, chưa lưu được API key.' };

export function AiView() {
  const { tr, locale } = useCmsLanguage();
  const [ai, setAi] = useState<Ai | null>(null), [form, setForm] = useState({ baseUrl: '', model: '', visionModel: '', coachPrompt: '', planPrompt: '' });
  const [key, setKey] = useState(''), [clearKey, setClearKey] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fill = (d: Ai) => { setAi(d); setForm({ baseUrl: d.baseUrl, model: d.model, visionModel: d.visionModel, coachPrompt: d.coachPrompt || d.defaults.coachPrompt, planPrompt: d.planPrompt || d.defaults.planPrompt }); };
  useEffect(() => { fetch('/api/admin/ai', { cache: 'no-store' }).then(r => r.json()).then(fill).catch(() => setMsg({ ok: false, text: 'Không tải được cài đặt AI.' })); }, []);
  async function save() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/admin/ai/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, ...(key ? { apiKey: key } : {}), ...(clearKey ? { clearKey: true } : {}) }) });
      const d = await r.json(); if (!r.ok) throw new Error(SAVE_ERR[d.error] ?? 'Không lưu được. Thử lại.');
      fill(d); setKey(''); setClearKey(false); setMsg({ ok: true, text: 'Đã lưu. Áp dụng cho lượt AI tiếp theo (tối đa 15 giây).' });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  async function test() {
    setBusy(true); setMsg(null);
    try {
      const d = await (await fetch('/api/admin/ai/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
      setMsg(d.ok ? { ok: true, text: `Kết nối được (${d.models} model).${d.modelFound === false ? ' Không thấy model chính trong danh sách, hãy kiểm tra tên.' : d.modelFound ? ' Có model chính.' : ''}${d.visionFound === false ? ' Không thấy model xem ảnh.' : ''}` } : { ok: false, text: TEST_ERR[d.error] ?? `Lỗi ${d.status ?? ''}` });
    } catch { setMsg({ ok: false, text: 'Không kiểm tra được.' }); } finally { setBusy(false); }
  }
  if (!ai) return <section className="ds-cms">{msg ? <p className="ds-error" role="alert">{tr(msg.text)}</p> : <p role="status">{tr("Đang tải…")}</p>}</section>;
  const field = (k: keyof typeof form, label: string, hint: string, ph = '') => <label>{tr(label)}<input value={form[k]} placeholder={tr(ph)} maxLength={300} onChange={e => setForm({ ...form, [k]: e.target.value })}/><small className="muted">{tr(hint)}</small></label>;
  return <section className="ds-cms">
    <div className="ds-section-head"><div><span className="ds-eyebrow">{tr("Hệ thống")}</span><h1>{tr("AI")}</h1>
      <p className="ds-support">{tr("Cổng AI (chuẩn OpenAI-compatible), model và prompt. Ô để trống thì dùng cấu hình trên máy chủ. API key được mã hoá và không bao giờ hiện lại.")}</p></div></div>
    <div className={`ds-billing-mode ${ai.effective.ready ? 'paid' : 'free'}`}><span className="ds-billing-mode-ico" aria-hidden="true"><PlugZap size={22}/></span>
      <span><strong>{tr(ai.effective.ready ? 'AI đang bật' : 'AI chưa sẵn sàng')}</strong><small>{tr(ai.effective.baseUrl || 'Chưa có địa chỉ API')}  {tr("· model")} {ai.effective.model || '—'}{tr(ai.effective.visionModel ? ` · ảnh ${ai.effective.visionModel}` : '')}  {tr("· key")} {tr(ai.effective.keyFrom === 'cms' ? 'từ CMS' : ai.effective.keyFrom === 'env' ? 'từ máy chủ' : 'chưa có')}{tr(ai.updatedAt ? ` · sửa lúc ${new Date(ai.updatedAt).toLocaleString(locale, { timeZone: 'Asia/Yangon' })}` : '')}</small></span></div>

    <h2 className="ds-billing-h">{tr("Kết nối")}</h2>
    <div className="ds-cms-form">
      {tr(field('baseUrl', 'Địa chỉ API', ai.env.baseUrl ? `Trống = dùng địa chỉ của máy chủ (${ai.env.baseUrl}).` : 'VD: https://gateway.example.com/v1', 'https://…/v1'))}
      {tr(field('model', 'Model chính (coach, kế hoạch)', ai.env.model ? `Trống = ${ai.env.model}` : 'Tên model của cổng AI'))}
      {tr(field('visionModel', 'Model xem ảnh (chụp bữa ăn)', ai.env.visionModel ? `Trống = ${ai.env.visionModel}` : 'Trống = dùng model chính'))}
      <label><span><KeyRound size={15} aria-hidden="true"/>  {tr("API key")}</span><input type="password" autoComplete="off" value={key} maxLength={500} placeholder={tr(ai.hasKey ? `Đã lưu ${ai.keyHint} — nhập để thay` : 'Dán API key')} onChange={e => setKey(e.target.value)}/>
        <small className="muted">{tr(ai.keyUnreadable ? 'Key đã lưu không giải mã được (khoá máy chủ đã đổi): hãy nhập lại.' : ai.hasKey ? 'Để trống để giữ key đang lưu.' : ai.env.hasKey ? 'Trống = dùng key của máy chủ (chỉ với địa chỉ API của máy chủ).' : 'Chưa có key.')}</small></label>
      {ai.hasKey && <label className="ds-check"><input type="checkbox" checked={clearKey} onChange={e => setClearKey(e.target.checked)}/>  {tr("Xoá key đã lưu trong CMS")}</label>}
    </div>

    <h2 className="ds-billing-h">{tr("Prompt coach")}</h2>
    <p className="ds-support">{tr("Vai trò, chủ đề được trả lời, cách dùng dữ liệu và phong cách. Luôn được thêm tự động (không sửa được): trả lời đúng ngôn ngữ, an toàn sức khoẻ, bảo mật.")}</p>
    <textarea className="ds-ai-prompt" rows={14} maxLength={12000} value={form.coachPrompt} onChange={e => setForm({ ...form, coachPrompt: e.target.value })} aria-label={tr("Prompt coach")}/>
    <button type="button" className="ds-link" onClick={() => setForm({ ...form, coachPrompt: ai.defaults.coachPrompt })}><RotateCcw size={14}/>  {tr("Về mặc định")}</button>

    <h2 className="ds-billing-h">{tr("Prompt tạo kế hoạch tập")}</h2>
    <p className="ds-support">{tr("Hướng dẫn chuyên môn cho kế hoạch tuần (gói có “AI plan”). Luôn được thêm tự động: số tuần, định dạng JSON bắt buộc; kế hoạch vẫn qua bộ kiểm tra an toàn (bài tập có thật, đúng nơi tập, tránh vùng đau).")}</p>
    <textarea className="ds-ai-prompt" rows={9} maxLength={8000} value={form.planPrompt} onChange={e => setForm({ ...form, planPrompt: e.target.value })} aria-label={tr("Prompt tạo kế hoạch")}/>
    <button type="button" className="ds-link" onClick={() => setForm({ ...form, planPrompt: ai.defaults.planPrompt })}><RotateCcw size={14}/>  {tr("Về mặc định")}</button>

    {msg && <p className={msg.ok ? 'ds-cms-success' : 'ds-error'} role={msg.ok ? 'status' : 'alert'}>{msg.ok && <Check size={18}/>}{tr(msg.text)}</p>}
    <div className="ds-cms-actions"><button type="button" className="ds-btn ds-btn-primary" disabled={busy} onClick={() => void save()}>{tr("Lưu")}</button>
      <button type="button" className="ds-btn ds-btn-secondary" disabled={busy} onClick={() => void test()}><PlugZap size={16}/>  {tr("Kiểm tra kết nối")}</button></div>
    <p className="muted small">{tr("Kiểm tra kết nối chỉ đọc danh sách model, không gọi model nên không tốn phí. Hãy bấm “Lưu” trước khi kiểm tra.")}</p>
  </section>;
}
