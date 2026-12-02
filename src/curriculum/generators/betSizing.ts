import {
  breakEvenFoldFrequency,
  minimumDefenseFrequency,
  optimalBluffShare,
  valueToBluffRatio,
} from '../../engine/ev.ts'
import type { Rng } from '../../engine/rng.ts'
import { aMoney, cash, money, pct, ratio } from '../text.ts'
import type { ExerciseDraft, Generator, SolutionStep, TableSpec } from '../types.ts'
import { SIZES, potAndBet } from './potOdds.ts'

/**
 * A multiple-choice question about a common bet size: the answer and three
 * distractors are the same formula applied to other sizes.
 */
function sizeChoice(
  rng: Rng,
  formula: (f: number) => number,
  build: (size: (typeof SIZES)[number]) => {
    context: string
    prompt: string
    hint: string
    solution: SolutionStep[]
    table?: TableSpec
  },
): ExerciseDraft {
  const size = rng.pick(SIZES)
  const others = rng.shuffle(SIZES.filter((s) => s !== size)).slice(0, 3)
  const options = rng.shuffle([size, ...others].map((s) => pct(formula(s.f))))
  const correct = pct(formula(size.f))
  return {
    kind: 'choice',
    ...build(size),
    options,
    answer: options.indexOf(correct),
    answerLabel: correct,
  }
}

/** Unit 8 · Alpha: how often a bluff must work, B / (P + B). */
export const alphaGen: Generator = (rng, tier) => {
  if (tier === 0) {
    return sizeChoice(
      rng,
      (f) => f / (1 + f),
      (size) => ({
        context: `You bluff ${size.label}.`,
        prompt: 'How often must villain **fold** for the bluff to break even?',
        hint: 'Pretend the pot is $100. You risk the bet to win the pot.',
        solution: [
          {
            text: `With a $100 pot you risk ${cash(100 * size.f)} to win $100.`,
            math: `${cash(100 * size.f)} ÷ ${cash(100 + 100 * size.f)} = ${pct(size.f / (1 + size.f))}`,
          },
          { text: 'This is alpha. It depends only on the bet as a fraction of the pot.' },
        ],
      }),
    )
  }
  const { pot, bet } = potAndBet(rng, tier)
  const alpha = breakEvenFoldFrequency(pot, bet)
  return {
    kind: 'numeric',
    context: `River. You bluff ${money(bet)} into ${money(pot)} with a hand that can’t win.`,
    prompt: 'How often must villain **fold** for the bluff to break even?',
    table: { pot, heroBet: bet, villain: 'hidden', slots: 0 },
    answer: Number((alpha * 100).toFixed(1)),
    tolerance: tier <= 1 ? 1 : 0.6,
    unit: '%',
    hint: 'Divide what you risk by what you risk plus what you can win.',
    solution: [
      {
        text: `You risk ${money(bet)} to win the ${money(pot)} pot.`,
        math: `${money(bet)} ÷ (${money(pot)} + ${money(bet)}) = ${pct(alpha)}`,
      },
      {
        text: `If villain folds more than ${pct(alpha)} of the time, the bluff shows a profit even with no showdown value.`,
      },
    ],
    answerLabel: pct(alpha),
  }
}

