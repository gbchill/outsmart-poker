/**
 * Checks the shipped push/fold charts against an exact preflop equity table.
 *
 * The charts are solved on a sampled table (scripts/build-preflop-matrix.ts),
 * so "within 0.0005bb of Nash" is measured against an estimate. This builds
 * the same 169 × 169 table exactly and measures every chart again. Too slow
 * for CI (6 to 9 minutes); run with
 *   npm run verify:pushfold
 *
 * The table is counted board by board: deal a five-card board, rank all 1,081
 * two-card hands on it once, then compare every pair of hands that share no
 * card. Boards that differ only by relabelling suits give the same counts per
 * class, so one board of each suit pattern is dealt and weighted by how many
 * it stands for: 134,459 boards instead of 2,598,960.
 */
import { readFileSync } from 'node:fs'
import { ALL_CLASSES, handClassOf } from '../src/engine/combos.ts'
import { evaluate } from '../src/engine/evaluator.ts'
import { CLASS_COUNT, PushFoldGame, comboPairWeights } from '../src/engine/pushfold.ts'
import { PUSHFOLD_STACKS, callFrequency, pushFrequency } from '../src/engine/pushfoldCharts.ts'

/** The distance from equilibrium the README and MATH.md promise for every chart. */
const MAX_GAP = 0.0005
/** C(52, 5) boards, and C(48, 5) of them left once two hands are dealt. */
const BOARDS = 2_598_960
const RUNOUTS = 1_712_304
/** The sampled table's documented standard error per cell, and a 5σ bound on its worst cell. */
const SAMPLED_SE = 0.0029
const N = CLASS_COUNT
const HANDS = 1326

const classIndex = new Map(ALL_CLASSES.map((c, i) => [c, i]))
const idx = (cls: string) => classIndex.get(cls)!

// Every two-card hand: its cards, its class, and its cards as a 52-bit mask in two halves.
const cardA = new Uint8Array(HANDS)
const cardB = new Uint8Array(HANDS)
const classOf = new Int32Array(HANDS)
const maskLo = new Int32Array(HANDS)
const maskHi = new Int32Array(HANDS)
const bit = (card: number) => 1 << (card < 26 ? card : card - 26)
for (let a = 0, h = 0; a < 52; a++)
  for (let b = a + 1; b < 52; b++, h++) {
    cardA[h] = a
    cardB[h] = b
    classOf[h] = idx(handClassOf(a, b))
    for (const card of [a, b]) {
      if (card < 26) maskLo[h]! |= bit(card)
      else maskHi[h]! |= bit(card)
    }
  }

/** All 24 ways to relabel the four suits. */
const SUIT_PERMUTATIONS: number[][] = []
for (let a = 0; a < 4; a++)
  for (let b = 0; b < 4; b++)
    for (let c = 0; c < 4; c++)
      for (let d = 0; d < 4; d++)
        if (new Set([a, b, c, d]).size === 4) SUIT_PERMUTATIONS.push([a, b, c, d])

/** A board as one number, the same for any order of its cards. */
const boardKey = (cards: number[]) => cards.sort((x, y) => x - y).reduce((k, c) => k * 52 + c, 0)

/**
 * How many boards this one stands for, or 0 if a relabelling of its suits
 * comes earlier (that one is dealt instead).
 */
function orbitSize(board: readonly number[]): number {
  const own = boardKey([...board])
  const keys = new Set<number>()
  for (const perm of SUIT_PERMUTATIONS) {
    const key = boardKey(board.map((card) => (card & ~3) | perm[card & 3]!))
    if (key < own) return 0
    keys.add(key)
  }
  return keys.size
}

// win[i·N + j]: weighted (board, hand, hand) triples where class i beats class j.
const win = new Float64Array(N * N)
const tie = new Float64Array(N * N)
const values = new Int32Array(HANDS)
const live = new Int32Array(HANDS)
const seven = new Uint8Array(7)

const start = performance.now()
let dealt = 0
let stoodFor = 0
for (let a = 0; a < 48; a++) {
  for (let b = a + 1; b < 52; b++)
    for (let c = b + 1; c < 52; c++)
      for (let d = c + 1; d < 52; d++)
        for (let e = d + 1; e < 52; e++) {
          const board = [a, b, c, d, e]
          const weight = orbitSize(board)
          if (weight === 0) continue
          dealt++
          stoodFor += weight

          let boardLo = 0
          let boardHi = 0
          for (let i = 0; i < 5; i++) {
            const card = board[i]!
            seven[2 + i] = card
            if (card < 26) boardLo |= bit(card)
            else boardHi |= bit(card)
          }

          // Rank every hand that doesn't use a board card.
          let n = 0
          for (let h = 0; h < HANDS; h++) {
            if ((maskLo[h]! & boardLo) | (maskHi[h]! & boardHi)) continue
            seven[0] = cardA[h]!
            seven[1] = cardB[h]!
            values[h] = evaluate(seven, 7)
            live[n++] = h
          }

          // Every pair of those hands that can be dealt together is one showdown.
          for (let x = 0; x < n; x++) {
            const h1 = live[x]!
            const v1 = values[h1]!
            const lo1 = maskLo[h1]!
            const hi1 = maskHi[h1]!
            const c1 = classOf[h1]!
            for (let y = x + 1; y < n; y++) {
              const h2 = live[y]!
              if ((lo1 & maskLo[h2]!) | (hi1 & maskHi[h2]!)) continue
              const v2 = values[h2]!
              const c2 = classOf[h2]!
              if (v1 > v2) win[c1 * N + c2]! += weight
              else if (v1 < v2) win[c2 * N + c1]! += weight
              else {
                tie[c1 * N + c2]! += weight
                tie[c2 * N + c1]! += weight
              }
            }
          }
        }
  if (a % 4 === 3) {
    const seconds = ((performance.now() - start) / 1000).toFixed(0)
    process.stdout.write(`first card ${a + 1}/48  ${seconds}s elapsed\n`)
  }
}

