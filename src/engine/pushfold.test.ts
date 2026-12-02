import { describe, expect, it } from 'vitest'
import { suitOf, type Card } from './cards.ts'
import { ALL_CLASSES, TOTAL_COMBOS, combosOf } from './combos.ts'
import matrix from './data/preflop-equity.json' with { type: 'json' }
import { equityExact, type Hand } from './equity.ts'
import { CLASS_COUNT, PushFoldGame, comboPairWeights, solvePushFold } from './pushfold.ts'
import {
  MAX_STACK,
  PUSHFOLD_STACKS,
  callFrequency,
  chartSummary,
  playedStacks,
  playedUpTo,
  pushFrequency,
  stackRangesText,
} from './pushfoldCharts.ts'

const N = CLASS_COUNT
const idx = (cls: string) => ALL_CLASSES.indexOf(cls)
const equity = Float64Array.from(matrix.equity, (bp) => bp / 10000)
const weights = comboPairWeights()

/**
 * Exact class-vs-class equity: every compatible combo pair, with pairs that
 * are the same up to relabelling suits evaluated once (full 1.7M-board
 * enumeration each) and weighted by how often they occur.
 */
function exactClassEquity(a: string, b: string): number {
  const groups = new Map<string, { hands: [Hand, Hand]; count: number }>()
  for (const h of combosOf(a))
    for (const v of combosOf(b)) {
      const cards: Card[] = [...h, ...v]
      if (new Set(cards).size < 4) continue
      const relabel = new Map<number, number>()
      const key = cards
        .map((c) => {
          if (!relabel.has(suitOf(c))) relabel.set(suitOf(c), relabel.size)
          return `${c >> 2}${relabel.get(suitOf(c))}`
        })
        .join(',')
      const g = groups.get(key)
      if (g) g.count++
      else groups.set(key, { hands: [h, v], count: 1 })
    }
  let sum = 0
  let total = 0
  for (const { hands, count } of groups.values()) {
    sum += count * equityExact(hands).players[0]!.equity
    total += count
  }
  return sum / total
}

describe('card-removal weights', () => {
  it('count every dealable pair of starting hands once', () => {
    expect(weights.reduce((s, x) => s + x, 0)).toBe(TOTAL_COMBOS * 1225)
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) expect(weights[i * N + j]).toBe(weights[j * N + i])
    // AA vs AA: each AA combo leaves exactly one other AA combo.
    expect(weights[idx('AA') * N + idx('AA')]).toBe(6)
    // Holding an ace cuts villain's AK: AKs vs AKs is 4 × 3 = 12 pairs, not 16.
    expect(weights[idx('AKs') * N + idx('AKs')]).toBe(12)
    expect(weights[idx('KK') * N + idx('AA')]).toBe(36)
  })
})

describe('preflop equity matrix', () => {
  it('is consistent: e[a][b] + e[b][a] = 1 and a class splits with itself', () => {
    for (let i = 0; i < N; i++) {
      expect(matrix.equity[i * N + i]).toBe(5000)
      for (let j = 0; j < N; j++)
        expect(
          Math.abs(matrix.equity[i * N + j]! + matrix.equity[j * N + i]! - 10000),
        ).toBeLessThanOrEqual(1)
    }
  })

  it('matches exact enumeration (within sampling error)', () => {
    for (const [a, b] of [
      ['AA', 'KK'],
      ['AKs', 'QQ'],
    ] as const) {
      const exact = exactClassEquity(a, b)
      expect(Math.abs(equity[idx(a) * N + idx(b)]! - exact)).toBeLessThan(0.012)
    }
  }, 120_000)
})

