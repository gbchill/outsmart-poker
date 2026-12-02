import { DECK_SIZE, assertDistinct, remainingDeck, type Card } from './cards.ts'
import { evaluate } from './evaluator.ts'
import { Rng } from './rng.ts'

export interface PlayerEquity {
  /** Share of boards this player wins outright. */
  win: number
  /** Share of boards this player splits. */
  tie: number
  /** Expected share of the pot: wins plus fractional ties. */
  equity: number
}

export interface EquityResult {
  players: PlayerEquity[]
  /** Boards enumerated (exact) or sampled (Monte Carlo). */
  samples: number
  exact: boolean
  /** Standard error of each player's equity (0 when exact). */
  stdError: number[]
}

/** Two hole cards. */
export type Hand = readonly [Card, Card]

/** Number of ways to choose k items from n. */
export function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0
  let result = 1
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i
  return Math.round(result)
}

/** How many boards an exact run would enumerate. */
export function exactBoardCount(players: number, boardCards: number, deadCards = 0): number {
  return choose(DECK_SIZE - 2 * players - boardCards - deadCards, 5 - boardCards)
}

class Tally {
  readonly wins: Float64Array
  readonly ties: Float64Array
  readonly share: Float64Array
  readonly shareSq: Float64Array
  readonly values: Int32Array
  readonly players: number
  samples = 0

  constructor(players: number) {
    this.players = players
    this.wins = new Float64Array(players)
    this.ties = new Float64Array(players)
    this.share = new Float64Array(players)
    this.shareSq = new Float64Array(players)
    this.values = new Int32Array(players)
  }

  /** Record one showdown, given each player's hand value in `values`. */
  record(): void {
    const { values, players } = this
    let best = -1
    let winners = 0
    for (let p = 0; p < players; p++) {
      const v = values[p]!
      if (v > best) {
        best = v
        winners = 1
      } else if (v === best) winners++
    }
    const portion = 1 / winners
    for (let p = 0; p < players; p++) {
      if (values[p] !== best) continue
      if (winners === 1) this.wins[p]!++
      else this.ties[p]!++
      this.share[p]! += portion
      this.shareSq[p]! += portion * portion
    }
    this.samples++
  }

  result(exact: boolean): EquityResult {
    const n = this.samples
    const players: PlayerEquity[] = []
    const stdError: number[] = []
    for (let p = 0; p < this.players; p++) {
      const mean = this.share[p]! / n
      players.push({ win: this.wins[p]! / n, tie: this.ties[p]! / n, equity: mean })
      const variance = Math.max(0, this.shareSq[p]! / n - mean * mean)
      stdError.push(exact ? 0 : Math.sqrt(variance / n))
    }
    return { players, samples: n, exact, stdError }
  }
}

function validate(hands: readonly Hand[], board: readonly Card[], dead: readonly Card[]): void {
  if (hands.length < 2) throw new Error('Need at least two hands')
  if (board.length > 5) throw new Error('A board has at most five cards')
  for (const hand of hands) if (hand.length !== 2) throw new Error('Each hand needs two cards')
  assertDistinct([...hands.flat(), ...board, ...dead])
}

/**
 * Exact equity: enumerate every possible completion of the board.
 * Heads-up preflop that is C(48,5) = 1,712,304 boards.
 */
