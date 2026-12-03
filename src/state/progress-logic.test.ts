import { describe, expect, it } from 'vitest'
import {
  LESSONS_PER_LEVEL,
  MAX_LEVEL,
  accuracy,
  addDays,
  addMistake,
  completeLesson,
  completeReview,
  completeSprint,
  daysBetween,
  displayedStreak,
  dueReviews,
  extendStreak,
  gradeReview,
  initialProgress,
  isActiveDay,
  levelProgress,
  localDate,
  logActivity,
  migrateProgress,
  removeReviews,
  xpToday,
} from './progress-logic.ts'

const lesson = (skillId = 'outs', xp = 50, correct = 9, total = 10) => ({
  skillId,
  xp,
  correct,
  total,
})

describe('dates', () => {
  it('uses the local calendar date', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(localDate(new Date(2026, 0, 6, 0, 1))).toBe('2026-01-06')
  })

  it('counts days across month ends and DST changes', () => {
    expect(daysBetween('2026-01-31', '2026-02-01')).toBe(1)
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2) // US DST starts Mar 8
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2) // EU DST ends Oct 25
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('streaks', () => {
  it('starts, extends and resets', () => {
    let s = extendStreak({ current: 0, best: 0, lastActiveDate: null }, '2026-05-01')
    expect(s.current).toBe(1)
    s = extendStreak(s, '2026-05-01') // same day: no change
    expect(s.current).toBe(1)
    s = extendStreak(s, '2026-05-02')
    s = extendStreak(s, '2026-05-03')
    expect(s).toEqual({ current: 3, best: 3, lastActiveDate: '2026-05-03' })
    s = extendStreak(s, '2026-05-05') // missed a day
    expect(s).toEqual({ current: 1, best: 3, lastActiveDate: '2026-05-05' })
  })

  it('shows 0 once a full day was missed, but keeps yesterday’s streak alive', () => {
    const data = {
      ...initialProgress(),
      streak: { current: 4, best: 4, lastActiveDate: '2026-05-03' },
    }
    expect(displayedStreak(data, '2026-05-03')).toBe(4)
    expect(displayedStreak(data, '2026-05-04')).toBe(4)
    expect(displayedStreak(data, '2026-05-05')).toBe(0)
    expect(displayedStreak(initialProgress(), '2026-05-05')).toBe(0)
  })
})

describe('completing lessons', () => {
  it('adds XP, logs the day and extends the streak', () => {
    let data = completeLesson(initialProgress(), lesson('outs', 40), '2026-05-01')
    data = completeLesson(data, lesson('outs', 30), '2026-05-01')
    expect(data.xp).toBe(70)
    expect(xpToday(data, '2026-05-01')).toBe(70)
    expect(data.days).toEqual([{ date: '2026-05-01', xp: 70, lessons: 2 }])
    expect(data.streak.current).toBe(1)
  })

  it('levels a skill up on the lesson schedule and caps at the max level', () => {
    let data = initialProgress()
    const total = LESSONS_PER_LEVEL.reduce((a, b) => a + b, 0)
    for (let i = 0; i < total; i++) data = completeLesson(data, lesson(), '2026-05-01')
    expect(data.skills.outs!.level).toBe(MAX_LEVEL)
    data = completeLesson(data, lesson(), '2026-05-02')
    expect(data.skills.outs!.level).toBe(MAX_LEVEL)
    expect(data.skills.outs!.attempts).toBe((total + 1) * 10)
  })

  it('only counts a lesson toward the level when at least half was right first time', () => {
    const failed = completeLesson(initialProgress(), lesson('outs', 20, 3, 10), '2026-05-01')
    expect(failed.skills.outs!.level).toBe(0)
    expect(failed.xp).toBe(20) // XP and streak still count
    expect(failed.streak.current).toBe(1)
    const passed = completeLesson(initialProgress(), lesson('outs', 20, 5, 10), '2026-05-01')
    expect(passed.skills.outs!.level).toBe(1)
  })

  it('shows how many passed lessons the next level still needs', () => {
    expect(levelProgress(undefined)).toEqual({ level: 0, done: 0, needed: 1 })
    let data = completeLesson(initialProgress(), lesson(), '2026-05-01')
    expect(levelProgress(data.skills.outs)).toEqual({ level: 1, done: 0, needed: 2 })
    data = completeLesson(data, lesson(), '2026-05-01')
    expect(levelProgress(data.skills.outs)).toEqual({ level: 1, done: 1, needed: 2 })
    // A lesson under the pass mark leaves the progress where it was.
    data = completeLesson(data, lesson('outs', 20, 3, 10), '2026-05-01')
    expect(levelProgress(data.skills.outs)).toEqual({ level: 1, done: 1, needed: 2 })
    data = completeLesson(data, lesson(), '2026-05-01')
    expect(levelProgress(data.skills.outs)).toEqual({ level: 2, done: 0, needed: 2 })
    expect(
      levelProgress({ level: MAX_LEVEL, lessonsAtLevel: 0, attempts: 0, correct: 0 }),
    ).toBeNull()
  })

  it('reports accuracy', () => {
    const data = completeLesson(initialProgress(), lesson('odds', 50, 7, 10), '2026-05-01')
    expect(accuracy(data.skills.odds)).toBeCloseTo(0.7)
    expect(accuracy(undefined)).toBeNull()
  })

  it('does not mutate the input', () => {
    const before = initialProgress()
    completeLesson(before, lesson(), '2026-05-01')
    expect(before).toEqual(initialProgress())
  })
})

describe('mistakes review (Leitner boxes)', () => {
  const item = { id: 'outs:123', skillId: 'outs', seed: 123, tier: 1 }

  it('schedules a mistake for tomorrow', () => {
    const data = addMistake(initialProgress(), item, '2026-05-01')
    expect(data.review[0]).toMatchObject({ box: 1, due: '2026-05-02' })
    expect(dueReviews(data, '2026-05-01')).toHaveLength(0)
    expect(dueReviews(data, '2026-05-02')).toHaveLength(1)
  })

  it('moves up a box when right, back to box 1 when wrong, and graduates', () => {
    let data = addMistake(initialProgress(), item, '2026-05-01')
    data = gradeReview(data, item.id, true, '2026-05-02')
    expect(data.review[0]).toMatchObject({ box: 2, due: '2026-05-05' })
    data = gradeReview(data, item.id, false, '2026-05-05')
    expect(data.review[0]).toMatchObject({ box: 1, due: '2026-05-06' })
    for (let i = 0; i < 5; i++) data = gradeReview(data, item.id, true, '2026-06-01')
    expect(data.review).toHaveLength(0)
  })

  it('replaces an existing entry for the same exercise', () => {
    let data = addMistake(initialProgress(), item, '2026-05-01')
    data = addMistake(data, item, '2026-05-03')
    expect(data.review).toHaveLength(1)
    expect(data.review[0]!.due).toBe('2026-05-04')
  })
})

describe('practice sessions', () => {
  const day = '2026-03-10'
  const withMistakes = () => {
    let d = initialProgress()
    d = addMistake(d, { id: 'a:1:0', skillId: 'a', seed: 1, tier: 0 }, '2026-03-08')
    d = addMistake(d, { id: 'b:2:0', skillId: 'b', seed: 2, tier: 0 }, '2026-03-08')
    return d
  }

  it('logs practice without counting it as a lesson', () => {
    const d = logActivity(initialProgress(), 12, day, 'practice')
    expect(d.days).toEqual([{ date: day, xp: 12, lessons: 0, practice: 1 }])
    expect(d.xp).toBe(12)
    expect(d.streak.current).toBe(1)
    expect(isActiveDay(d.days[0]!)).toBe(true)
    expect(isActiveDay({ date: day, xp: 0, lessons: 0 })).toBe(false)
  })

  it('grades every reviewed item and keeps skill levels unchanged', () => {
    const before = withMistakes()
    const after = completeReview(
      before,
      [
        { id: 'a:1:0', correct: true },
        { id: 'b:2:0', correct: false },
      ],
      15,
      day,
    )
    const a = after.review.find((r) => r.id === 'a:1:0')!
    const b = after.review.find((r) => r.id === 'b:2:0')!
    expect(a.box).toBe(2)
    expect(a.due).toBe(addDays(day, 3))
    expect(b.box).toBe(1)
    expect(b.due).toBe(addDays(day, 1))
    expect(after.skills).toEqual(before.skills)
    expect(after.xp).toBe(15)
    expect(after.days[0]!.practice).toBe(1)
  })

  it('tracks the sprint best and run count', () => {
    let d = completeSprint(initialProgress(), { correct: 9, xp: 18 }, day)
    d = completeSprint(d, { correct: 6, xp: 12 }, day)
    expect(d.sprint).toEqual({ best: 9, runs: 2 })
    expect(d.xp).toBe(30)
    expect(xpToday(d, day)).toBe(30)
    expect(d.days[0]!.practice).toBe(2)
  })
})

describe('migration', () => {
  it('upgrades a v1 save, keeping its data', () => {
    const v1 = {
      version: 1,
      xp: 340,
      dailyGoal: 100,
      streak: { current: 3, best: 5, lastActiveDate: '2026-02-01' },
      days: [{ date: '2026-02-01', xp: 60, lessons: 2 }],
      skills: { 'count-outs': { level: 2, lessonsAtLevel: 1, attempts: 24, correct: 20 } },
      review: [{ id: 'x:1:2', skillId: 'x', seed: 1, tier: 2, box: 2, due: '2026-02-04' }],
      onboarded: true,
    }
    const v2 = migrateProgress(v1)
    expect(v2.version).toBe(2)
    expect(v2.sprint).toEqual({ best: 0, runs: 0 })
    expect(v2.xp).toBe(340)
    expect(v2.streak).toEqual(v1.streak)
    expect(v2.days).toEqual(v1.days)
    expect(v2.skills).toEqual(v1.skills)
    expect(v2.review).toEqual(v1.review)
    expect(v2.onboarded).toBe(true)
  })

  it('drops invalid fields instead of crashing', () => {
    const bad = migrateProgress({
      xp: 'lots',
      dailyGoal: -5,
      streak: { current: 'x' },
      days: [{ date: 'yesterday', xp: 1, lessons: 1 }, 7],
      skills: { ok: { level: 9 }, broken: 'nope' },
      review: [{ id: 3 }],
      onboarded: 'yes',
    })
    expect(bad.xp).toBe(0)
    expect(bad.dailyGoal).toBe(50)
    expect(bad.streak).toEqual({ current: 0, best: 0, lastActiveDate: null })
    expect(bad.days).toEqual([])
    expect(bad.skills).toEqual({ ok: { level: 5, lessonsAtLevel: 0, attempts: 0, correct: 0 } })
    expect(bad.review).toEqual([])
    expect(bad.onboarded).toBe(false)
    expect(migrateProgress(null)).toEqual(initialProgress())
    expect(migrateProgress([1, 2])).toEqual(initialProgress())
  })

  it('is a no-op on current data', () => {
    const d = completeSprint(
      completeLesson(initialProgress(), lesson(), '2026-01-01'),
      { correct: 4, xp: 8 },
      '2026-01-01',
    )
    expect(migrateProgress(d)).toEqual(d)
  })

  it('clamps values a hand-edited file could break things with', () => {
    const d = migrateProgress({
      days: [
        { date: '2026-13-45', xp: 10, lessons: 1 },
        { date: '2026-02-30', xp: 10, lessons: 1 },
        { date: '2026-03-01', xp: -40, lessons: -2, practice: 1.7 },
      ],
      skills: { a: { level: 2, lessonsAtLevel: -3, attempts: 10, correct: 99 } },
      review: [
        { id: 'a:1:9', skillId: 'a', seed: 1, tier: 9, box: -1, due: '2026-03-01' },
        { id: 'a:2:0', skillId: 'a', seed: 2, tier: 0, box: 0.5, due: '2026-03-01' },
        { id: 'a:3:0', skillId: 'a', seed: 3, tier: 0, box: 40, due: '2026-03-01' },
        { id: 'a:4:0', skillId: 'a', seed: 4, tier: 0, box: 2, due: '2026-02-31' },
      ],
    })
    expect(d.days).toEqual([{ date: '2026-03-01', xp: 0, lessons: 0, practice: 1 }])
    expect(d.skills.a).toEqual({ level: 2, lessonsAtLevel: 0, attempts: 10, correct: 10 })
    expect(d.review.map((r) => [r.box, r.tier])).toEqual([
      [1, 4],
      [1, 0],
      [5, 0],
    ])
    // Grading a clamped item works (it used to read past the intervals and throw).
    expect(() => gradeReview(d, 'a:3:0', true, '2026-03-02')).not.toThrow()
  })
})

describe('removing review items', () => {
  it('drops the given ids and leaves the rest', () => {
    let d = addMistake(
      initialProgress(),
      { id: 'x:1:0', skillId: 'x', seed: 1, tier: 0 },
      '2026-03-01',
    )
    d = addMistake(d, { id: 'y:2:0', skillId: 'y', seed: 2, tier: 0 }, '2026-03-01')
    expect(removeReviews(d, ['x:1:0']).review.map((r) => r.id)).toEqual(['y:2:0'])
    expect(removeReviews(d, [])).toBe(d)
  })
})
