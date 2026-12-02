import { Rng } from '../engine/rng.ts'
import type { SkillProgress } from '../state/progress-logic.ts'
import { ALL_SKILLS } from './units.ts'
import type { Exercise, Skill } from './types.ts'

export const LESSON_LENGTH = 8
export const MAX_RETRY_EXERCISES = 3

export const XP = {
  firstTry: 10,
  secondTry: 5,
  lessonComplete: 10,
  perfectBonus: 10,
} as const

/** Difficulty tier for a skill level: level 0 → tier 0 … level 4+ → tier 4. */
export const tierFor = (level: number) => Math.max(0, Math.min(4, level))

/** Build one exercise from a seed. The same seed always gives the same exercise. */
export function makeExercise(skill: Skill, seed: number, tier: number): Exercise {
  const draft = skill.generate(new Rng(seed), tier)
  return { ...draft, id: `${skill.id}:${seed}:${tier}`, skillId: skill.id, seed, tier } as Exercise
}

/** The exercises of a lesson, each from its own seed derived from the lesson seed. */
export function buildLesson(
  skill: Skill,
  level: number,
  seed: number,
  length = LESSON_LENGTH,
): Exercise[] {
  const rng = new Rng(seed)
  const tier = tierFor(level)
  const seen = new Set<string>()
  const out: Exercise[] = []
  // Prefer distinct questions; skills with few variations may repeat after that.
  for (let i = 0; out.length < length; i++) {
    const ex = makeExercise(skill, rng.seed(), tier)
    const key = JSON.stringify([ex.context, ex.prompt, ex.table ?? null, ex.answer])
    if (seen.has(key) && i < length * 6) continue
    seen.add(key)
    out.push(ex)
  }
  return out
}

/** Re-create an exercise from its id (for the mistakes queue). */
export function exerciseFromId(id: string): Exercise | null {
  const [skillId, seed, tier] = id.split(':')
  const skill = ALL_SKILLS.find((s) => s.id === skillId)
  if (!skill || seed === undefined || tier === undefined) return null
  return makeExercise(skill, Number(seed), Number(tier))
}

export type NodeStatus = 'locked' | 'available' | 'current' | 'completed' | 'mastered'

/**
 * Path-map state for every skill, in course order. A skill unlocks when the
 * one before it reaches level 1; the first unlocked skill still at level 0
 * is "current" (up next).
 */
export function skillStatuses(progress: Record<string, SkillProgress>): Record<string, NodeStatus> {
  const result: Record<string, NodeStatus> = {}
  let previousLevel = 1
  let currentAssigned = false
  for (const skill of ALL_SKILLS) {
    const level = progress[skill.id]?.level ?? 0
    let status: NodeStatus
    if (level >= 5) status = 'mastered'
    else if (level >= 1) status = 'completed'
    else if (previousLevel >= 1) status = currentAssigned ? 'available' : 'current'
    else status = 'locked'
    if (status === 'current') currentAssigned = true
    result[skill.id] = status
    previousLevel = level
  }
  return result
}

/** XP for a finished lesson: per-exercise XP plus completion and perfect bonuses. */
export function lessonXp(exerciseXp: number, perfect: boolean): number {
  return exerciseXp + XP.lessonComplete + (perfect ? XP.perfectBonus : 0)
}
