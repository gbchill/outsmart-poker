import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { parseCards } from './cards.ts'
import { ALL_CLASSES } from './combos.ts'
import { formatRange, parseRange, rangeComboCount, rangePercent } from './ranges.ts'

const sorted = (s: Set<string>) => [...s].sort()

describe('parseRange', () => {
  it('parses pairs', () => {
    expect(sorted(parseRange('QQ+'))).toEqual(['AA', 'KK', 'QQ'])
    expect(sorted(parseRange('77-55'))).toEqual(['55', '66', '77'])
    expect(parseRange('22+').size).toBe(13)
  })

  it('parses kicker runs', () => {
    expect(parseRange('A2s+').size).toBe(12)
    expect(sorted(parseRange('KTo+'))).toEqual(['KJo', 'KQo', 'KTo'])
    expect(sorted(parseRange('K9s-K6s'))).toEqual(['K6s', 'K7s', 'K8s', 'K9s'])
    expect(sorted(parseRange('AJ+'))).toEqual(['AJo', 'AJs', 'AKo', 'AKs', 'AQo', 'AQs'])
  })

  it('parses connectors and single classes', () => {
    expect(sorted(parseRange('T9s-65s'))).toEqual(['65s', '76s', '87s', '98s', 'T9s'])
    expect(sorted(parseRange('AK'))).toEqual(['AKo', 'AKs'])
    expect(sorted(parseRange('kq s'.replace(' ', '')))).toEqual(['KQs'])
    expect(parseRange('22+, A2s+, KTo+, QJs, T9s-65s').size).toBe(13 + 12 + 3 + 1 + 5)
  })

  it('rejects nonsense', () => {
    expect(() => parseRange('AAs')).toThrow()
    expect(() => parseRange('XY')).toThrow()
    expect(() => parseRange('AKs-QJo')).toThrow()
  })
})

describe('formatRange', () => {
  it('writes compact notation', () => {
    expect(formatRange(parseRange('22+'))).toBe('22+')
    expect(formatRange(parseRange('QQ+, A2s+, KTo+'))).toBe('QQ+, A2s+, KTo+')
    expect(formatRange(parseRange('99-66, K9s-K6s, AKo'))).toBe('99-66, AKo, K9s-K6s')
  })

  it('round-trips any set of classes', () => {
    fc.assert(
      fc.property(fc.subarray([...ALL_CLASSES]), (classes) => {
        const range = new Set(classes)
        expect(sorted(parseRange(formatRange(range)))).toEqual(sorted(range))
      }),
      { numRuns: 500, seed: 4 },
    )
  })
})

describe('range size', () => {
  it('counts combos and percentages', () => {
    expect(rangePercent(new Set(ALL_CLASSES))).toBe(1)
    expect(rangePercent(parseRange('22+'))).toBeCloseTo(78 / 1326)
    expect(rangeComboCount(parseRange('AK'))).toBe(16)
    expect(rangeComboCount(parseRange('AK'), parseCards('As'))).toBe(12)
  })
})
