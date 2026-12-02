/**
 * Solves heads-up push/fold for every stack from 1 to 25 big blinds and
 * writes the charts the app ships with: how often the small blind shoves
 * and the big blind calls, per starting-hand class.
 *
 *   npm run build:pushfold     (reads src/engine/data/preflop-equity.json)
 *
 * Every stack is checked: the script fails if a solution is more than
 * 0.005 bb/hand away from equilibrium.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { ALL_CLASSES } from '../src/engine/combos.ts'
import { comboPairWeights, solvePushFold } from '../src/engine/pushfold.ts'

const MAX_GAP = 0.005
const STACKS = Array.from({ length: 25 }, (_, i) => i + 1)

const matrix = JSON.parse(readFileSync('src/engine/data/preflop-equity.json', 'utf8')) as {
  classes: string[]
  equity: number[]
}
if (matrix.classes.join() !== ALL_CLASSES.join())
  throw new Error('Class order changed: rebuild the matrix')
const equity = Float64Array.from(matrix.equity, (bp) => bp / 10000)
const weights = comboPairWeights()
const combosOfClass = ALL_CLASSES.map((_, i) => {
  let n = 0
  for (let j = 0; j < ALL_CLASSES.length; j++) n += weights[i * ALL_CLASSES.length + j]!
  return n / 1225
})
const share = (freq: ArrayLike<number>) =>
  Array.from(freq).reduce((s, f, i) => s + f * combosOfClass[i]!, 0) / 1326

const out = {
  description:
    'Heads-up push/fold Nash charts. SB posts 0.5bb, BB 1bb, no antes. push/call are percentages per class in `classes` order.',
  classes: ALL_CLASSES,
  stacks: STACKS,
  push: [] as number[][],
  call: [] as number[][],
  pushShare: [] as number[],
  callShare: [] as number[],
  value: [] as number[],
  exploitability: [] as number[],
}

const start = performance.now()
for (const stack of STACKS) {
  const s = solvePushFold(equity, weights, stack, { target: 0.0005, maxIterations: 40_000 })
  if (s.exploitability > MAX_GAP) {
    throw new Error(`${stack}bb: exploitability ${s.exploitability.toFixed(4)} > ${MAX_GAP}`)
  }
  out.push.push(Array.from(s.push, (p) => Math.round(p * 100)))
  out.call.push(Array.from(s.call, (c) => Math.round(c * 100)))
  out.pushShare.push(Number(share(s.push).toFixed(4)))
  out.callShare.push(Number(share(s.call).toFixed(4)))
  out.value.push(Number(s.value.toFixed(4)))
  out.exploitability.push(Number(s.exploitability.toFixed(5)))
  console.log(
    `${String(stack).padStart(2)}bb  push ${(share(s.push) * 100).toFixed(1)}%  call ${(share(s.call) * 100).toFixed(1)}%  SB EV ${s.value.toFixed(3)}bb  gap ${s.exploitability.toFixed(5)}  (${s.iterations} it)`,
  )
}
writeFileSync('src/engine/data/pushfold.json', JSON.stringify(out) + '\n')
console.log(
  `wrote src/engine/data/pushfold.json in ${((performance.now() - start) / 1000).toFixed(1)}s`,
)
