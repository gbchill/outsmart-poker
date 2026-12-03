import { ALL_CLASSES, type HandClass } from '../../engine/combos.ts'
import {
  callFrequency,
  chartSummary,
  playedStacks,
  playedUpTo,
  pushFrequency,
  stackRangesText,
} from '../../engine/pushfoldCharts.ts'
import type { Rng } from '../../engine/rng.ts'
import { cardsText, pct } from '../text.ts'
import type { Generator, GridVisual } from '../types.ts'
import { dealClass } from './preflop.ts'

const bb = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}bb`

/* ---------- Skill: why short stacks shove ---------- */

/** Unit 10 · Why push/fold: the price of a shove, and why raising then folding is a leak. */
export const whyPushFold: Generator = (rng, tier) => {
  const mode =
    tier === 0
      ? 'call-shove'
      : tier === 1
        ? rng.pick(['call-shove', 'raise-then-shove'] as const)
        : rng.pick(['call-shove', 'raise-then-shove', 'bluff-shove'] as const)
  const stack = tier === 0 ? rng.pick([5, 6, 8, 10, 12, 15, 20, 25]) : rng.int(6, 20)

  if (mode === 'call-shove') {
    const need = (stack - 1) / (2 * stack)
    return {
      kind: 'numeric',
      context: `Heads-up, ${bb(stack)} stacks. The small blind moves all-in.`,
      prompt: 'You’re in the big blind with 1bb posted. How much **equity** do you need to call?',
      table: {
        villain: 'hidden',
        villainLabel: 'SB · all-in',
        villainBet: stack,
        heroBet: 1,
        unit: 'bb',
        slots: 0,
      },
      answer: Number((need * 100).toFixed(1)),
      tolerance: tier <= 1 ? 1 : 0.6,
      unit: '%',
      hint: 'You call the shove minus your posted blind. The final pot is both whole stacks.',
      solution: [
        {
          text: `You already posted 1bb, so the call is ${bb(stack - 1)}. If you call, the pot holds both stacks.`,
          math: `${bb(stack - 1)} ÷ ${bb(2 * stack)} = ${pct(need)}`,
        },
        { text: 'Close to 50%: a shove gives the caller a poor price, so only strong hands call.' },
      ],
      answerLabel: pct(need),
    }
  }

  if (mode === 'raise-then-shove') {
    // Only at 6–12bb: deeper than that a raise is a small part of the stack
    // and raising then folding is normal play, so the lesson wouldn't hold.
    const short = 6 + ((stack - 6) % 7)
    const need = (short - 2.5) / (2 * short)
    return {
      kind: 'numeric',
      context: `Heads-up, ${bb(short)} stacks. You raise to 2.5bb from the small blind and the big blind moves all-in.`,
      prompt: 'How much **equity** do you need to call?',
      table: {
        villain: 'hidden',
        villainLabel: 'BB · all-in',
        villainBet: short,
        heroBet: 2.5,
        unit: 'bb',
        slots: 0,
      },
      answer: Number((need * 100).toFixed(1)),
      tolerance: tier <= 1 ? 1 : 0.6,
      unit: '%',
      hint: 'Your 2.5bb is already in the pot. Divide what’s left to call by the final pot.',
      solution: [
        {
          text: `You call the rest of your stack: ${bb(short - 2.5)} more, for a ${bb(2 * short)} pot.`,
          math: `${bb(short - 2.5)} ÷ ${bb(2 * short)} = ${pct(need)}`,
        },
        {
          text: `Folding now throws away ${pct(2.5 / short)} of your stack, and calling needs only ${pct(need)}. That's why short stacks shove instead of raising: the raise already commits you.`,
        },
      ],
      answerLabel: pct(need),
    }
  }

  const fold = (stack - 0.5) / (stack + 1)
  return {
    kind: 'numeric',
    context: `Heads-up, ${bb(stack)} stacks. You shove from the small blind with a hand that never wins if called.`,
    prompt: 'How often must the big blind **fold** for the shove to break even?',
    table: {
      villain: 'hidden',
      villainLabel: 'BB',
      villainBet: 1,
      heroBet: stack,
      unit: 'bb',
      slots: 0,
    },
    answer: Number((fold * 100).toFixed(1)),
    tolerance: 1,
    unit: '%',
    hint: 'Compare with folding (−0.5bb). A fold by the BB wins 1.5bb more; a call loses the rest of your stack.',
    solution: [
      {
        text: `Against folding your small blind: when the BB folds you gain 1.5bb, when it calls you lose ${bb(stack - 0.5)} more.`,
        math: `${bb(stack - 0.5)} ÷ (${bb(stack - 0.5)} + 1.5bb) = ${pct(fold)}`,
      },
      {
        text: 'Real shoves win some of the time when called, which is what lets Nash ranges shove far more hands than a pure bluff could.',
      },
    ],
    answerLabel: pct(fold),
  }
}

