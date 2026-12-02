/**
 * Quick performance numbers for the engine. Run with `npm run bench`.
 */
import { parseCards } from '../src/engine/cards.ts'
import { equityExact, type Hand } from '../src/engine/equity.ts'
import { evaluate } from '../src/engine/evaluator.ts'
import { Rng } from '../src/engine/rng.ts'

function time(label: string, fn: () => number) {
  fn() // warm up the JIT
  const start = performance.now()
  const work = fn()
  const ms = performance.now() - start
  console.log(
    `${label.padEnd(44)} ${ms.toFixed(0).padStart(6)} ms   ${(work / ms / 1000).toFixed(1)}M/s`,
  )
}

const rng = new Rng(1)
const deck = Array.from({ length: 52 }, (_, i) => i)
const hands = Array.from({ length: 1_000_000 }, () => Uint8Array.from(rng.sample(deck, 7)))

time('evaluate 1,000,000 random 7-card hands', () => {
  for (const h of hands) evaluate(h, 7)
  return hands.length
})

const hand = (text: string) => parseCards(text) as unknown as Hand
time('exact preflop equity, AA vs KK (1.7M boards)', () => {
  const result = equityExact([hand('As Ah'), hand('Kd Kc')])
  return result.samples
})