export function equityExact(
  hands: readonly Hand[],
  board: readonly Card[] = [],
  dead: readonly Card[] = [],
): EquityResult {
  validate(hands, board, dead)
  const players = hands.length
  const deck = remainingDeck([...hands.flat(), ...board, ...dead])
  const need = 5 - board.length
  const tally = new Tally(players)

  // Each player's 7-card buffer: hole cards, the known board, then the runout.
  const buffers = hands.map((hand) => {
    const buf = new Uint8Array(7)
    buf[0] = hand[0]
    buf[1] = hand[1]
    board.forEach((card, i) => (buf[2 + i] = card))
    return buf
  })
  const firstOpen = 2 + board.length

  const showdown = () => {
    for (let p = 0; p < players; p++) tally.values[p] = evaluate(buffers[p]!, 7)
    tally.record()
  }

  if (need === 0) {
    showdown()
    return tally.result(true)
  }

  // Iterate over all `need`-card combinations of the remaining deck.
  const n = deck.length
  const idx = Array.from({ length: need }, (_, i) => i)
  for (;;) {
    for (let j = 0; j < need; j++) {
      const card = deck[idx[j]!]!
      for (let p = 0; p < players; p++) buffers[p]![firstOpen + j] = card
    }
    showdown()

    let j = need - 1
    while (j >= 0 && idx[j] === n - need + j) j--
    if (j < 0) break
    idx[j]!++
    for (let k = j + 1; k < need; k++) idx[k] = idx[k - 1]! + 1
  }
  return tally.result(true)
}

export interface MonteCarloOptions {
  samples?: number
  seed?: number
  dead?: readonly Card[]
}

/**
 * Monte Carlo equity where each player holds a range (a list of possible
 * hands). A single known hand is just a range of one. Card removal is
 * respected: hands that collide with each other or the board are skipped.
 */
export function equityMonteCarlo(
  ranges: readonly (readonly Hand[])[],
  board: readonly Card[] = [],
  { samples = 100_000, seed = 1, dead = [] }: MonteCarloOptions = {},
): EquityResult {
  if (ranges.length < 2) throw new Error('Need at least two players')
  if (ranges.some((r) => r.length === 0)) throw new Error('Every range needs at least one hand')
  assertDistinct([...board, ...dead])

  const rng = new Rng(seed)
  const players = ranges.length
  const tally = new Tally(players)
  const fixed = new Uint8Array(DECK_SIZE)
  for (const c of board) fixed[c] = 1
  for (const c of dead) fixed[c] = 1

  const used = new Uint8Array(DECK_SIZE)
  const runout = new Uint8Array(5)
  const buffers = Array.from({ length: players }, () => new Uint8Array(7))
  const need = 5 - board.length
  let attempts = 0

  while (tally.samples < samples) {
    if (++attempts > samples * 50) {
      throw new Error('Ranges conflict too often with each other or the board')
    }
    used.set(fixed)

    // Deal each player a hand from their range, avoiding collisions.
    let ok = true
    for (let p = 0; p < players && ok; p++) {
      const range = ranges[p]!
      const hand = range[Math.floor(rng.next() * range.length)]!
      if (used[hand[0]] || used[hand[1]]) {
        ok = false
        break
      }
      used[hand[0]] = 1
      used[hand[1]] = 1
      const buf = buffers[p]!
      buf[0] = hand[0]
      buf[1] = hand[1]
    }
    if (!ok) continue

    // Complete the board with random unused cards.
    for (let j = 0; j < need; j++) {
      let card: number
      do card = Math.floor(rng.next() * DECK_SIZE)
      while (used[card])
      used[card] = 1
      runout[j] = card
    }

    for (let p = 0; p < players; p++) {
      const buf = buffers[p]!
      for (let i = 0; i < board.length; i++) buf[2 + i] = board[i]!
      for (let j = 0; j < need; j++) buf[2 + board.length + j] = runout[j]!
      tally.values[p] = evaluate(buf, 7)
    }
    tally.record()
  }
  return tally.result(false)
}

/**
 * Equity for known hands: exact when the enumeration is small enough,
 * otherwise Monte Carlo.
 */
export function equity(
  hands: readonly Hand[],
  board: readonly Card[] = [],
  {
    maxExactBoards = 2_000_000,
    samples = 200_000,
    seed = 1,
    dead = [],
  }: MonteCarloOptions & {
    maxExactBoards?: number
  } = {},
): EquityResult {
  const boards = exactBoardCount(hands.length, board.length, dead.length)
  if (boards <= maxExactBoards) return equityExact(hands, board, dead)
  return equityMonteCarlo(
    hands.map((h) => [h]),
    board,
    { samples, seed, dead },
  )
}
