import { availableAt } from '@/shared/exercise-place';
import { groupOf, groupsOf } from '@/shared/plan';

export { groupOf, groupsOf };

export type CatalogPlace = 'home' | 'gym';

/** Home / Gym from the exercise place tags. Shared by the video library and the workout picker. */
export function placesOf(exercise: { id: string; equipment?: string[]; tags?: string[] }): CatalogPlace[] {
  return (['home', 'gym'] as const).filter(place => availableAt({ id: exercise.id, equipment: exercise.equipment ?? [], tags: exercise.tags ?? [] }, place));
}
