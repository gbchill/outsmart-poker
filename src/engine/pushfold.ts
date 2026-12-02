import { ALL_CLASSES, combosOf } from './combos.ts'

/*
 * Heads-up push/fold. The small blind (0.5bb posted) either folds or moves
 * all-in for S big blinds; the big blind (1bb posted) calls or folds. No
 * antes, no limping. Payoffs to the small blind, in big blinds:
 *
 *   SB folds                      −0.5
 *   SB shoves, BB folds           +1
 *   SB shoves, BB calls           S · (2 · equity − 1)
 *
 * Hands are the 169 classes, weighted by how many combo pairs can be dealt
 * together (card removal: holding an ace makes villain's aces rarer). The
 * game is zero-sum, so a Nash equilibrium exists; we find one with CFR+
 * and measure the result with exact best responses.
 */

export const CLASS_COUNT = ALL_CLASSES.length

/** w[i·169 + j]: ordered combo pairs (SB holds class i, BB holds class j) that share no card. */
export function comboPairWeights(): Float64Array {
  const combos = ALL_CLASSES.map((c) => combosOf(c))
  const w = new Float64Array(CLASS_COUNT * CLASS_COUNT)
  for (let i = 0; i < CLASS_COUNT; i++)
    for (let j = 0; j < CLASS_COUNT; j++) {
      let n = 0
      for (const [a, b] of combos[i]!)
        for (const [c, d] of combos[j]!) if (a !== c && a !== d && b !== c && b !== d) n++
      w[i * CLASS_COUNT + j] = n
    }
  return w
}

export interface PushFoldStrategy {
  /** Probability the SB shoves each class (ALL_CLASSES order). */
  push: Float64Array
  /** Probability the BB calls a shove with each class. */
  call: Float64Array
}

export interface PushFoldSolution extends PushFoldStrategy {
  stack: number
  /** The SB's expected result per hand, in big blinds, at equilibrium. */
  value: number
  /** How much both players together could gain by deviating (bb/hand). 0 at an exact equilibrium. */
  exploitability: number
  iterations: number
}

/**
 * One stack size of the game. `equity[i·169 + j]` is class i's all-in
 * equity against class j (0–1).
 */
export class PushFoldGame {
  readonly stack: number
  private readonly w: Float64Array
  /** SB's payoff when called: S · (2e − 1). */
  private readonly called: Float64Array
  private readonly total: number

  constructor(equity: ArrayLike<number>, weights: Float64Array, stack: number) {
    this.stack = stack
    this.w = weights
    this.called = new Float64Array(CLASS_COUNT * CLASS_COUNT)
    for (let k = 0; k < this.called.length; k++) this.called[k] = stack * (2 * equity[k]! - 1)
    this.total = weights.reduce((s, x) => s + x, 0)
  }

  /** SB's expected result (bb) when both play these strategies. */
  value(push: ArrayLike<number>, call: ArrayLike<number>): number {
    let v = 0
    for (let i = 0; i < CLASS_COUNT; i++) {
      let shove = 0
      let rows = 0
      for (let j = 0; j < CLASS_COUNT; j++) {
        const k = i * CLASS_COUNT + j
        const w = this.w[k]!
        rows += w
        shove += w * (call[j]! * this.called[k]! + (1 - call[j]!))
      }
      v += push[i]! * shove + (1 - push[i]!) * -0.5 * rows
    }
    return v / this.total
  }

  /** Shove expectation and fold expectation for each SB class against a calling strategy. */
  sbActionValues(call: ArrayLike<number>): { shove: Float64Array; fold: Float64Array } {
    const shove = new Float64Array(CLASS_COUNT)
    const fold = new Float64Array(CLASS_COUNT)
    for (let i = 0; i < CLASS_COUNT; i++) {
      let s = 0
      let rows = 0
      for (let j = 0; j < CLASS_COUNT; j++) {
        const k = i * CLASS_COUNT + j
        const w = this.w[k]!
        rows += w
        s += w * (call[j]! * this.called[k]! + (1 - call[j]!))
      }
      shove[i] = s
      fold[i] = -0.5 * rows
    }
    return { shove, fold }
  }

  /** BB's call and fold expectations (BB's own view) for each class against a shoving range. */
  bbActionValues(push: ArrayLike<number>): { call: Float64Array; fold: Float64Array } {
    const call = new Float64Array(CLASS_COUNT)
    const fold = new Float64Array(CLASS_COUNT)
    for (let j = 0; j < CLASS_COUNT; j++) {
      let c = 0
      let f = 0
      for (let i = 0; i < CLASS_COUNT; i++) {
        const k = i * CLASS_COUNT + j
        const reach = this.w[k]! * push[i]!
        c -= reach * this.called[k]!
        f -= reach
      }
      call[j] = c
      fold[j] = f
    }
    return { call, fold }
  }

