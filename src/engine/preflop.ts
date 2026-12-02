import { TOTAL_COMBOS } from './combos.ts'
import { choose } from './equity.ts'

/*
 * Preflop and flop probabilities, counted with combinations rather than
 * memorised. Every function here is checked against brute-force enumeration
 * in preflop.test.ts.
 */

/** Distinct flops from the 50 cards hero can't see: C(50, 3) = 19,600. */
export const FLOPS = choose(50, 3)

/** Two-card hands villain can hold once hero's two cards are removed: C(50, 2) = 1,225. */
export const VILLAIN_HANDS = choose(50, 2)

/** Being dealt any pocket pair: 13 ranks × 6 combos = 78 of 1,326 (1 in 17). */
export function pocketPairChance(): number {
  return (13 * choose(4, 2)) / TOTAL_COMBOS
}

/** Being dealt one particular pair, like AA: 6 of 1,326 (1 in 221). */
export function specificPairChance(): number {
  return choose(4, 2) / TOTAL_COMBOS
}

/** Being dealt two cards of the same suit: 4 suits × C(13, 2) = 312 of 1,326. */
export function suitedChance(): number {
  return (4 * choose(13, 2)) / TOTAL_COMBOS
}

/** Being dealt one particular unpaired hand: AKs = 4, AKo = 12, AK (either) = 16 combos. */
export function specificUnpairedChance(kind: 'suited' | 'offsuit' | 'any'): number {
  const combos = kind === 'suited' ? 4 : kind === 'offsuit' ? 12 : 16
  return combos / TOTAL_COMBOS
}

/**
 * Flopping a set or better with a pocket pair: at least one of the two
 * remaining cards of the rank appears. 1 − C(48, 3) / C(50, 3) ≈ 11.8%.
 */
export function setOnFlopChance(): number {
  return 1 - choose(48, 3) / FLOPS
}

/** Flopping a flush with two suited cards: all three flop cards from the 11 left in the suit. */
export function flushOnFlopChance(): number {
  return choose(11, 3) / FLOPS
}

/** Flopping a flush draw with two suited cards: exactly two of the 11, plus one of the other 39. */
export function flushDrawOnFlopChance(): number {
  return (choose(11, 2) * choose(39, 1)) / FLOPS
}

/**
 * An unpaired hand pairs at least one of its cards on the flop: one of the
 * six cards matching hero's ranks appears. 1 − C(44, 3) / C(50, 3) ≈ 32.4%.
 */
export function pairOnFlopChance(): number {
  return 1 - choose(44, 3) / FLOPS
}

/**
 * Villain holding one particular pair when hero holds `blocked` cards of
 * that rank: C(4 − blocked, 2) of the 1,225 hands left. Hero's own cards
 * are the blockers.
 */
export function villainPairChance(blocked: 0 | 1 | 2): number {
  return choose(4 - blocked, 2) / VILLAIN_HANDS
}

/** "1 in n" for a probability. */
export function oneIn(probability: number): number {
  return 1 / probability
}
