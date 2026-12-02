import { describe, expect, it } from 'vitest'
import { ALL_SKILLS } from '../../curriculum/units.ts'
import { completeLesson, initialProgress } from '../../state/progress-logic.ts'
import { weeksEnding } from '../../lib/calendar.ts'
import { niceMax } from '../../lib/chart.ts'
import { profileTotals, recentDays } from './stats.ts'

describe('profile stats', () => {
  it('lays out the last 14 days with gaps as zero', () => {
    const days = [
      { date: '2026-11-30', xp: 60, lessons: 2 },
      { date: '2026-12-01', xp: 20, lessons: 1 },
      { date: '2026-11-01', xp: 999, lessons: 9 }, // outside the window
    ]
    const chart = recentDays(days, 50, '2026-12-01')
    expect(chart).toHaveLength(14)
    expect(chart[0]!.date).toBe('2026-11-18')
    expect(chart[13]).toEqual({ date: '2026-12-01', xp: 20, goalMet: false })
    expect(chart[12]).toEqual({ date: '2026-11-30', xp: 60, goalMet: true })
    expect(chart.slice(0, 12).every((d) => d.xp === 0)).toBe(true)
  })

  it('picks an axis maximum above the data and the goal', () => {
    expect(niceMax([0, 0], 50)).toBe(60)
    expect(niceMax([90, 20], 50)).toBe(100)
    expect(niceMax([130], 100)).toBe(150)
    expect(niceMax([2400], 50)).toBe(3000)
  })

  it('totals a profile', () => {
    let d = initialProgress()
    expect(profileTotals(d).accuracy).toBeNull()
    d = completeLesson(d, { skillId: 'count-outs', xp: 70, correct: 6, total: 8 }, '2026-12-01')
    d = completeLesson(d, { skillId: 'mdf', xp: 40, correct: 2, total: 8 }, '2026-12-01')
    const t = profileTotals({
      ...d,
      skills: { ...d.skills, alpha: { level: 5, lessonsAtLevel: 0, attempts: 0, correct: 0 } },
    })
    expect(t.xp).toBe(110)
    expect(t.lessons).toBe(2)
    expect(t.accuracy).toBe(0.5)
    expect(t.mastered).toBe(1)
    expect(t.started).toBe(2)
    expect(t.skills).toBe(ALL_SKILLS.length)
    expect(t.activeDays).toBe(1)
  })

  it('lays out rolling weeks that cross month ends', () => {
    const weeks = weeksEnding('2026-12-01', 6)
    expect(weeks).toHaveLength(6)
    expect(weeks[5]).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ])
    expect(weeks[0]![0]).toBe('2026-10-25')
    // Paging back six weeks ends right before the current window.
    expect(weeksEnding('2026-10-24', 6)[5]![6]).toBe('2026-10-24')
  })
})
