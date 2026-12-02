/**
 * Exhaustive check of the evaluator over all C(52,7) = 133,784,560 seven-card
 * hands, against the textbook category counts. Too slow for CI; run with
 *   npm run verify:7card
 */
import { CATEGORY_NAMES, categoryOf, evaluate } from '../src/engine/evaluator.ts'

const EXPECTED = [
  23_294_460, 58_627_800, 31_433_400, 6_461_620, 6_180_020, 4_047_644, 3_473_184, 224_848, 41_584,
]

const counts = new Array<number>(9).fill(0)
const hand = new Uint8Array(7)
const start = performance.now()
for (let a = 0; a < 52; a++) {
  hand[0] = a
  for (let b = a + 1; b < 52; b++) {
    hand[1] = b
    for (let c = b + 1; c < 52; c++) {
      hand[2] = c
      for (let d = c + 1; d < 52; d++) {
        hand[3] = d
        for (let e = d + 1; e < 52; e++) {
          hand[4] = e
          for (let f = e + 1; f < 52; f++) {
            hand[5] = f
            for (let g = f + 1; g < 52; g++) {
              hand[6] = g
              counts[categoryOf(evaluate(hand, 7))]!++
            }
          }
        }
      }
    }
  }
}
const seconds = (performance.now() - start) / 1000
const total = counts.reduce((s, n) => s + n, 0)

let ok = total === 133_784_560
for (let i = 8; i >= 0; i--) {
  const match = counts[i] === EXPECTED[i]
  ok &&= match
  const name = CATEGORY_NAMES[i as keyof typeof CATEGORY_NAMES].padEnd(16)
  console.log(`${match ? 'ok ' : 'BAD'} ${name} ${counts[i]!.toLocaleString('en-US').padStart(12)}`)
}
const rate = (total / seconds / 1e6).toFixed(1)
console.log(`\n${total.toLocaleString('en-US')} hands in ${seconds.toFixed(1)}s (${rate}M hands/s)`)
if (!ok) {
  console.error('Mismatch against the expected distribution')
  process.exit(1)
}
console.log('All seven-card category counts match.')
