import type { Card } from '../cards.ts'

/**
 * A deliberately simple, slow evaluator used only in tests to cross-check the
 * fast bitmask evaluator. It shares no code with `evaluator.ts`: it sorts
 * ranks, groups them by count, and tries every 5-card subset.
 *
 * It returns the same canonical encoding (category << 20 | rank nibbles) so
 * the two implementations can be compared value-for-value.
 */
export function referenceEvaluate5(cards: readonly Card[]): number {
  const ranks = cards.map((c) => Math.floor(c / 4)).sort((a, b) => b - a)
  const suits = cards.map((c) => c % 4)
  const isFlush = suits.every((s) => s === suits[0])

  const distinct = [...new Set(ranks)]
  let straightHigh = -1
  if (distinct.length === 5) {
    if ((distinct[0] ?? 0) - (distinct[4] ?? 0) === 4) straightHigh = distinct[0]!
    else if (distinct.join(',') === '12,3,2,1,0') straightHigh = 3 // A-2-3-4-5
  }

  const counts = new Map<number, number>()
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1)
  // Order ranks by (count desc, rank desc): the standard tie-break order.
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])
  const shape = groups.map((g) => g[1]).join('')
  const ordered = groups.map((g) => g[0])

  let category: number
  let tiebreak: number[]
  if (straightHigh >= 0 && isFlush) [category, tiebreak] = [8, [straightHigh]]
  else if (shape === '41') [category, tiebreak] = [7, ordered]
  else if (shape === '32') [category, tiebreak] = [6, ordered]
  else if (isFlush) [category, tiebreak] = [5, ordered]
  else if (straightHigh >= 0) [category, tiebreak] = [4, [straightHigh]]
  else if (shape === '311') [category, tiebreak] = [3, ordered]
  else if (shape === '221') [category, tiebreak] = [2, ordered]
  else if (shape === '2111') [category, tiebreak] = [1, ordered]
  else [category, tiebreak] = [0, ordered]

  let value = category << 20
  tiebreak.forEach((r, i) => {
    value |= r << (16 - 4 * i)
  })
  return value
}

/** Best hand from 5–7 cards by brute force over every 5-card subset. */
export function referenceEvaluate(cards: readonly Card[]): number {
  let best = -1
  const n = cards.length
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++)
          for (let e = d + 1; e < n; e++) {
            const v = referenceEvaluate5([cards[a]!, cards[b]!, cards[c]!, cards[d]!, cards[e]!])
            if (v > best) best = v
          }
  return best
}
