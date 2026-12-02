import { exerciseFromId } from '../../curriculum/lesson.ts'
import type { Exercise } from '../../curriculum/types.ts'
import { dueReviews, type ProgressData } from '../../state/progress-logic.ts'

/** Questions per review session. */
export const REVIEW_SESSION = 10

/**
 * The next review session: due items, oldest first, rebuilt from their ids
 * (the seed makes each one the exact question that was missed). Ids that no
 * longer resolve, say from a renamed skill, are skipped.
 */
export function reviewQueue(data: ProgressData, today: string, size = REVIEW_SESSION): Exercise[] {
  return dueReviews(data, today)
    .slice()
    .sort((a, b) => a.due.localeCompare(b.due))
    .flatMap((item) => {
      const ex = exerciseFromId(item.id)
      return ex ? [ex] : []
    })
    .slice(0, size)
}
