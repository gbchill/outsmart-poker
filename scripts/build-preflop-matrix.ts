/**
 * Builds the 169×169 preflop equity matrix: for every pair of starting-hand
 * classes, the first class's share of the pot all-in preflop, averaged over
 * every pair of combos that can be dealt together (card removal) and over
 * random boards. Seeded, so the output is reproducible.
 *
 *   npm run build:matrix            (writes src/engine/data/preflop-equity.json)
 *   npm run build:matrix -- 4000    (fewer samples per pair, for a quick run)
 *
 * Diagonal entries are exactly 0.5 by symmetry; e[j][i] = 1 − e[i][j].
 */
import { writeFileSync } from 'node:fs'
import { ALL_CLASSES, combosOf } from '../src/engine/combos.ts'
import { evaluate } from '../src/engine/evaluator.ts'
import { Rng } from '../src/engine/rng.ts'

const SAMPLES = Number(process.argv[2] ?? 30_000)
if (!Number.isInteger(SAMPLES) || SAMPLES < 1) {
  console.error(`Samples per pair must be a positive whole number, got "${process.argv[2]}"`)
  process.exit(1)
}
const SEED = 20261202
const N = ALL_CLASSES.length

const rng = new Rng(SEED)
const combos = ALL_CLASSES.map((c) => combosOf(c))
const hero = new Uint8Array(7)
const villain = new Uint8Array(7)
const used = new Uint8Array(52)

/** Equity of class i against class j by Monte Carlo over compatible combo pairs. */
function classEquity(i: number, j: number): number {
  const pairs: [number, number, number, number][] = []
  for (const [a, b] of combos[i]!)
    for (const [c, d] of combos[j]!)
      if (a !== c && a !== d && b !== c && b !== d) pairs.push([a, b, c, d])
  rng.shuffle(pairs)
  let points = 0
  for (let s = 0; s < SAMPLES; s++) {
    const [a, b, c, d] = pairs[s % pairs.length]!
    used.fill(0)
    used[a] = used[b] = used[c] = used[d] = 1
    hero[0] = a
    hero[1] = b
    villain[0] = c
    villain[1] = d
    for (let k = 2; k < 7; k++) {
      let card: number
      do card = Math.floor(rng.next() * 52)
      while (used[card])
      used[card] = 1
      hero[k] = card
      villain[k] = card
    }
    const h = evaluate(hero, 7)
    const v = evaluate(villain, 7)
    points += h > v ? 2 : h === v ? 1 : 0
  }
  return points / (2 * SAMPLES)
}

const equity = new Float64Array(N * N)
const start = performance.now()
for (let i = 0; i < N; i++) {
  equity[i * N + i] = 0.5
  for (let j = i + 1; j < N; j++) {
    const e = classEquity(i, j)
    equity[i * N + j] = e
    equity[j * N + i] = 1 - e
  }
  if (i % 13 === 12) {
    const seconds = (performance.now() - start) / 1000
    process.stdout.write(`row ${i + 1}/${N}  ${seconds.toFixed(0)}s elapsed\n`)
  }
}

// Basis points (0–10000) keep the file compact and exact to 0.01%.
const out = {
  description:
    'All-in preflop equity of the row class against the column class, averaged over compatible combos (card removal). Basis points: 5000 = 50%.',
  classes: ALL_CLASSES,
  samplesPerPair: SAMPLES,
  seed: SEED,
  equity: Array.from(equity, (e) => Math.round(e * 10000)),
}
writeFileSync('src/engine/data/preflop-equity.json', JSON.stringify(out) + '\n')
console.log(
  `wrote src/engine/data/preflop-equity.json in ${((performance.now() - start) / 1000).toFixed(0)}s`,
)
