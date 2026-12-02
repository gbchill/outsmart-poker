import { describe, expect, it } from 'vitest'
import { backupFileName, exportBackup, parseBackup } from './backup.ts'
import { completeLesson, completeSprint, initialProgress } from './progress-logic.ts'

const sample = () =>
  completeSprint(
    completeLesson(
      { ...initialProgress(), onboarded: true, dailyGoal: 100 },
      { skillId: 'count-outs', xp: 70, correct: 7, total: 8 },
      '2026-11-30',
    ),
    { correct: 11, xp: 22 },
    '2026-12-01',
  )

describe('backups', () => {
  it('round-trips progress and settings', () => {
    const progress = sample()
    const text = exportBackup(
      progress,
      { theme: 'light', fourColorDeck: false },
      new Date('2026-12-01T10:00:00Z'),
    )
    const back = parseBackup(text)
    expect(back).toEqual({
      ok: true,
      progress,
      settings: { theme: 'light', fourColorDeck: false },
      exportedAt: '2026-12-01T10:00:00.000Z',
    })
    expect(backupFileName('2026-12-01')).toBe('outsmart-progress-2026-12-01.json')
  })

  it('upgrades a v1 backup', () => {
    const v1 = {
      app: 'outsmart',
      kind: 'progress',
      version: 1,
      exportedAt: '2026-06-01T00:00:00Z',
      progress: {
        version: 1,
        xp: 500,
        dailyGoal: 20,
        streak: { current: 2, best: 4, lastActiveDate: '2026-05-31' },
        days: [{ date: '2026-05-31', xp: 40, lessons: 2 }],
        skills: { 'hand-rankings': { level: 3, lessonsAtLevel: 0, attempts: 24, correct: 20 } },
        review: [],
        onboarded: true,
      },
      settings: { theme: 'system', fourColorDeck: true },
    }
    const result = parseBackup(JSON.stringify(v1))
    if (!result.ok) throw new Error(result.error)
    expect(result.progress.version).toBe(2)
    expect(result.progress.sprint).toEqual({ best: 0, runs: 0 })
    expect(result.progress.xp).toBe(500)
    expect(result.progress.skills['hand-rankings']!.level).toBe(3)
  })

  it('accepts the raw saved state', () => {
    const result = parseBackup(JSON.stringify({ state: sample(), version: 2 }))
    expect(result.ok && result.progress.xp).toBe(92)
    expect(result.ok && result.settings).toBeNull()
  })

  it('explains what is wrong with a bad file', () => {
    const error = (text: string) => {
      const r = parseBackup(text)
      return r.ok ? null : r.error
    }
    expect(error('{nope')).toMatch(/valid JSON/)
    expect(error('[1,2,3]')).toMatch(/isn’t an Outsmart backup/)
    expect(error(JSON.stringify({ app: 'something-else' }))).toMatch(/isn’t an Outsmart backup/)
    expect(error(JSON.stringify({ app: 'outsmart', version: 2 }))).toMatch(/no progress/)
    expect(error(JSON.stringify({ app: 'outsmart', version: 99, progress: {} }))).toMatch(
      /newer version/,
    )
  })

  it('ignores settings it does not recognise', () => {
    const text = JSON.stringify({
      app: 'outsmart',
      version: 2,
      progress: sample(),
      settings: { theme: 'neon', fourColorDeck: 'yes' },
    })
    const r = parseBackup(text)
    expect(r.ok && r.settings).toBeNull()
  })

  it('ignores an export date that is not a date', () => {
    const text = JSON.stringify({
      app: 'outsmart',
      version: 2,
      exportedAt: 'yesterday',
      progress: sample(),
    })
    const r = parseBackup(text)
    expect(r.ok && r.exportedAt).toBeNull()
  })
})
