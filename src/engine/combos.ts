import { RANK_CHARS, makeCard, rankOf, suitOf, type Card, type Rank } from './cards.ts'
import type { Hand } from './equity.ts'

/**
 * A starting-hand class, ignoring exact suits: "AA", "AKs" (suited) or
 * "AKo" (offsuit). There are 169 of them.
 */
export type HandClass = string
export type HandKind = 'pair' | 'suited' | 'offsuit'

/** C(52, 2): every two-card starting hand. */
export const TOTAL_COMBOS = 1326

export interface ParsedClass {
  high: Rank
  low: Rank
  kind: HandKind
}

const rankChar = (rank: Rank) => RANK_CHARS[rank]!

export function makeClass(high: Rank, low: Rank, kind: HandKind): HandClass {
  if (kind === 'pair') return rankChar(high) + rankChar(high)
  const [h, l] = high > low ? [high, low] : [low, high]
  return rankChar(h) + rankChar(l) + (kind === 'suited' ? 's' : 'o')
}

export function parseClass(cls: HandClass): ParsedClass {
  const m = /^([2-9TJQKA])([2-9TJQKA])([so]?)$/.exec(cls)
  if (!m) throw new Error(`Invalid hand class: "${cls}"`)
  const a = RANK_CHARS.indexOf(m[1]!)
  const b = RANK_CHARS.indexOf(m[2]!)
  if (a === b) {
    if (m[3]) throw new Error(`A pair can't be suited or offsuit: "${cls}"`)
    return { high: a, low: a, kind: 'pair' }
  }
  if (!m[3]) throw new Error(`Say whether "${cls}" is suited (s) or offsuit (o)`)
  return { high: Math.max(a, b), low: Math.min(a, b), kind: m[3] === 's' ? 'suited' : 'offsuit' }
}

/** The class of two specific cards. */
export function handClassOf(a: Card, b: Card): HandClass {
  const ra = rankOf(a)
  const rb = rankOf(b)
  if (ra === rb) return makeClass(ra, rb, 'pair')
  return makeClass(ra, rb, suitOf(a) === suitOf(b) ? 'suited' : 'offsuit')
}

/*
 * The standard 13×13 grid: row/column 0 is the ace, 12 is the deuce.
 * Pairs on the diagonal, suited hands above it, offsuit hands below.
 */
export function classAt(row: number, col: number): HandClass {
  const r1 = 12 - row
  const r2 = 12 - col
  if (row === col) return makeClass(r1, r1, 'pair')
  return row < col ? makeClass(r1, r2, 'suited') : makeClass(r2, r1, 'offsuit')
}

export function gridPosition(cls: HandClass): { row: number; col: number } {
  const { high, low, kind } = parseClass(cls)
  if (kind === 'pair') return { row: 12 - high, col: 12 - high }
  if (kind === 'suited') return { row: 12 - high, col: 12 - low }
  return { row: 12 - low, col: 12 - high }
}

/** All 169 classes in grid order (row by row). */
export const ALL_CLASSES: readonly HandClass[] = Array.from({ length: 169 }, (_, i) =>
  classAt(Math.floor(i / 13), i % 13),
)

/** Combos of a class with no cards removed: 6, 4 or 12. */
export function baseComboCount(cls: HandClass): number {
  const { kind } = parseClass(cls)
  return kind === 'pair' ? 6 : kind === 'suited' ? 4 : 12
}

/** Every concrete two-card hand in a class that avoids the dead cards. */
export function combosOf(cls: HandClass, dead: readonly Card[] = []): Hand[] {
  const { high, low, kind } = parseClass(cls)
  const blocked = new Set(dead)
  const out: Hand[] = []
  for (let s1 = 0; s1 < 4; s1++) {
    for (let s2 = 0; s2 < 4; s2++) {
      if (kind === 'pair' && s2 <= s1) continue
      if (kind === 'suited' && s1 !== s2) continue
      if (kind === 'offsuit' && s1 === s2) continue
      const a = makeCard(high, s1)
      const b = makeCard(low, s2)
      if (!blocked.has(a) && !blocked.has(b)) out.push([a, b])
    }
  }
  return out
}

export function comboCount(cls: HandClass, dead: readonly Card[] = []): number {
  return combosOf(cls, dead).length
}