describe('push/fold solver', () => {
  const solution = solvePushFold(equity, weights, 10)

  it('finds an equilibrium: neither side can gain 0.005bb by deviating', () => {
    expect(solution.exploitability).toBeLessThan(0.005)
    expect(solution.exploitability).toBeGreaterThanOrEqual(-1e-9)
  })

  it('agrees with the shipped 10bb chart', () => {
    const game = new PushFoldGame(equity, weights, 10)
    const shipped = {
      push: ALL_CLASSES.map((c) => pushFrequency(c, 10)),
      call: ALL_CLASSES.map((c) => callFrequency(c, 10)),
    }
    expect(game.exploitability(shipped.push, shipped.call)).toBeLessThan(0.005)
    let differ = 0
    for (let i = 0; i < N; i++) if (Math.abs(shipped.push[i]! - solution.push[i]!) > 0.1) differ++
    expect(differ).toBeLessThanOrEqual(3)
  })

  it('is a best response check, not just a fixed point', () => {
    // Against a BB who calls everything, the SB should shove only hands that win often enough.
    const game = new PushFoldGame(equity, weights, 10)
    const br = game.sbBestResponse(new Float64Array(N).fill(1))
    expect(br.push[idx('AA')]).toBe(1)
    expect(br.push[idx('72o')]).toBe(0)
  })
})

describe('shipped charts', () => {
  it('cover 1–25bb, each within 0.005bb of equilibrium', () => {
    expect(PUSHFOLD_STACKS).toEqual(Array.from({ length: 25 }, (_, i) => i + 1))
    for (const s of PUSHFOLD_STACKS) expect(chartSummary(s).exploitability).toBeLessThan(0.005)
  })

  it('shove and call less as stacks get deeper', () => {
    for (let s = 2; s <= MAX_STACK; s++) {
      expect(chartSummary(s).pushShare).toBeLessThanOrEqual(chartSummary(s - 1).pushShare + 0.005)
      expect(chartSummary(s).callShare).toBeLessThanOrEqual(chartSummary(s - 1).callShare + 0.005)
    }
    // Ballpark of published heads-up Nash charts at 10bb: ~58% shoved, ~37% called.
    expect(chartSummary(10).pushShare).toBeGreaterThan(0.53)
    expect(chartSummary(10).pushShare).toBeLessThan(0.63)
    expect(chartSummary(10).callShare).toBeGreaterThan(0.32)
    expect(chartSummary(10).callShare).toBeLessThan(0.42)
  })

  it('always shove and call with aces; never shove 72o past 5bb', () => {
    for (const s of PUSHFOLD_STACKS) {
      expect(pushFrequency('AA', s)).toBe(1)
      expect(callFrequency('AA', s)).toBe(1)
      if (s > 5) expect(pushFrequency('72o', s)).toBe(0)
    }
    expect(playedUpTo('AA', 'push')).toBe(25)
    expect(playedUpTo('72o', 'push')).toBeLessThan(5)
  })
})

describe('describing where a hand is played', () => {
  it('lists every run of stacks, since the charts are not strictly monotone', () => {
    expect(stackRangesText([1, 2, 5, 6, 7])).toBe('1–2bb and 5–7bb')
    expect(stackRangesText([3])).toBe('3bb')
    expect(stackRangesText([1, 2, 3, 9, 12, 13])).toBe('1–3bb, 9bb and 12–13bb')
    expect(stackRangesText([])).toBe('no stack from 1bb to 25bb')
    expect(stackRangesText(PUSHFOLD_STACKS)).toBe('every stack from 1bb to 25bb')
  })

  it('reports holes in the shipped chart honestly', () => {
    const stacks = playedStacks('63s', 'push')
    expect(stacks.every((s) => pushFrequency('63s', s) >= 0.5)).toBe(true)
    // Wherever the text says "up to N", every stack in between really is played.
    for (const cls of ALL_CLASSES) {
      const played = playedStacks(cls, 'push')
      const text = stackRangesText(played)
      for (const m of text.matchAll(/(\d+)–(\d+)bb/g))
        for (let s = Number(m[1]); s <= Number(m[2]); s++) expect(played).toContain(s)
    }
  })
})
