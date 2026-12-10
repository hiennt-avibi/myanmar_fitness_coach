import mirrors from './video-mirrors.json';

// Clips that film only ONE side of a two-sided move. The player shows the clip as filmed for the first side, then
// a pre-rendered horizontally flipped copy (public/media/video/mirror/, map in video-mirrors.json) for the second side,
// with a short "Switch sides" pause in between. Without a flipped file it falls back to CSS scaleX(-1).
// Timed moves: the two sides are two back-to-back sets (left, then right). Rep moves: one set, mirrored halfway.
// Add an id here when a new one-sided clip is supplied; its guidance.perSide must be true, and add its flipped file.
export const ONE_SIDED_CLIPS: ReadonlySet<string> = new Set([
  'curated-bird-dog', 'vid-heel-digs', 'vid-knee-to-elbow', 'vid-shadow-boxing', 'gym-triceps-kickback', 'gym-cable-biceps-curl',
]);
export const mirrorsSides = (id?: string | null) => !!id && ONE_SIDED_CLIPS.has(id);
/** The flipped second-side file for a clip URL (original or mobile variant), when one was rendered. */
export const mirroredVideo = (url?: string | null) => (url ? (mirrors as Record<string, string>)[url] : undefined);
/** Seconds between the first and second side of a timed one-sided move (just enough to switch). */
export const SIDE_SWITCH_SECONDS = 5;
/** True when this timed set is the first side and the next set is the same move's second side. */
export const switchesSideNext = (id: string, setIndex: number, nextId?: string | null) => mirrorsSides(id) && setIndex % 2 === 0 && nextId === id;