const failures: string[] = []
const check = (ok: boolean, message: string) => {
  if (!ok) failures.push(message)
}

console.log(
  `\ndealt ${dealt.toLocaleString('en-US')} boards standing for ${stoodFor.toLocaleString('en-US')}`,
)
check(stoodFor === BOARDS, `boards stand for ${stoodFor}, expected ${BOARDS}`)

// Every way to deal two classes and a board must have been counted exactly once.
const weights = comboPairWeights()
const exact = new Float64Array(N * N)
let wrongTotals = 0
for (let i = 0; i < N; i++) {
  exact[i * N + i] = 0.5
  for (let j = 0; j < N; j++) {
    if (i === j) continue
    const k = i * N + j
    const total = win[k]! + win[j * N + i]! + tie[k]!
    if (total !== weights[k]! * RUNOUTS) wrongTotals++
    exact[k] = (win[k]! + tie[k]! / 2) / total
  }
}
check(wrongTotals === 0, `${wrongTotals} cells don't total combo pairs × ${RUNOUTS}`)
console.log(
  `counts per cell equal combo pairs × ${RUNOUTS.toLocaleString('en-US')}: ${wrongTotals === 0 ? 'ok' : 'BAD'}`,
)

// A second opinion on the method: cells enumerated hand by hand with equityExact.
const KNOWN: [string, string, number][] = [
  ['AKo', 'QQ', 0.43242],
  ['JTs', 'AA', 0.2116],
  ['72o', 'AA', 0.118],
  ['T9s', '22', 0.53639],
]
for (const [a, b, expected] of KNOWN) {
  const got = exact[idx(a) * N + idx(b)]!
  const ok = Math.abs(got - expected) < 0.00001
  check(ok, `${a} v ${b}: ${got.toFixed(5)}, expected ${expected}`)
  console.log(`${ok ? 'ok ' : 'BAD'} ${a} v ${b}  ${(got * 100).toFixed(3)}%`)
}

// The sampled table the charts were solved on: is it the exact one plus noise?
const sampled = (
  JSON.parse(readFileSync('src/engine/data/preflop-equity.json', 'utf8')) as { equity: number[] }
).equity
let sum = 0
let squares = 0
let worst = 0
let cells = 0
for (let i = 0; i < N; i++)
  for (let j = i + 1; j < N; j++) {
    const error = sampled[i * N + j]! / 10000 - exact[i * N + j]!
    sum += error
    squares += error * error
    worst = Math.max(worst, Math.abs(error))
    cells++
  }
const mean = sum / cells
const rms = Math.sqrt(squares / cells)
const percent = (x: number, digits: number) => `${(x * 100).toFixed(digits)}%`
console.log(
  `\nsampled table against exact, ${cells.toLocaleString('en-US')} cells: ` +
    `mean error ${percent(mean, 4)}, typical ${percent(rms, 2)}, worst ${percent(worst, 2)}`,
)
check(Math.abs(mean) < 0.0001, `sampled table is biased by ${percent(mean, 4)}`)
check(rms <= SAMPLED_SE, `sampled table's typical error ${percent(rms, 2)} is above its claim`)
check(worst <= 5 * SAMPLED_SE, `sampled table's worst cell is off by ${percent(worst, 2)}`)

// The charts themselves, measured against exact equities.
console.log('\nstack  distance from equilibrium against exact equities')
let worstGap = 0
for (const stack of PUSHFOLD_STACKS) {
  const push = ALL_CLASSES.map((cls) => pushFrequency(cls, stack))
  const call = ALL_CLASSES.map((cls) => callFrequency(cls, stack))
  const gap = new PushFoldGame(exact, weights, stack).exploitability(push, call)
  worstGap = Math.max(worstGap, gap)
  const ok = gap <= MAX_GAP
  check(ok, `${stack}bb chart is ${gap.toFixed(5)}bb from equilibrium`)
  console.log(`${ok ? 'ok ' : 'BAD'} ${String(stack).padStart(2)}bb  ${gap.toFixed(5)}bb`)
}

const minutes = ((performance.now() - start) / 60000).toFixed(1)
console.log(`\nworst chart: ${worstGap.toFixed(5)}bb a hand (limit ${MAX_GAP}bb), ${minutes} min`)
if (failures.length > 0) {
  for (const failure of failures) console.error(`FAILED: ${failure}`)
  process.exit(1)
}
console.log('Every push/fold chart holds up against exact equities.')
