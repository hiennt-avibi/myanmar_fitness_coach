import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, open, rename, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { ApiError } from './validation';

const formats: Record<string, string> = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
// Runtime uploads live outside the application bundle; do not trace the configurable directory into the image.
export const mediaDirectory = () => process.env.MEDIA_STORAGE_DIR || 'data/cms-media';
const maxBytes = 150 * 1024 * 1024;
export function validMediaHeader(bytes: Buffer, ext: string) {
  if (ext === 'mp4') return bytes.toString('ascii', 4, 8) === 'ftyp';
  if (ext === 'webm') return bytes.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]));
  if (ext === 'jpg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (ext === 'png') return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  return ext === 'webp' && bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP';
}
export async function uploadMedia(request: Request) {
  const ext = formats[request.headers.get('content-type')?.split(';')[0] ?? ''];
  if (!ext || !request.body) throw new ApiError(400, 'UNSUPPORTED_MEDIA');
  if (Number(request.headers.get('content-length')) > maxBytes) throw new ApiError(413, 'MEDIA_TOO_LARGE');
  const dir = mediaDirectory(); await mkdir(dir, { recursive: true });
  const filename = `${randomUUID()}.${ext}`, temporary = path.join(dir, filename + '.part');
  let size = 0;
  try {
    await pipeline(Readable.fromWeb(request.body as never), new Transform({ transform(chunk: Buffer, _encoding, callback) {
      size += chunk.length; callback(size > maxBytes ? new ApiError(413, 'MEDIA_TOO_LARGE') : null, chunk);
    } }), createWriteStream(temporary, { flags: 'wx' }));
    const handle = await open(temporary, 'r+');
    let valid = false;
    try { const header = Buffer.alloc(16); const { bytesRead } = await handle.read(header,0,16,0); valid = bytesRead >= 12 && validMediaHeader(header, ext); if (valid) await handle.sync(); }
    finally { await handle.close(); }
    if (!valid) throw new ApiError(400, 'UNSUPPORTED_MEDIA');
    await rename(temporary, path.join(dir, filename));
    if (process.platform !== 'win32') { const directory = await open(dir, 'r'); try { await directory.sync(); } finally { await directory.close(); } }
    return { url: `/api/media/${filename}`, bytes: size };
  } catch (error) { await unlink(temporary).catch(() => {}); throw error; }
}
/** Deletes a CMS upload (/api/media/<uuid>.<ext>) from the media directory; other URLs are left alone. */
export async function deleteUploadedMedia(url: string) {
  const name = /^\/api\/media\/([a-f0-9-]{36}\.(?:mp4|webm|jpg|png|webp))$/.exec(url)?.[1];
  if (name) await unlink(path.join(mediaDirectory(), name)).catch(() => {});
}
export async function serveMedia(request: Request, filename: string) {
  if (!/^[a-f0-9-]{36}\.(mp4|webm|jpg|png|webp)$/.test(filename)) return new Response(null, { status: 404 });
  const target = path.join(mediaDirectory(), filename);
  let info; try { info = await stat(target); } catch { return new Response(null, { status: 404 }); }
  const ext = filename.split('.').pop()!, mime = Object.entries(formats).find(([, value]) => value === ext)![0];
  const headers = new Headers({ 'Content-Type': mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
  let start = 0, end = info.size - 1, status = 200;
  const range = request.headers.get('range');
  if (range) {
    const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!parts || (!parts[1] && !parts[2])) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
    start = parts[1] ? Number(parts[1]) : Math.max(0, info.size - Number(parts[2]));
    end = parts[1] && parts[2] ? Math.min(Number(parts[2]), end) : end;
    if (!Number.isSafeInteger(start) || start > end || start < 0) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
    status = 206; headers.set('Content-Range', `bytes ${start}-${end}/${info.size}`);
  }
  headers.set('Content-Length', String(end - start + 1));
  return new Response(request.method === 'HEAD' ? null : Readable.toWeb(createReadStream(target, { start, end })) as ReadableStream, { status, headers });
}
