export type Place = 'home' | 'gym';
export type WorkoutItem = { exerciseId: string; catalogVideoId: string | null; position: number };
export type AdminWorkout = {
  id: string; titleEn: string; titleMy: string; imageUrl: string; imagePos: string;
  minutes: number; mode: 'auto' | 'curated'; position: number; status: 'draft' | 'published';
  seed: boolean; items: WorkoutItem[];
};
export type AdminSection = {
  id: string; slug: string; place: Place; titleEn: string; titleMy: string; focus: string | null;
  muscles: string[];
  workoutsOrder: number; todayOrder: number; showOnWorkouts: boolean; showOnToday: boolean;
  todayImageUrl: string; todayImagePos: string; todayMinutes: number | null;
  access: 'free' | 'premium'; status: 'draft' | 'published'; seed: boolean; workouts: AdminWorkout[];
};
export type LibraryVideo = {
  id: string; exerciseId: string; title: string; posterUrl: string | null; status: string; rightsConfirmed: boolean;
  exercise: { id: string; name: string; primaryMuscles?: string[]; equipment?: string[]; tags?: string[]; tracking?: string; guidance?: { perSide?: boolean } | null };
};
export type WorkoutPreviewItem = {
  exerciseId: string; catalogVideoId: string | null; title: string; name: string; posterUrl: string | null;
  muscle: string; unit: 'reps' | 'seconds'; target: number; sets: number;
};
export type WorkoutPreview = {
  items: WorkoutPreviewItem[]; minutes: number; want: number; short: boolean; focus: string; place: Place;
};

export const SECTION_ERRORS: Record<string, string> = {
  IMAGE_URL: 'Ảnh phải là tệp đã tải lên trong CMS.',
  PLACE_TAKEN: 'Đã có nhóm này ở nơi tập đã chọn.',
  NOT_FOUND: 'Không tìm thấy nhóm.',
  INVALID_INPUT: 'Không lưu được. Kiểm tra nội dung và thử lại.',
  ADMIN_LOGIN_REQUIRED: 'Phiên quản trị đã hết. Hãy đăng nhập lại.',
  MEDIA_TOO_LARGE: 'Tệp tối đa 150 MB.',
  UNSUPPORTED_MEDIA: 'Hãy dùng MP4/WebM cho video hoặc JPG/PNG/WebP cho ảnh.',
  FOCUS_UNKNOWN: 'Nhóm cơ này không dùng được.',
  FOCUS_REQUIRED: 'Hãy chọn nhóm cơ.',
  ITEMS_REQUIRED: 'Bài chọn video cần ít nhất một video trước khi xuất bản.',
  WORKOUT_TOO_MANY_ITEMS: 'Đang chọn quá số video cho thời lượng đã chọn.',
  VIDEO_NOT_READY: 'Video chưa xuất bản hoặc chưa xác nhận quyền.',
  UNKNOWN_EXERCISE: 'Hãy chọn bài tập cho video.',
};

export function posOf(value: string) {
  const match = /^(\d{1,3})% (\d{1,3})%$/.exec(value);
  const x = match ? Number(match[1]) : 50, y = match ? Number(match[2]) : 40;
  return { x: x <= 100 ? x : 50, y: y <= 100 ? y : 40 };
}

export async function adminRequest<T>(route: string, data?: unknown): Promise<T> {
  const response = await fetch(`/api/admin/${route}`, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data), cache: 'no-store' });
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(SECTION_ERRORS[body.error ?? ''] ?? 'Không lưu được. Kiểm tra nội dung và thử lại.');
  return body as T;
}

export async function uploadCmsImage(file: File): Promise<string> {
  if (file.size > 150 * 1024 * 1024) throw new Error(SECTION_ERRORS.MEDIA_TOO_LARGE);
  const response = await fetch('/api/admin/media/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
  const body = await response.json().catch(() => ({})) as { error?: string; url?: string };
  if (!response.ok || !body.url) throw new Error(SECTION_ERRORS[body.error ?? ''] ?? 'Tải tệp thất bại. Thử lại.');
  return body.url;
}
