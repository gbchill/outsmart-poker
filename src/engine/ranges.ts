import { RANK_CHARS, type Card, type Rank } from './cards.ts'
import {
  ALL_CLASSES,
  TOTAL_COMBOS,
  combosOf,
  makeClass,
  parseClass,
  type HandClass,
  type HandKind,
} from './combos.ts'
import type { Hand } from './equity.ts'

/** A range: a set of hand classes. */
export type Range = ReadonlySet<HandClass>

const R = (ch: string): Rank => {
  const rank = RANK_CHARS.indexOf(ch.toUpperCase())
  if (rank < 0) throw new Error(`Invalid rank: "${ch}"`)
  return rank
}

const kindsFor = (suffix: string | undefined): HandKind[] =>
  suffix === 's' ? ['suited'] : suffix === 'o' ? ['offsuit'] : ['suited', 'offsuit']

/**
 * Parse standard range notation:
 *   "QQ+", "77-55", "AA"          pairs
 *   "A2s+", "KTo+", "AJ+"          kicker up to just below the high card
 *   "K9s-K6s"                       same high card, kicker range
 *   "T9s-65s"                       connectors (same gap), stepping down
 *   "AKs", "AKo", "AK"              single classes ("AK" = both)
 */
export function parseRange(text: string): Set<HandClass> {
  const out = new Set<HandClass>()
  const tokens = text
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean)

  for (const raw of tokens) {
    const token = raw.replace(
      /^([2-9tjqka])([2-9tjqka])/i,
      (_m, a: string, b: string) => a.toUpperCase() + b.toUpperCase(),
    )

    // Pairs
    let m = /^([2-9TJQKA])\1(\+)?$/.exec(token)
    if (m) {
      const r = R(m[1]!)
      const top = m[2] ? 12 : r
      for (let x = r; x <= top; x++) out.add(makeClass(x, x, 'pair'))
      continue
    }
    m = /^([2-9TJQKA])\1-([2-9TJQKA])\2$/i.exec(token)
    if (m) {
      const [a, b] = [R(m[1]!), R(m[2]!)]
      for (let x = Math.min(a, b); x <= Math.max(a, b); x++) out.add(makeClass(x, x, 'pair'))
      continue
    }

    // Single class, optionally with "+"
    m = /^([2-9TJQKA])([2-9TJQKA])([so])?(\+)?$/i.exec(token)
    if (m) {
      let [hi, lo] = [R(m[1]!), R(m[2]!)]
      if (hi === lo) throw new Error(`Invalid range token: "${raw}"`)
      if (lo > hi) [hi, lo] = [lo, hi]
      const top = m[4] ? hi - 1 : lo
      for (const kind of kindsFor(m[3]?.toLowerCase()))
        for (let k = lo; k <= top; k++) out.add(makeClass(hi, k, kind))
      continue
    }

    // Dash ranges between two non-pair classes
    m = /^([2-9TJQKA])([2-9TJQKA])([so])?-([2-9TJQKA])([2-9TJQKA])([so])?$/i.exec(token)
    if (m) {
      const [h1, l1, h2, l2] = [R(m[1]!), R(m[2]!), R(m[4]!), R(m[5]!)]
      const suffix = (m[3] ?? m[6])?.toLowerCase()
      if (m[3] && m[6] && m[3].toLowerCase() !== m[6].toLowerCase()) {
        throw new Error(`Mixed suited/offsuit range: "${raw}"`)
      }
      const kinds = kindsFor(suffix)
      if (h1 === h2) {
        for (const kind of kinds)
          for (let k = Math.min(l1, l2); k <= Math.max(l1, l2); k++) {
            if (k === h1) throw new Error(`Invalid range token: "${raw}"`)
            out.add(makeClass(h1, k, kind))
          }
        continue
      }
      if (h1 - l1 === h2 - l2) {
        const gap = h1 - l1
        for (const kind of kinds)
          for (let h = Math.min(h1, h2); h <= Math.max(h1, h2); h++)
            out.add(makeClass(h, h - gap, kind))
        continue
      }
    }
    throw new Error(`Invalid range token: "${raw}"`)
  }
  return out
}

/** Compact notation for a range; `parseRange(formatRange(r))` gives back `r`. */
export function formatRange(range: Range): string {
  const parts: string[] = []
  const ch = (r: Rank) => RANK_CHARS[r]!

  // Pairs, strongest first
  const pairs = [...range]
    .map(parseClass)
    .filter((c) => c.kind === 'pair')
    .map((c) => c.high)
  for (const run of runsDescending(pairs)) {
    const [top, bottom] = [run[0]!, run[run.length - 1]!]
    if (run.length === 1) parts.push(ch(top) + ch(top))
    else if (top === 12) parts.push(`${ch(bottom)}${ch(bottom)}+`)
    else parts.push(`${ch(top)}${ch(top)}-${ch(bottom)}${ch(bottom)}`)
  }

  // Non-pairs, grouped by high card, suited before offsuit
  for (let high = 12; high >= 1; high--) {
    for (const kind of ['suited', 'offsuit'] as const) {
      const suffix = kind === 'suited' ? 's' : 'o'
      const kickers: Rank[] = []
      for (let low = high - 1; low >= 0; low--)
        if (range.has(makeClass(high, low, kind))) kickers.push(low)
      for (const run of runsDescending(kickers)) {
        const [top, bottom] = [run[0]!, run[run.length - 1]!]
        const h = ch(high)
        if (run.length === 1) parts.push(`${h}${ch(top)}${suffix}`)
        else if (top === high - 1) parts.push(`${h}${ch(bottom)}${suffix}+`)
        else parts.push(`${h}${ch(top)}${suffix}-${h}${ch(bottom)}${suffix}`)
      }
    }
  }
  return parts.join(', ')
}

/** Split ranks into runs of consecutive values, highest first. */
function runsDescending(ranks: Rank[]): Rank[][] {
  const sorted = [...new Set(ranks)].sort((a, b) => b - a)
  const runs: Rank[][] = []
  for (const r of sorted) {
    const last = runs[runs.length - 1]
    if (last && last[last.length - 1] === r + 1) last.push(r)
    else runs.push([r])
  }
  return runs
}

/** Every concrete hand in a range that avoids the dead cards. */
export function rangeCombos(range: Range, dead: readonly Card[] = []): Hand[] {
  return [...range].flatMap((cls) => combosOf(cls, dead))
}

export function rangeComboCount(range: Range, dead: readonly Card[] = []): number {
  return rangeCombos(range, dead).length
}

/** Share of all 1,326 starting hands that the range contains. */
export function rangePercent(range: Range): number {
  return rangeComboCount(range) / TOTAL_COMBOS
}

/** Classes in grid order, filtered to the range (useful for rendering). */
export function rangeInGridOrder(range: Range): HandClass[] {
  return ALL_CLASSES.filter((cls) => range.has(cls))
}
