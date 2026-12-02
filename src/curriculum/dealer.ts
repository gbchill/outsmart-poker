import {
  DECK_SIZE,
  makeCard,
  rankOf,
  suitOf,
  type Card,
  type Rank,
  type Suit,
} from '../engine/cards.ts'
import type { Rng } from '../engine/rng.ts'

/**
 * Deals specific or random cards for an exercise without ever dealing the
 * same card twice.
 */
export class Dealer {
  private readonly used = new Uint8Array(DECK_SIZE)
  private readonly rng: Rng

  constructor(rng: Rng) {
    this.rng = rng
  }

  isUsed(card: Card): boolean {
    return this.used[card] === 1
  }

  /** Take these exact cards. Throws if one was already dealt. */
  take(...cards: Card[]): Card[] {
    for (const c of cards) {
      if (this.used[c]) throw new DealConflict()
      this.used[c] = 1
    }
    return cards
  }

  /** Take the card of this rank and suit. */
  exact(rank: Rank, suit: Suit): Card {
    return this.take(makeCard(rank, suit))[0]!
  }

  /** A random undealt card matching the filter. */
  random(filter: (card: Card) => boolean = () => true): Card {
    const options: Card[] = []
    for (let c = 0; c < DECK_SIZE; c++) if (!this.used[c] && filter(c)) options.push(c)
    if (options.length === 0) throw new DealConflict()
    const card = this.rng.pick(options)
    this.used[card] = 1
    return card
  }

  ofRank(rank: Rank, filter: (card: Card) => boolean = () => true): Card {
    return this.random((c) => rankOf(c) === rank && filter(c))
  }

  ofSuit(suit: Suit, filter: (card: Card) => boolean = () => true): Card {
    return this.random((c) => suitOf(c) === suit && filter(c))
  }
}

/** Thrown when a template can't be dealt; the generator just tries again. */
export class DealConflict extends Error {
  constructor() {
    super('Card already dealt')
  }
}

/**
 * Run an attempt until it returns a value. Templates sometimes produce a
 * messy spot (an extra draw, a paired board); those attempts return null and
 * are rejected, so every exercise is clean while the answer still comes
 * from the engine.
 */
export function retry<T>(rng: Rng, attempt: (rng: Rng) => T | null, tries = 400): T {
  for (let i = 0; i < tries; i++) {
    try {
      const result = attempt(rng)
      if (result !== null) return result
    } catch (err) {
      if (!(err instanceof DealConflict)) throw err
    }
  }
  throw new Error('Could not generate an exercise')
}

/** Count of cards per suit, for "no accidental flush draw" checks. */
export function maxSuitCount(cards: readonly Card[]): number {
  const counts = [0, 0, 0, 0]
  for (const c of cards) counts[suitOf(c)]!++
  return Math.max(...counts)
}

export function hasPair(cards: readonly Card[]): boolean {
  const seen = new Set<number>()
  for (const c of cards) {
    if (seen.has(rankOf(c))) return true
    seen.add(rankOf(c))
  }
  return false
}
