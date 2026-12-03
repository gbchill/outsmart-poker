/**
 * Progress rules as pure functions (the store just calls these), so streaks,
 * levels and the review schedule are unit-tested without a browser.
 */

/** Stored schema version. v2 added sprint stats and practice sessions in the day log. */
export const PROGRESS_VERSION = 2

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
  /** Reviews and sprints finished that day (v2). */
  practice?: number
}

export interface SprintStats {
  best: number
  runs: number
}

export interface ProgressData {
  version: typeof PROGRESS_VERSION
  xp: number
  dailyGoal: number
  streak: { current: number; best: number; lastActiveDate: string | null }
  days: DayLog[]
  skills: Record<string, SkillProgress>
  review: ReviewItem[]
  sprint: SprintStats
  onboarded: boolean
}

export const initialProgress = (): ProgressData => ({
  version: PROGRESS_VERSION,
  xp: 0,
  dailyGoal: 50,
  streak: { current: 0, best: 0, lastActiveDate: null },
  days: [],
  skills: {},
  review: [],
  sprint: { best: 0, runs: 0 },
  onboarded: false,
})

/** A day counts toward the streak when any lesson, review or sprint was finished. */
export const isActiveDay = (d: DayLog) => d.lessons + (d.practice ?? 0) > 0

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

export interface LevelProgress {
  /** The skill's level now, 0–4. */
  level: number
  /** Passed lessons counted toward the next level. */
  done: number
  /** Passed lessons the next level needs. */
  needed: number
}

/** How far a skill is toward its next level, or null once it's mastered. */
export function levelProgress(skill: SkillProgress | undefined): LevelProgress | null {
  const s = skill ?? emptySkill()
  if (s.level >= MAX_LEVEL) return null
  return { level: s.level, done: s.lessonsAtLevel, needed: LESSONS_PER_LEVEL[s.level]! }
}

export interface LessonOutcome {
  skillId: string
  xp: number
  correct: number
  total: number
}

export type ActivityKind = 'lesson' | 'practice'

/**
 * Log a finished session: add its XP to the total and to today's log, and
 * extend the streak. Lessons, reviews and sprints all go through here.
 */
export function logActivity(
  data: ProgressData,
  xp: number,
  today: string,
  kind: ActivityKind,
): ProgressData {
  const days = [...data.days]
  const index = days.findIndex((d) => d.date === today)
  const lesson = kind === 'lesson' ? 1 : 0
  const practice = kind === 'practice' ? 1 : 0
  // `practice` is only written once there is some, so lesson-only days stay as in v1.
  if (index >= 0) {
    const d = days[index]!
    const total = (d.practice ?? 0) + practice
    days[index] = {
      ...d,
      xp: d.xp + xp,
      lessons: d.lessons + lesson,
      ...(total ? { practice: total } : {}),
    }
  } else {
    days.push({ date: today, xp, lessons: lesson, ...(practice ? { practice } : {}) })
  }
  return {
    ...data,
    xp: data.xp + xp,
    days: days.slice(-180),
    streak: extendStreak(data.streak, today),
  }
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
  return logActivity(
    { ...data, skills: { ...data.skills, [outcome.skillId]: skill } },
    outcome.xp,
    today,
    'lesson',
  )
}

export interface ReviewResult {
  id: string
  /** Right on the first try: the item moves up a box. */
  correct: boolean
}

/** Apply a finished review session: grade each item, then log the XP. Levels don't change. */
export function completeReview(
  data: ProgressData,
  results: readonly ReviewResult[],
  xp: number,
  today: string,
): ProgressData {
  let next = data
  for (const r of results) next = gradeReview(next, r.id, r.correct, today)
  return logActivity(next, xp, today, 'practice')
}

/** XP for a sprint: two per correct answer. */
export const SPRINT_XP_PER_CORRECT = 2

export interface SprintOutcome {
  correct: number
  xp: number
}

