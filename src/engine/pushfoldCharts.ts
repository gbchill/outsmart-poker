import { ALL_CLASSES, type HandClass } from './combos.ts'
import charts from './data/pushfold.json' with { type: 'json' }

/*
 * The precomputed heads-up push/fold charts (scripts/build-pushfold.ts):
 * Nash strategies for 1–25bb, SB 0.5 / BB 1, no antes. Frequencies are
 * stored as whole percentages per class.
 */

export const PUSHFOLD_STACKS: readonly number[] = charts.stacks
export const MIN_STACK = PUSHFOLD_STACKS[0]!
export const MAX_STACK = PUSHFOLD_STACKS[PUSHFOLD_STACKS.length - 1]!

const index = new Map(ALL_CLASSES.map((c, i) => [c, i]))
const row = (stack: number) => {
  const i = PUSHFOLD_STACKS.indexOf(stack)
  if (i < 0) throw new Error(`No chart for ${stack}bb (charts cover ${MIN_STACK}–${MAX_STACK}bb)`)
  return i
}

/** How often the small blind shoves this hand at this stack (0–1). */
export function pushFrequency(cls: HandClass, stack: number): number {
  return charts.push[row(stack)]![index.get(cls)!]! / 100
}

/** How often the big blind calls a shove with this hand at this stack (0–1). */
export function callFrequency(cls: HandClass, stack: number): number {
  return charts.call[row(stack)]![index.get(cls)!]! / 100
}

export interface ChartSummary {
  /** Share of all starting hands the SB shoves (combo-weighted). */
  pushShare: number
  /** Share of all starting hands the BB calls with. */
  callShare: number
  /** SB's expected result per hand at equilibrium, in big blinds. */
  value: number
  exploitability: number
}

export function chartSummary(stack: number): ChartSummary {
  const i = row(stack)
  return {
    pushShare: charts.pushShare[i]!,
    callShare: charts.callShare[i]!,
    value: charts.value[i]!,
    exploitability: charts.exploitability[i]!,
  }
}

/**
 * The deepest charted stack at which a hand is still played at least half
 * the time (0 if never): "K7o is a shove up to 18bb".
 */
export function playedUpTo(cls: HandClass, side: 'push' | 'call'): number {
  const freq = side === 'push' ? pushFrequency : callFrequency
  let deepest = 0
  for (const s of PUSHFOLD_STACKS) if (freq(cls, s) >= 0.5) deepest = s
  return deepest
}

/** Every charted stack at which the hand is played at least half the time. */
export function playedStacks(cls: HandClass, side: 'push' | 'call'): number[] {
  const freq = side === 'push' ? pushFrequency : callFrequency
  return PUSHFOLD_STACKS.filter((s) => freq(cls, s) >= 0.5)
}

/**
 * Those stacks as readable ranges. The Nash charts aren't strictly
 * monotone (63s is shoved at 1–2bb and 6–7bb but not in between), so this
 * lists every run instead of claiming a single cut-off:
 * "1–2bb and 6–7bb", "every stack from 1bb to 25bb", "no stack from 1bb to 25bb".
 */
export function stackRangesText(stacks: readonly number[]): string {
  if (stacks.length === 0) return `no stack from ${MIN_STACK}bb to ${MAX_STACK}bb`
  if (stacks.length === PUSHFOLD_STACKS.length) {
    return `every stack from ${MIN_STACK}bb to ${MAX_STACK}bb`
  }
  const runs: [number, number][] = []
  for (const s of stacks) {
    const last = runs[runs.length - 1]
    if (last && last[1] === s - 1) last[1] = s
    else runs.push([s, s])
  }
  const parts = runs.map(([a, b]) => (a === b ? `${a}bb` : `${a}–${b}bb`))
  return parts.length === 1
    ? parts[0]!
    : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}
