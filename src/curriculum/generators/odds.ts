import { hitProbability, oddsAgainstToProbability, ruleOf2And4 } from '../../engine/odds.ts'
import type { Rng } from '../../engine/rng.ts'
import { DRAWS, buildDraw, type DrawType } from '../draws.ts'
import { pct, plural, ratio, streetName } from '../text.ts'
import type { Generator, TableSpec } from '../types.ts'

interface OddsSpot {
  outs: number
  cards: 1 | 2
  unseen: number
  table: TableSpec
  situation: string
  type: DrawType
}

/** A draw on the flop or turn, with whether one or two cards are to come. */
function oddsSpot(rng: Rng, tier: number): OddsSpot {
  const type = rng.pick<DrawType>(
    tier <= 1
      ? ['flush', 'oesd', 'gutshot']
      : ['flush', 'oesd', 'gutshot', 'flush-oesd', 'double-gutshot'],
  )
  const street = rng.bool(0.5) ? 'flop' : 'turn'
  const spot = buildDraw(rng, type, street)
  const cards: 1 | 2 = street === 'flop' && rng.bool(0.5) ? 2 : 1
  const situation =
    street === 'turn'
      ? 'Turn. One card to come.'
      : cards === 2
        ? 'Flop. You’re all-in, so you see both the turn and the river.'
        : 'Flop. There’s betting ahead, so only count the turn.'
  return {
    outs: spot.outs.length,
    cards,
    unseen: street === 'flop' ? 47 : 46,
    table: { hero: spot.hero, board: spot.board },
    situation,
    type,
  }
}

/** How far the plain shortcut may sit above the exact chance before a solution corrects it. */
export const RULE_GAP = 0.03

/** Unit 3 · Rule of 2 and 4. */
export const ruleOf2And4Gen: Generator = (rng, tier) => {
  const s = oddsSpot(rng, tier)
  const estimate = ruleOf2And4(s.outs, s.cards)
  const exact = hitProbability(s.outs, s.unseen, s.cards)
  // With many outs and two cards to come, ×4 counts the "hit twice" runouts
  // double and runs high. Past this gap the shortcut needs its correction.
  const runsHigh = s.cards === 2 && s.outs > 8 && estimate - exact > RULE_GAP
  const tellOuts = tier <= 2
  return {
    kind: 'numeric',
    context: `${s.situation}${tellOuts ? ` You have ${plural(s.outs, 'out')} (${DRAWS[s.type].name}).` : ''}`,
    prompt: 'Use the **rule of 2 and 4**: roughly how likely are you to hit?',
    table: s.table,
    answer: estimate * 100,
    tolerance: tier <= 1 ? 1 : 2,
    unit: '%',
    hint:
      s.cards === 1
        ? 'One card to come: multiply your outs by 2.'
        : 'Two cards to come: multiply your outs by 4.',
    solution: [
      ...(tellOuts ? [] : [{ text: `Count your outs first: ${plural(s.outs, 'out')}.` }]),
      {
        text:
          s.cards === 1
            ? 'One card to come, so multiply by 2.'
            : 'Two cards to come, so multiply by 4.',
        math: `${s.outs} × ${s.cards === 1 ? 2 : 4} = ${pct(estimate, 0)}`,
      },
      runsHigh
        ? {
            text: `The exact answer is ${pct(exact)}, so ×4 runs high here. Above 8 outs, subtract the extra outs to correct it.`,
            math: `${pct(estimate, 0)} − (${s.outs} − 8) = ${pct(ruleOf2And4(s.outs, 2, true), 0)}`,
          }
        : {
            text: `The exact answer is ${pct(exact)}: the shortcut is close enough to decide at the table.`,
          },
    ],
    answerLabel: `About ${pct(estimate, 0)}`,
  }
}

