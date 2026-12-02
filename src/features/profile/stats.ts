import { ALL_SKILLS } from '../../curriculum/units.ts'
import type { ChartDay } from '../../lib/chart.ts'
import {
  MAX_LEVEL,
  addDays,
  isActiveDay,
  type DayLog,
  type ProgressData,
} from '../../state/progress-logic.ts'

/** XP per day for the last `n` days, oldest first, today last. Days with no log are 0. */
export function recentDays(
  days: readonly DayLog[],
  goal: number,
  today: string,
  n = 14,
): ChartDay[] {
  const byDate = new Map(days.map((d) => [d.date, d.xp]))
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - (n - 1))
    const xp = byDate.get(date) ?? 0
    return { date, xp, goalMet: xp >= goal && xp > 0 }
  })
}

export interface ProfileTotals {
  xp: number
  lessons: number
  /** First-try accuracy across every lesson answer, or null before the first lesson. */
  accuracy: number | null
  mastered: number
  started: number
  skills: number
  activeDays: number
}

export function profileTotals(data: ProgressData): ProfileTotals {
  const progress = Object.values(data.skills)
  const attempts = progress.reduce((s, p) => s + p.attempts, 0)
  const correct = progress.reduce((s, p) => s + p.correct, 0)
  return {
    xp: data.xp,
    lessons: data.days.reduce((s, d) => s + d.lessons, 0),
    accuracy: attempts ? correct / attempts : null,
    mastered: ALL_SKILLS.filter((s) => (data.skills[s.id]?.level ?? 0) >= MAX_LEVEL).length,
    started: ALL_SKILLS.filter((s) => (data.skills[s.id]?.attempts ?? 0) > 0).length,
    skills: ALL_SKILLS.length,
    activeDays: data.days.filter(isActiveDay).length,
  }
}
