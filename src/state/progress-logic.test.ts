import { describe, expect, it } from 'vitest'
import {
  LESSONS_PER_LEVEL,
  MAX_LEVEL,
  accuracy,
  addDays,
  addMistake,
  completeLesson,
  daysBetween,
  displayedStreak,
  dueReviews,
  extendStreak,
  gradeReview,
  initialProgress,
  localDate,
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