/** Unit 3 · Exact odds: outs over unseen cards, and the two-card formula. */
export const exactOdds: Generator = (rng, tier) => {
  const s = oddsSpot(rng, tier)
  if (tier >= 3 && s.cards === 2) {
    const exact = hitProbability(s.outs, s.unseen, 2)
    const candidates = [exact, ruleOf2And4(s.outs, 2), s.outs / s.unseen, (2 * s.outs) / s.unseen]
    const labels = [...new Set(candidates.map((v) => pct(v)))]
    if (labels.length === 4) {
      const options = rng.shuffle(labels)
      const miss = s.unseen - s.outs
      return {
        kind: 'choice',
        context: `${s.situation} You have ${plural(s.outs, 'out')}.`,
        prompt: 'What is the **exact** chance you hit by the river?',
        table: s.table,
        options,
        answer: options.indexOf(pct(exact)),
        hint: 'Find the chance of missing twice, then subtract it from 100%.',
        solution: [
          {
            text: `Miss on the turn: ${miss} of ${s.unseen}. Miss again on the river: ${miss - 1} of ${s.unseen - 1}.`,
          },
          {
            text: 'Hitting is everything else.',
            math: `1 − (${miss}/${s.unseen} × ${miss - 1}/${s.unseen - 1}) = ${pct(exact)}`,
          },
        ],
        answerLabel: pct(exact),
      }
    }
  }
  const unseen = s.unseen
  const exact = s.outs / unseen
  return {
    kind: 'numeric',
    context: `${s.situation.replace('You’re all-in, so you see both the turn and the river.', 'Count only the next card.')} You have ${plural(s.outs, 'out')}.`,
    prompt: 'What is the **exact** chance the next card is an out?',
    table: s.table,
    answer: Number((exact * 100).toFixed(1)),
    tolerance: 0.6,
    unit: '%',
    hint: `There are ${unseen} cards you haven’t seen.`,
    solution: [
      {
        text: `You've seen ${52 - unseen} cards, so ${unseen} are left, and ${s.outs} of them help.`,
        math: `${s.outs} ÷ ${unseen} = ${pct(exact)}`,
      },
    ],
    answerLabel: pct(exact),
  }
}

/** Unit 3 · Odds against ↔ percentages. */
export const oddsConversion: Generator = (rng, tier) => {
  const ratios = [1, 1.5, 2, 3, 4, 5, 9]
  if (tier === 0) {
    const x = rng.pick(ratios)
    const p = oddsAgainstToProbability(x)
    const labels = [...new Set([p, 1 / x, p + 0.05, x / (x + 1)].map((v) => pct(v)))].slice(0, 4)
    while (labels.length < 4) labels.push(pct(p + 0.1 * labels.length))
    const options = rng.shuffle(labels)
    return {
      kind: 'choice',
      context: `Odds of ${ratio(x)} against mean you miss ${x} times for every 1 time you hit.`,
      prompt: `What percentage is **${ratio(x)}** against?`,
      options,
      answer: options.indexOf(pct(p)),
      hint: 'Add both sides to get the total number of tries.',
      solution: [
        {
          text: `${x} misses + 1 hit = ${x + 1} tries. You hit 1 of them.`,
          math: `1 ÷ ${x + 1} = ${pct(p)}`,
        },
      ],
      answerLabel: pct(p),
    }
  }
  if (rng.bool(0.5)) {
    const x = rng.pick(ratios)
    const p = oddsAgainstToProbability(x)
    return {
      kind: 'numeric',
      context: `Odds of ${ratio(x)} against.`,
      prompt: 'What is that as a **percentage**?',
      answer: Number((p * 100).toFixed(1)),
      tolerance: 0.6,
      unit: '%',
      hint: 'Add both sides to get the total, then divide 1 by it.',
      solution: [{ text: `${x} + 1 = ${x + 1} tries, 1 hit.`, math: `1 ÷ ${x + 1} = ${pct(p)}` }],
      answerLabel: pct(p),
    }
  }
  const boardSize = rng.pick([3, 4] as const)
  const unseen = boardSize === 3 ? 47 : 46
  const outs = rng.pick([4, 6, 8, 9, 12, 15])
  const miss = unseen - outs
  const x = miss / outs
  return {
    kind: 'numeric',
    context: `${streetName(boardSize)}. You have ${plural(outs, 'out')} with one card to come.`,
    prompt: 'What are the **odds against** hitting? Answer as x : 1.',
    answer: x,
    tolerance: 0.15,
    unit: 'ratio',
    hint: `${unseen} cards are unseen. How many miss for each one that hits?`,
    solution: [
      { text: `${outs} cards hit and ${miss} miss.`, math: `${miss} : ${outs} = ${ratio(x)}` },
    ],
    answerLabel: ratio(x),
  }
}
