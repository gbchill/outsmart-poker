import { describe, expect, it } from 'vitest'
import { makeExercise } from '../../curriculum/lesson.ts'
import { findSkill } from '../../curriculum/units.ts'
import { initialProgress, type ReviewItem } from '../../state/progress-logic.ts'
import { reviewQueue } from './review.ts'

const item = (skillId: string, seed: number, due: string): ReviewItem => ({
  id: `${skillId}:${seed}:1`,
  skillId,
  seed,
  tier: 1,
  box: 1,
  due,
})

describe('review queue', () => {
  it('rebuilds the exact missed questions, oldest first, skipping unknown skills', () => {
    const data = {
      ...initialProgress(),
      review: [
        item('required-equity', 7, '2026-03-05'),
        item('no-such-skill', 1, '2026-03-01'),
        item('count-outs', 3, '2026-03-02'),
        item('mdf', 9, '2026-03-20'), // not due yet
      ],
    }
    const queue = reviewQueue(data, '2026-03-10')
    expect(queue.map((e) => e.id)).toEqual(['count-outs:3:1', 'required-equity:7:1'])
    expect(queue[0]).toEqual(makeExercise(findSkill('count-outs')!.skill, 3, 1))
  })

  it('caps a session', () => {
    const review = Array.from({ length: 25 }, (_, i) => item('alpha', i + 1, '2026-03-01'))
    expect(reviewQueue({ ...initialProgress(), review }, '2026-03-02', 10)).toHaveLength(10)
  })
})
