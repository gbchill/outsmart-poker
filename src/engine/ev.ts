/*
 * Expected-value formulas. P = pot before the bet, B = the bet, C = the call.
 * Money already in the pot is not "ours", so EVs are measured from the moment
 * of the decision.
 */

/** EV of calling: equity × final pot − cost of the call. */
export function evCall(pot: number, bet: number, equity: number, call: number = bet): number {
  return equity * (pot + bet + call) - call
}

/** EV of a pure bluff (no equity when called): f·P − (1 − f)·B. */
export function evBluff(pot: number, bet: number, foldFrequency: number): number {
  return foldFrequency * pot - (1 - foldFrequency) * bet
}

/** How often a pure bluff must work to break even (alpha): B / (P + B). */
export function breakEvenFoldFrequency(pot: number, bet: number): number {
  return bet / (pot + bet)
}

/** Minimum defense frequency: P / (P + B). Defend less and any two cards can bluff profitably. */
export function minimumDefenseFrequency(pot: number, bet: number): number {
  return pot / (pot + bet)
}

/**
 * River bluffing frequency that makes a bluff-catcher indifferent: B / (P + 2B)
 * of the betting range should be bluffs. A pot-sized bet → one third.
 */
export function optimalBluffShare(pot: number, bet: number): number {
  return bet / (pot + 2 * bet)
}

/** Value : bluff combos for that frequency, as x in "x : 1": (P + B) / B. */
export function valueToBluffRatio(pot: number, bet: number): number {
  return (pot + bet) / bet
}

/**
 * Implied odds: how much more hero must win on later streets, when the draw
 * comes in, for a call with too-low equity to break even.
 * Returns 0 when the call is already profitable.
 */
export function impliedOddsNeeded(
  pot: number,
  bet: number,
  equity: number,
  call: number = bet,
): number {
  if (equity <= 0) return Number.POSITIVE_INFINITY
  return Math.max(0, (call * (1 - equity)) / equity - (pot + bet))
}

/**
 * EV of a semi-bluff: hero bets B into P. Villain folds with frequency f;
 * when called, hero has `equityWhenCalled` of the final pot P + 2B.
 */
export function evSemiBluff(
  pot: number,
  bet: number,
  foldFrequency: number,
  equityWhenCalled: number,
): number {
  return foldFrequency * pot + (1 - foldFrequency) * (equityWhenCalled * (pot + 2 * bet) - bet)
}

/**
 * How often villain must fold for a semi-bluff to break even. When called,
 * the bet is worth X = eq·(P + 2B) − B; folds must cover that loss:
 * f·P + (1 − f)·X = 0  →  f = −X / (P − X). Returns 0 when the bet already
 * makes money even if it is always called.
 */
export function semiBluffBreakEvenFold(pot: number, bet: number, equityWhenCalled: number): number {
  const whenCalled = equityWhenCalled * (pot + 2 * bet) - bet
  if (whenCalled >= 0) return 0
  return -whenCalled / (pot - whenCalled)
}
