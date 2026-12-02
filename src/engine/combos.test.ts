import { describe, expect, it } from 'vitest'
import { parseCards, remainingDeck } from './cards.ts'
import {
  ALL_CLASSES,
  TOTAL_COMBOS,
  baseComboCount,
  classAt,
  comboCount,
  gridPosition,
  handClassOf,
  parseClass,
} from './combos.ts'
import { Rng } from './rng.ts'

describe('hand classes', () => {
  it('has 169 distinct classes covering all 1,326 combos', () => {
    expect(new Set(ALL_CLASSES).size).toBe(169)
    expect(ALL_CLASSES.reduce((s, c) => s + baseComboCount(c), 0)).toBe(TOTAL_COMBOS)
    expect(ALL_CLASSES.filter((c) => parseClass(c).kind === 'pair')).toHaveLength(13)
  })

  it('lays out the grid with pairs on the diagonal', () => {
    expect(classAt(0, 0)).toBe('AA')
    expect(classAt(0, 1)).toBe('AKs')
    expect(classAt(1, 0)).toBe('AKo')
    expect(classAt(12, 12)).toBe('22')
    for (let row = 0; row < 13; row++)
      for (let col = 0; col < 13; col++)
        expect(gridPosition(classAt(row, col))).toEqual({ row, col })
  })

  it('classifies two cards', () => {
    const [a, b, c] = parseCards('Ah Kh Kd')
    expect(handClassOf(a!, b!)).toBe('AKs')
    expect(handClassOf(c!, a!)).toBe('AKo')
    expect(handClassOf(b!, c!)).toBe('KK')
  })

  it('counts combos with card removal', () => {
    expect(comboCount('AA')).toBe(6)
    expect(comboCount('AKs')).toBe(4)
    expect(comboCount('AKo')).toBe(12)
    const aceOnBoard = parseCards('As')
    expect(comboCount('AA', aceOnBoard)).toBe(3)
    expect(comboCount('AKs', aceOnBoard)).toBe(3)
    expect(comboCount('AKo', aceOnBoard)).toBe(9)
  })

  it('matches brute-force counting for random dead cards', () => {
    const rng = new Rng(8)
    for (let trial = 0; trial < 30; trial++) {
      const dead = rng.sample(remainingDeck([]), rng.int(0, 6))
      const live = remainingDeck(dead)
      const counts = new Map<string, number>()
      for (let i = 0; i < live.length; i++)
        for (let j = i + 1; j < live.length; j++) {
          const cls = handClassOf(live[i]!, live[j]!)
          counts.set(cls, (counts.get(cls) ?? 0) + 1)
        }
      for (const cls of ALL_CLASSES) expect(comboCount(cls, dead)).toBe(counts.get(cls) ?? 0)
    }
  })

  it('knows the preflop odds', () => {
    const pairs = ALL_CLASSES.filter((c) => parseClass(c).kind === 'pair')
    expect(pairs.reduce((s, c) => s + comboCount(c), 0) / TOTAL_COMBOS).toBeCloseTo(78 / 1326)
    expect(comboCount('AA') / TOTAL_COMBOS).toBeCloseTo(1 / 221)
  })
})