/** Apply a finished sprint: personal best, run count, XP and streak. */
export function completeSprint(
  data: ProgressData,
  outcome: SprintOutcome,
  today: string,
): ProgressData {
  const sprint = {
    best: Math.max(data.sprint.best, outcome.correct),
    runs: data.sprint.runs + 1,
  }
  return logActivity({ ...data, sprint }, outcome.xp, today, 'practice')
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

/** Drop review items by id (e.g. ones whose skill no longer exists). */
export function removeReviews(data: ProgressData, ids: readonly string[]): ProgressData {
  if (ids.length === 0) return data
  const drop = new Set(ids)
  return { ...data, review: data.review.filter((r) => !drop.has(r.id)) }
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

/* ---------- Stored data: migration and validation ---------- */

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
/** A real calendar date in YYYY-MM-DD form (not just the shape: "2026-13-45" is rejected). */
const isDate = (v: unknown): v is string =>
  typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) &&
  new Date(`${v}T00:00:00Z`).toISOString().startsWith(v)
/** A whole number of at least 0, or the fallback. */
const count = (v: unknown, fallback = 0) => (isNum(v) && v >= 0 ? Math.floor(v) : fallback)
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Bring stored or imported progress up to the current version, keeping every
 * field that is valid and falling back to the default for any that isn't.
 * v1 → v2: sprint stats added (start at zero); day logs gain an optional
 * practice count.
 */
export function migrateProgress(stored: unknown): ProgressData {
  const base = initialProgress()
  if (!isObj(stored)) return base
  const s = stored

  const streak = isObj(s.streak)
    ? {
        current: isNum(s.streak.current) ? Math.max(0, s.streak.current) : 0,
        best: isNum(s.streak.best) ? Math.max(0, s.streak.best) : 0,
        lastActiveDate: isDate(s.streak.lastActiveDate) ? s.streak.lastActiveDate : null,
      }
    : base.streak

  const days: DayLog[] = Array.isArray(s.days)
    ? s.days.filter(isObj).flatMap((d) =>
        isDate(d.date) && isNum(d.xp) && isNum(d.lessons)
          ? [
              {
                date: d.date,
                xp: count(d.xp),
                lessons: count(d.lessons),
                ...(count(d.practice) > 0 ? { practice: count(d.practice) } : {}),
              },
            ]
          : [],
      )
    : []

  const skills: Record<string, SkillProgress> = {}
  if (isObj(s.skills)) {
    for (const [id, v] of Object.entries(s.skills)) {
      if (!isObj(v) || !isNum(v.level)) continue
      skills[id] = {
        level: Math.max(0, Math.min(MAX_LEVEL, Math.round(v.level))),
        lessonsAtLevel: count(v.lessonsAtLevel),
        attempts: count(v.attempts),
        // Never more right answers than answers.
        correct: Math.min(count(v.correct), count(v.attempts)),
      }
    }
  }

  const review: ReviewItem[] = Array.isArray(s.review)
    ? s.review.filter(isObj).flatMap((r) =>
        typeof r.id === 'string' &&
        typeof r.skillId === 'string' &&
        isNum(r.seed) &&
        isNum(r.tier) &&
        isNum(r.box) &&
        isDate(r.due)
          ? [
              {
                id: r.id,
                skillId: r.skillId,
                seed: count(r.seed),
                tier: Math.min(4, count(r.tier)),
                // A box outside 1…5 would index past the review intervals.
                box: Math.max(1, Math.min(REVIEW_INTERVALS.length, Math.round(r.box))),
                due: r.due,
              },
            ]
          : [],
      )
    : []

  const sprint =
    isObj(s.sprint) && isNum(s.sprint.best) && isNum(s.sprint.runs)
      ? { best: s.sprint.best, runs: s.sprint.runs }
      : base.sprint

  return {
    version: PROGRESS_VERSION,
    xp: isNum(s.xp) ? Math.max(0, s.xp) : 0,
    dailyGoal: isNum(s.dailyGoal) && s.dailyGoal > 0 ? s.dailyGoal : base.dailyGoal,
    streak,
    days,
    skills,
    review,
    sprint,
    onboarded: s.onboarded === true,
  }
}