/** Unit 8 · Minimum defense frequency, P / (P + B). */
export const mdfGen: Generator = (rng, tier) => {
  if (tier === 0) {
    return sizeChoice(
      rng,
      (f) => 1 / (1 + f),
      (size) => ({
        context: `Villain bets ${size.label}.`,
        prompt:
          'What share of your range must you **continue** with so villain can’t bluff any two cards for profit?',
        hint: 'Pretend the pot is $100. Defend often enough that villain’s bluff breaks even.',
        solution: [
          {
            text: `With a $100 pot, villain risks ${cash(100 * size.f)} to win $100.`,
            math: `$100 ÷ ${cash(100 + 100 * size.f)} = ${pct(1 / (1 + size.f))}`,
          },
          { text: 'This is the minimum defense frequency (MDF): 1 − alpha.' },
        ],
      }),
    )
  }
  const { pot, bet } = potAndBet(rng, tier)
  const mdf = minimumDefenseFrequency(pot, bet)
  const table: TableSpec = { pot, villainBet: bet, villain: 'hidden', slots: 0 }
  const baseSteps: SolutionStep[] = [
    {
      text: `Villain risks ${money(bet)} to win ${money(pot)}. Defend just often enough that a pure bluff breaks even.`,
      math: `${money(pot)} ÷ (${money(pot)} + ${money(bet)}) = ${pct(mdf)}`,
    },
  ]
  if (tier >= 3 && rng.bool(0.5)) {
    const range = rng.int(6, 16) * 5
    const keep = Math.round(mdf * range)
    return {
      kind: 'numeric',
      context: `Villain bets ${money(bet)} into ${money(pot)}. Your range here is ${range} combos.`,
      prompt: 'How many **combos** must you continue with?',
      table,
      answer: keep,
      tolerance: 1,
      unit: 'combos',
      hint: 'Find the minimum defense frequency, then apply it to your combos.',
      solution: [
        ...baseSteps,
        { text: 'Apply it to your range.', math: `${pct(mdf)} × ${range} ≈ ${keep} combos` },
      ],
      answerLabel: `${keep} combos`,
    }
  }
  return {
    kind: 'numeric',
    context: `Villain bets ${money(bet)} into ${money(pot)}.`,
    prompt: 'What share of your range must you **continue** with?',
    table,
    answer: Number((mdf * 100).toFixed(1)),
    tolerance: tier <= 1 ? 1 : 0.6,
    unit: '%',
    hint: 'Divide the pot by the pot plus the bet.',
    solution: [
      ...baseSteps,
      {
        text: `Fold more than ${pct(1 - mdf)} of your range and villain profits by betting any two cards.`,
      },
    ],
    answerLabel: pct(mdf),
  }
}

/** Unit 8 · River bluff share B / (P + 2B), and value : bluff = (P + B) : B. */
export const valueBluffRatioGen: Generator = (rng, tier) => {
  if (tier === 0) {
    return sizeChoice(
      rng,
      (f) => f / (1 + 2 * f),
      (size) => ({
        context: `River. You bet ${size.label} with only strong hands and bluffs.`,
        prompt: 'What share of your bets should be **bluffs**?',
        hint: 'Make villain’s call break even: your bluff share equals the equity villain needs to call.',
        solution: [
          {
            text: `With a $100 pot, villain calls ${cash(100 * size.f)} to win ${cash(100 + 200 * size.f).startsWith('$8') ? 'an' : 'a'} ${cash(100 + 200 * size.f)} pot.`,
            math: `${cash(100 * size.f)} ÷ ${cash(100 + 200 * size.f)} = ${pct(size.f / (1 + 2 * size.f))}`,
          },
          {
            text: 'Bluff that often and villain’s bluff-catchers break even whether they call or fold.',
          },
        ],
      }),
    )
  }
  const { pot, bet } = potAndBet(rng, tier)
  const share = optimalBluffShare(pot, bet)
  const valuePerBluff = valueToBluffRatio(pot, bet)
  const table: TableSpec = { pot, heroBet: bet, villain: 'hidden', slots: 0 }
  const context = `River. You bet ${money(bet)} into ${money(pot)} with only strong hands and bluffs.`
  const callerStep: SolutionStep = {
    text: `Villain calls ${money(bet)} to win ${aMoney(pot + 2 * bet)} pot, so a call needs ${pct(share)} equity.`,
    math: `${money(bet)} ÷ (${money(pot)} + 2 × ${money(bet)}) = ${pct(share)}`,
  }
  if (rng.bool(0.5)) {
    return {
      kind: 'numeric',
      context,
      prompt: 'How many **value combos per bluff** should you bet? Answer as x : 1.',
      table,
      answer: Number(valuePerBluff.toFixed(2)),
      tolerance: 0.06,
      unit: 'ratio',
      hint: 'Value to bluffs is (pot + bet) to bet.',
      solution: [
        callerStep,
        {
          text: 'So bluffs are that share of your range and value hands are the rest.',
          math: `(${money(pot)} + ${money(bet)}) : ${money(bet)} = ${ratio(valuePerBluff)}`,
        },
      ],
      answerLabel: ratio(valuePerBluff),
    }
  }
  return {
    kind: 'numeric',
    context,
    prompt: 'What share of your bets should be **bluffs**?',
    table,
    answer: Number((share * 100).toFixed(1)),
    tolerance: tier <= 1 ? 1 : 0.6,
    unit: '%',
    hint: 'Make villain’s call break even: bluff exactly as often as the equity villain needs.',
    solution: [
      callerStep,
      {
        text: `Bluff ${pct(share)} of the time and villain’s bluff-catchers can’t gain by calling or folding.`,
      },
    ],
    answerLabel: pct(share),
  }
}
