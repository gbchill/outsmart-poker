import { describe, expect, it } from 'vitest'
import { ALL_CLASSES } from '../../engine/combos.ts'
import { formatRange, parseRange } from '../../engine/ranges.ts'
import { RFI, RFI_NOTATION, RFI_PERCENT, SEATS, firstSeatOpening } from './rfi-ranges.ts'

const subset = (a: ReadonlySet<string>, b: ReadonlySet<string>) => [...a].every((c) => b.has(c))

describe('baseline opening ranges', () => {
  it('nest: every seat opens everything an earlier seat opens', () => {
    expect(subset(RFI.UTG, RFI.HJ)).toBe(true)
    expect(subset(RFI.HJ, RFI.CO)).toBe(true)
    expect(subset(RFI.CO, RFI.BTN)).toBe(true)
    // The small blind plays one opponent, out of position: wider than the cutoff, tighter than the button.
    expect(subset(RFI.CO, RFI.SB)).toBe(true)
    expect(subset(RFI.SB, RFI.BTN)).toBe(true)
  })

  it('open a sensible share of hands per seat', () => {
    const bands = { UTG: [13, 18], HJ: [16, 22], CO: [24, 30], BTN: [40, 50], SB: [35, 46] }
    for (const seat of SEATS) {
      const pct = RFI_PERCENT[seat] * 100
      expect(pct).toBeGreaterThanOrEqual(bands[seat][0]!)
      expect(pct).toBeLessThanOrEqual(bands[seat][1]!)
    }
  })

  it('always open the premiums and never the worst hands', () => {
    for (const seat of SEATS) {
      for (const cls of ['AA', 'KK', 'QQ', 'AKs', 'AKo', 'AQs'])
        expect(RFI[seat].has(cls)).toBe(true)
      for (const cls of ['72o', '32o', '82o', '63o']) expect(RFI[seat].has(cls)).toBe(false)
    }
  })

  it('round-trips through range notation', () => {
    for (const seat of SEATS) {
      expect(parseRange(formatRange(RFI[seat]))).toEqual(new Set(RFI[seat]))
      expect(parseRange(RFI_NOTATION[seat]).size).toBe(RFI[seat].size)
    }
  })

  it('names the tightest seat that opens each hand', () => {
    expect(firstSeatOpening('AA')).toBe('UTG')
    expect(firstSeatOpening('K9s')).toBe('HJ')
    expect(firstSeatOpening('54s')).toBe('CO')
    expect(firstSeatOpening('K2s')).toBe('BTN')
    expect(firstSeatOpening('72o')).toBeNull()
    expect(ALL_CLASSES.filter((c) => firstSeatOpening(c) !== null).length).toBe(RFI.BTN.size)
  })
})
