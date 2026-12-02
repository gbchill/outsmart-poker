import { makeExercise } from '../../curriculum/lesson.ts'
import type { Exercise } from '../../curriculum/types.ts'
import { UNITS, findSkill } from '../../curriculum/units.ts'

export type PickCards = Extract<Exercise, { kind: 'pick-cards' }>

const FOUND = findSkill('count-outs')!
export const DEMO_SKILL = FOUND.skill
export const DEMO_UNIT_NUMBER = UNITS.indexOf(FOUND.unit) + 1

/** The n-th demo hand: a real "tap your outs" exercise from the outs lesson's generator. */
export function demoHand(n: number): PickCards {
  for (let seed = 4049 + n * 7919; ; seed++) {
    const ex = makeExercise(DEMO_SKILL, seed, 0)
    if (ex.kind === 'pick-cards') return ex
  }
}