  /** The SB's best reply to a calling strategy, and what it earns. */
  sbBestResponse(call: ArrayLike<number>): { push: Float64Array; value: number } {
    const { shove, fold } = this.sbActionValues(call)
    const push = new Float64Array(CLASS_COUNT)
    let v = 0
    for (let i = 0; i < CLASS_COUNT; i++) {
      push[i] = shove[i]! >= fold[i]! ? 1 : 0
      v += Math.max(shove[i]!, fold[i]!)
    }
    return { push, value: v / this.total }
  }

  /** The BB's best reply to a shoving range, and the SB's result against it. */
  bbBestResponse(push: ArrayLike<number>): { call: Float64Array; value: number } {
    const values = this.bbActionValues(push)
    const call = new Float64Array(CLASS_COUNT)
    for (let j = 0; j < CLASS_COUNT; j++) call[j] = values.call[j]! >= values.fold[j]! ? 1 : 0
    return { call, value: this.value(push, call) }
  }

  /** Nash gap: what the SB gains by best-responding plus what the BB gains. 0 at equilibrium. */
  exploitability(push: ArrayLike<number>, call: ArrayLike<number>): number {
    return this.sbBestResponse(call).value - this.bbBestResponse(push).value
  }
}

/** Regret matching for a two-action decision: chance of the first action. */
const matched = (first: number, second: number) =>
  first + second > 0 ? first / (first + second) : 0.5

/**
 * Solve one stack size with CFR+ (regret matching+, alternating updates,
 * linearly weighted averages). Stops when the average strategy is within
 * `target` bb of an equilibrium or after `maxIterations`.
 */
export function solvePushFold(
  equity: ArrayLike<number>,
  weights: Float64Array,
  stack: number,
  { target = 0.0005, maxIterations = 20_000, checkEvery = 50 } = {},
): PushFoldSolution {
  const game = new PushFoldGame(equity, weights, stack)
  const n = CLASS_COUNT
  const sbRegret = { push: new Float64Array(n), fold: new Float64Array(n) }
  const bbRegret = { call: new Float64Array(n), fold: new Float64Array(n) }
  const push = new Float64Array(n).fill(0.5)
  const call = new Float64Array(n).fill(0.5)
  const avgPush = new Float64Array(n)
  const avgCall = new Float64Array(n)
  let weightSum = 0
  let iterations = 0
  let gap = Infinity

  for (let t = 1; t <= maxIterations; t++) {
    iterations = t
    // Small blind.
    const sb = game.sbActionValues(call)
    for (let i = 0; i < n; i++) {
      const u = push[i]! * sb.shove[i]! + (1 - push[i]!) * sb.fold[i]!
      sbRegret.push[i] = Math.max(0, sbRegret.push[i]! + sb.shove[i]! - u)
      sbRegret.fold[i] = Math.max(0, sbRegret.fold[i]! + sb.fold[i]! - u)
      push[i] = matched(sbRegret.push[i]!, sbRegret.fold[i]!)
    }
    // Big blind, against the updated shoving range.
    const bb = game.bbActionValues(push)
    for (let j = 0; j < n; j++) {
      const u = call[j]! * bb.call[j]! + (1 - call[j]!) * bb.fold[j]!
      bbRegret.call[j] = Math.max(0, bbRegret.call[j]! + bb.call[j]! - u)
      bbRegret.fold[j] = Math.max(0, bbRegret.fold[j]! + bb.fold[j]! - u)
      call[j] = matched(bbRegret.call[j]!, bbRegret.fold[j]!)
    }
    // Linear averaging: later iterations count more.
    weightSum += t
    for (let k = 0; k < n; k++) {
      avgPush[k] = avgPush[k]! + t * push[k]!
      avgCall[k] = avgCall[k]! + t * call[k]!
    }
    if (t % checkEvery === 0) {
      gap = game.exploitability(
        avgPush.map((x) => x / weightSum),
        avgCall.map((x) => x / weightSum),
      )
      if (gap <= target) break
    }
  }

  const finalPush = avgPush.map((x) => x / weightSum)
  const finalCall = avgCall.map((x) => x / weightSum)
  return {
    stack,
    push: finalPush,
    call: finalCall,
    value: game.value(finalPush, finalCall),
    exploitability: game.exploitability(finalPush, finalCall),
    iterations,
  }
}
