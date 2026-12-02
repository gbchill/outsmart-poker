import { choose } from './equity.ts'

/*
 * Conventions used across the app (and in every explanation):
 *   P = the pot before the opponent bets
 *   B = the opponent's bet
 *   C = what hero must put in to call (usually C = B)
 */

/** Break-even equity for a call: C / (P + B + C). P=100, B=50 → 25%. */
export function requiredEquity(pot: number, bet: number, call: number = bet): number {
  return call / (pot + bet + call)
}

/** Pot odds as the x in "x : 1": (P + B) / C. P=100, B=50 → 3. */
export function potOddsRatio(pot: number, bet: number, call: number = bet): number {
  return (pot + bet) / call
}

/** "x : 1 against" → probability. 4:1 → 20%. */
export function oddsAgainstToProbability(x: number): number {
  return 1 / (x + 1)
}

/** Probability → "x : 1 against". 20% → 4. */
export function probabilityToOddsAgainst(p: number): number {
  return (1 - p) / p
}

/** Unseen cards from hero's view: 47 on the flop, 46 on the turn. */
export function unseenCards(boardSize: 3 | 4): number {
  return 52 - 2 - boardSize
}

/**
 * Exact chance to hit at least one out.
 * One card: outs / unseen. Two cards: 1 − C(unseen − outs, 2) / C(unseen, 2).
 */
export function hitProbability(outs: number, unseen: number, cardsToCome: 1 | 2): number {
  if (outs <= 0) return 0
  if (cardsToCome === 1) return outs / unseen
  return 1 - choose(unseen - outs, 2) / choose(unseen, 2)
}

/**
 * The rule of 2 and 4, as a fraction. With `corrected`, two-card odds above
 * 8 outs use 4·outs − (outs − 8), which tracks the exact value more closely.
 */
export function ruleOf2And4(outs: number, cardsToCome: 1 | 2, corrected = false): number {
  if (cardsToCome === 1) return (2 * outs) / 100
  const estimate = corrected && outs > 8 ? 4 * outs - (outs - 8) : 4 * outs
  return Math.min(estimate, 100) / 100
}