/* ---------- Skills: Nash shoves and calls ---------- */

type Side = 'push' | 'call'

const freqOf = (side: Side) => (side === 'push' ? pushFrequency : callFrequency)

export function chartGrid(side: Side, stack: number, mark?: HandClass): GridVisual {
  const f = freqOf(side)
  const summary = chartSummary(stack)
  const share = side === 'push' ? summary.pushShare : summary.callShare
  return {
    cells: Object.fromEntries(ALL_CLASSES.map((c) => [c, f(c, stack)])),
    mark,
    caption: `${side === 'push' ? 'Small blind shoves' : 'Big blind calls'} ${pct(share)} at ${bb(stack)}`,
  }
}

/**
 * A clear decision near the edge of the range: the hand is played (or not)
 * almost always at this stack, and its "played up to" stack is close by.
 */
function pickSpot(
  rng: Rng,
  tier: number,
  side: Side,
): { stack: number; cls: HandClass; play: boolean } {
  const f = freqOf(side)
  for (let attempt = 0; attempt < 200; attempt++) {
    const stack = tier === 0 ? rng.pick([10, 15]) : tier <= 2 ? rng.int(5, 20) : rng.int(3, 25)
    const play = rng.bool(0.5)
    const near = rng.bool(0.75)
    const pool = ALL_CLASSES.filter((c) => {
      const freq = f(c, stack)
      if (play ? freq < 0.9 : freq > 0.1) return false
      if (!near) return c !== 'AA' && c !== 'KK'
      return Math.abs(playedUpTo(c, side) - stack) <= 5
    })
    if (pool.length) return { stack, cls: rng.pick(pool), play }
  }
  throw new Error('No push/fold spot found')
}

function chartSkill(side: Side): Generator {
  return (rng, tier) => {
    const { stack, cls, play } = pickSpot(rng, tier, side)
    const cards = dealClass(rng, cls)
    const summary = chartSummary(stack)
    const share = side === 'push' ? summary.pushShare : summary.callShare
    const where = stackRangesText(playedStacks(cls, side))
    const verb = side === 'push' ? 'shove' : 'call'
    const action = side === 'push' ? 'Shove' : 'Call'
    return {
      kind: 'choice',
      layout: 'decision',
      context:
        side === 'push'
          ? `Heads-up, ${bb(stack)} stacks. You’re in the small blind; the big blind waits.`
          : `Heads-up, ${bb(stack)} stacks. The small blind moves all-in; you’re in the big blind.`,
      prompt: `You hold ${cardsText(cards)}. **${action} or fold?**`,
      table:
        side === 'push'
          ? {
              hero: cards,
              villain: 'hidden',
              villainLabel: 'BB',
              villainBet: 1,
              heroBet: 0.5,
              unit: 'bb',
              slots: 0,
            }
          : {
              hero: cards,
              villain: 'hidden',
              villainLabel: 'SB · all-in',
              villainBet: stack,
              heroBet: 1,
              unit: 'bb',
              slots: 0,
            },
      options: ['Fold', action],
      answer: play ? 1 : 0,
      hint:
        side === 'push'
          ? 'Short stacks shove wide: the big blind has to call off its stack to stop you.'
          : 'The big blind calls tighter than the small blind shoves: calling risks the whole stack with no fold equity.',
      solution: [
        {
          text: `At ${bb(stack)} the Nash ${side === 'push' ? 'small blind shoves' : 'big blind calls'} ${pct(share)} of hands.`,
        },
        {
          text: play
            ? `${cls} is a ${verb} here. The chart ${verb}s it at ${where}.`
            : `${cls} is a fold here. The chart ${verb}s it only at ${where}.`,
        },
        {
          text: 'These ranges are an equilibrium: an opponent who knew them exactly still couldn’t gain anything by changing their own strategy.',
        },
      ],
      answerLabel: play ? `${action} (${cls} at ${bb(stack)})` : `Fold (${cls} at ${bb(stack)})`,
      solutionGrid: chartGrid(side, stack, cls),
    }
  }
}

/** Unit 10 · Small blind: shove or fold by the Nash chart. */
export const sbPushGen = chartSkill('push')

/** Unit 10 · Big blind: call a shove or fold by the Nash chart. */
export const bbCallGen = chartSkill('call')
