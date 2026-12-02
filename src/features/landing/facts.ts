import { choose } from '../../engine/equity.ts'
import { ALL_CLASSES } from '../../engine/combos.ts'
import { PUSHFOLD_STACKS, chartSummary } from '../../engine/pushfoldCharts.ts'

/*
 * The landing page's numbers, computed from the engine rather than typed in,
 * so they can't drift from what the code does. Each one is backed by a test:
 * evaluator.test.ts ranks all five-card hands, equity.test.ts enumerates
 * every board, pushfold.test.ts checks the matrix and the solver.
 */

/** Largest distance from Nash across the shipped push/fold charts, rounded up. */
const worstGap = Math.max(...PUSHFOLD_STACKS.map((s) => chartSummary(s).exploitability))

export const ENGINE_FACTS = [
  {
    value: choose(52, 5),
    label: 'five-card hands, each ranked and checked against the textbook counts',
  },
  {
    value: choose(48, 5),
    label: 'boards dealt out for every exact heads-up equity, no sampling',
  },
  {
    value: ALL_CLASSES.length ** 2,
    label: 'preflop matchups in the equity table behind the push/fold charts',
  },
  {
    value: PUSHFOLD_STACKS.length,
    label: `push/fold charts, 1bb to 25bb, each within ${(Math.ceil(worstGap * 1e4) / 1e4).toFixed(4)}bb of Nash`,
  },
] as const
