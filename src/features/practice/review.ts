import { useEffect } from 'react'
import { exerciseFromId } from '../../curriculum/lesson.ts'
import type { Exercise } from '../../curriculum/types.ts'
import { findSkill } from '../../curriculum/units.ts'
import { dueReviews, type ProgressData, type ReviewItem } from '../../state/progress-logic.ts'
import { useProgress } from '../../state/progress.ts'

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

/**
 * Whether a saved mistake can still be rebuilt: its skill exists and its id
 * has the skill:seed:tier shape. Items from a renamed or removed skill can't.
 */
export function isPlayable(item: ReviewItem): boolean {
  const [skillId, seed, tier] = item.id.split(':')
  return (
    skillId === item.skillId &&
    findSkill(skillId) !== null &&
    Number.isInteger(Number(seed)) &&
    Number.isInteger(Number(tier))
  )
}

/**
 * Remove review items that can no longer be played, so every count of due
 * questions matches what a review session can actually show.
 */
export function usePruneUnplayableReviews() {
  const review = useProgress((s) => s.review)
  const dropReviews = useProgress((s) => s.dropReviews)
  useEffect(() => {
    const stale = review.filter((r) => !isPlayable(r)).map((r) => r.id)
    if (stale.length) dropReviews(stale)
  }, [review, dropReviews])
}
