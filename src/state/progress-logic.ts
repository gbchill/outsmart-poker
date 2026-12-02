/**
 * Progress rules as pure functions (the store just calls these), so streaks,
 * levels and the review schedule are unit-tested without a browser.
 */

export const MAX_LEVEL = 5
/** Lessons needed to finish each level: level 0→1 takes 1 lesson, 4→5 takes 3. */
export const LESSONS_PER_LEVEL = [1, 2, 2, 3, 3] as const
/** First-try accuracy a lesson needs to count toward the next level. */
export const PASS_ACCURACY = 0.5
/** Leitner boxes: days until the next review after a correct answer. */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const

export interface SkillProgress {
  level: number
  lessonsAtLevel: number
  attempts: number
  correct: number
}

export interface ReviewItem {
  id: string
  skillId: string
  seed: number
  tier: number
  box: number
  due: string
}

export interface DayLog {
  date: string
  xp: number
  lessons: number
}

export interface ProgressData {
  version: 1
  xp: number
  dailyGoal: number
  streak: { current: number; best: number; lastActiveDate: string | null }
  days: DayLog[]
  skills: Record<string, SkillProgress>
  review: ReviewItem[]
  onboarded: boolean
}

export const initialProgress = (): ProgressData => ({
  version: 1,
  xp: 0,
  dailyGoal: 50,
  streak: { current: 0, best: 0, lastActiveDate: null },
  days: [],
  skills: {},
  review: [],
  onboarded: false,
})

/** Local calendar date as YYYY-MM-DD (streaks follow the user's own midnight). */
export function localDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Whole days from date a to date b (both YYYY-MM-DD). DST-safe: compares as UTC dates. */
export function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)
  return Math.round(ms / 86_400_000)
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** The streak as it should be displayed today (0 once a day has been missed). */
export function displayedStreak(data: ProgressData, today: string): number {
  const last = data.streak.lastActiveDate
  if (!last) return 0
  return daysBetween(last, today) <= 1 ? data.streak.current : 0
}

export function xpToday(data: ProgressData, today: string): number {
  return data.days.find((d) => d.date === today)?.xp ?? 0
}

export const emptySkill = (): SkillProgress => ({
  level: 0,
  lessonsAtLevel: 0,
  attempts: 0,
  correct: 0,
})

export interface LessonOutcome {
  skillId: string
  xp: number
  correct: number
  total: number
}

/** Apply a finished lesson: XP, today's log, the streak and the skill level. */
export function completeLesson(
  data: ProgressData,
  outcome: LessonOutcome,
  today: string,
): ProgressData {
  const skill = { ...(data.skills[outcome.skillId] ?? emptySkill()) }
  skill.attempts += outcome.total
  skill.correct += outcome.correct
  const passed = outcome.total > 0 && outcome.correct / outcome.total >= PASS_ACCURACY
  if (passed && skill.level < MAX_LEVEL) {
    skill.lessonsAtLevel += 1
    if (skill.lessonsAtLevel >= LESSONS_PER_LEVEL[skill.level]!) {
      skill.level += 1
      skill.lessonsAtLevel = 0
    }
  }

  const days = [...data.days]
  const index = days.findIndex((d) => d.date === today)
  if (index >= 0) {
    const d = days[index]!
    days[index] = { ...d, xp: d.xp + outcome.xp, lessons: d.lessons + 1 }
  } else {
    days.push({ date: today, xp: outcome.xp, lessons: 1 })
  }

  return {
    ...data,
    xp: data.xp + outcome.xp,
    days: days.slice(-180),
    skills: { ...data.skills, [outcome.skillId]: skill },
    streak: extendStreak(data.streak, today),
  }
}

export function extendStreak(
  streak: ProgressData['streak'],
  today: string,
): ProgressData['streak'] {
  const last = streak.lastActiveDate
  let current: number
  if (last === today) current = Math.max(streak.current, 1)
  else if (last && daysBetween(last, today) === 1) current = streak.current + 1
  else current = 1
  return { current, best: Math.max(streak.best, current), lastActiveDate: today }
}

/** Put a missed exercise in the review queue (or reset it to box 1). */
export function addMistake(
  data: ProgressData,
  item: Omit<ReviewItem, 'box' | 'due'>,
  today: string,
): ProgressData {
  const rest = data.review.filter((r) => r.id !== item.id)
  return {
    ...data,
    review: [...rest, { ...item, box: 1, due: addDays(today, REVIEW_INTERVALS[0]) }],
  }
}

/** Grade a review: correct moves it up a box (graduating after the last), wrong sends it back to box 1. */
export function gradeReview(
  data: ProgressData,
  id: string,
  correct: boolean,
  today: string,
): ProgressData {
  const review: ReviewItem[] = []
  for (const r of data.review) {
    if (r.id !== id) {
      review.push(r)
      continue
    }
    if (!correct) {
      review.push({ ...r, box: 1, due: addDays(today, REVIEW_INTERVALS[0]) })
    } else if (r.box < REVIEW_INTERVALS.length) {
      review.push({ ...r, box: r.box + 1, due: addDays(today, REVIEW_INTERVALS[r.box]!) })
    }
    // correct in the last box: graduated, dropped from the queue
  }
  return { ...data, review }
}

export function dueReviews(data: ProgressData, today: string): ReviewItem[] {
  return data.review.filter((r) => daysBetween(r.due, today) >= 0)
}

/** Placement: mark skills as already known (level 1) without awarding XP. */
export function testOut(data: ProgressData, skillIds: readonly string[]): ProgressData {
  const skills = { ...data.skills }
  for (const id of skillIds) {
    const current = skills[id] ?? emptySkill()
    if (current.level < 1) skills[id] = { ...current, level: 1, lessonsAtLevel: 0 }
  }
  return { ...data, skills }
}

export function accuracy(skill: SkillProgress | undefined): number | null {
  if (!skill || skill.attempts === 0) return null
  return skill.correct / skill.attempts
}
