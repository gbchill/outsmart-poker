import { rankOf, suitOf, type Card, type Rank } from '../../engine/cards.ts'
import {
  CATEGORY_NAMES,
  Category,
  categoryOf,
  describeHand,
  evaluate,
} from '../../engine/evaluator.ts'
import type { Rng } from '../../engine/rng.ts'
import { Dealer, retry } from '../dealer.ts'
import { pct, plural, rankPlural, streetName, suitName } from '../text.ts'
import type { Generator, SolutionStep } from '../types.ts'

const ALL_CATEGORIES = [0, 1, 2, 3, 4, 5, 6, 7, 8] as Category[]

/** Deal five cards that make exactly the given category. */
function fiveOf(rng: Rng, category: Category): Card[] {
  return retry(rng, (r) => {
    const d = new Dealer(r)
    const distinctRanks = (n: number, avoid: Rank[] = []) =>
      r.sample(
        Array.from({ length: 13 }, (_, i) => i).filter((x) => !avoid.includes(x)),
        n,
      )
    let cards: Card[]
    switch (category) {
      case Category.StraightFlush:
      case Category.Straight: {
        const top = r.int(3, 12)
        // top = 3 is the wheel: 5-4-3-2-A
        const ranks = [0, 1, 2, 3, 4].map((i) => top - i).map((x) => (x < 0 ? 12 : x))
        const suit = r.int(0, 3)
        cards = ranks.map((rank) =>
          category === Category.StraightFlush ? d.exact(rank, suit) : d.ofRank(rank),
        )
        break
      }
      case Category.Quads: {
        const [q, k] = distinctRanks(2)
        cards = [0, 1, 2, 3].map((s) => d.exact(q!, s))
        cards.push(d.ofRank(k!))
        break
      }
      case Category.FullHouse: {
        const [t, p] = distinctRanks(2)
        cards = [d.ofRank(t!), d.ofRank(t!), d.ofRank(t!), d.ofRank(p!), d.ofRank(p!)]
        break
      }
      case Category.Flush: {
        const suit = r.int(0, 3)
        cards = distinctRanks(5).map((rank) => d.exact(rank, suit))
        break
      }
      case Category.Trips: {
        const [t, a, b] = distinctRanks(3)
        cards = [d.ofRank(t!), d.ofRank(t!), d.ofRank(t!), d.ofRank(a!), d.ofRank(b!)]
        break
      }
      case Category.TwoPair: {
        const [p, q, k] = distinctRanks(3)
        cards = [d.ofRank(p!), d.ofRank(p!), d.ofRank(q!), d.ofRank(q!), d.ofRank(k!)]
        break
      }
      case Category.Pair: {
        const [p, a, b, c] = distinctRanks(4)
        cards = [d.ofRank(p!), d.ofRank(p!), d.ofRank(a!), d.ofRank(b!), d.ofRank(c!)]
        break
      }
      default:
        cards = distinctRanks(5).map((rank) => d.ofRank(rank))
    }
    return categoryOf(evaluate(cards)) === category ? r.shuffle(cards) : null
  })
}

/** Unit 1 · Hand rankings: name the hand, then decide who wins. */
export const handRankings: Generator = (rng, tier) => {
  if (tier === 0 || (tier === 1 && rng.bool(0.4))) {
    const category = rng.pick(ALL_CATEGORIES)
    const cards = fiveOf(rng, category)
    const nearby = ALL_CATEGORIES.filter((c) => c !== category).sort(
      (a, b) => Math.abs(a - category) - Math.abs(b - category) || rng.next() - 0.5,
    )
    const options = rng.shuffle([category, ...nearby.slice(0, 3)])
    return {
      kind: 'choice',
      context: 'These five cards make one hand.',
      prompt: 'What is the **best hand** here?',
      table: { board: cards },
      options: options.map((c) => CATEGORY_NAMES[c]),
      answer: options.indexOf(category),
      hint: 'Check for a flush or straight first, then look for pairs.',
      solution: [{ text: `${describeHand(evaluate(cards))}.` }, ...rankingReminder(category)],
      answerLabel: CATEGORY_NAMES[category],
    }
  }

  // Showdown: who wins? Higher tiers focus on close spots (same category, kickers, splits).
  const spot = retry(rng, (r) => {
    const d = new Dealer(r)
    const hero = [d.random(), d.random()]
    const villain = [d.random(), d.random()]
    const board = [d.random(), d.random(), d.random(), d.random(), d.random()]
    const h = evaluate([...hero, ...board])
    const v = evaluate([...villain, ...board])
    const sameCategory = categoryOf(h) === categoryOf(v)
    if (categoryOf(h) === Category.HighCard && categoryOf(v) === Category.HighCard) return null
    if (tier >= 3 && !sameCategory) return null
    if (tier === 2 && !sameCategory && r.bool(0.5)) return null
    return { hero, villain, board, h, v }
  })
  const answer = spot.h > spot.v ? 0 : spot.h < spot.v ? 1 : 2
  const hd = describeHand(spot.h)
  const vd = describeHand(spot.v)
  const why: SolutionStep =
    answer === 2
      ? { text: 'Both best five-card hands are identical, so the pot is split.' }
      : categoryOf(spot.h) !== categoryOf(spot.v)
        ? {
            text: `${CATEGORY_NAMES[categoryOf(Math.max(spot.h, spot.v))]} beats ${CATEGORY_NAMES[categoryOf(Math.min(spot.h, spot.v)) as Category].toLowerCase()}.`,
          }
        : { text: 'Same kind of hand, so compare the ranks in order, then the kickers.' }
  return {
    kind: 'choice',
    context: 'River. Both hands are shown.',
    prompt: 'Who **wins** the pot?',
    table: { hero: spot.hero, villain: spot.villain, board: spot.board },
    options: ['You win', 'Villain wins', 'Split pot'],
    answer,
    hint: 'Find each player’s best five cards out of seven, then compare.',
    solution: [{ text: `You: ${hd}.` }, { text: `Villain: ${vd}.` }, why],
    answerLabel: ['You win', 'Villain wins', 'Split pot'][answer]!,
  }
}

const WHAT_IT_IS: Record<Category, string> = {
  0: 'No pair, no five in a row and no five of one suit, so only the highest card counts.',
  1: 'Two cards of the same rank.',
  2: 'Two different pairs, plus a kicker.',
  3: 'Three cards of the same rank.',
  4: 'Five ranks in a row. The ace can also play low: A-2-3-4-5.',
  5: 'Five cards of one suit, not in a row.',
  6: 'Three of one rank plus a pair of another.',
  7: 'All four cards of one rank.',
  8: 'Five in a row, all of one suit.',
}

function rankingReminder(category: Category): SolutionStep[] {
  return [{ text: WHAT_IT_IS[category] }]
}

/** Unit 1 · Counting what you can't see: unseen cards, suits and ranks. */
export const countingCards: Generator = (rng, tier) => {
  const mode = tier === 0 ? 'unseen' : rng.pick(['unseen', 'suit', 'rank'] as const)
  const boardSize = rng.pick([0, 3, 3, 4, 4, 5])
  const d = new Dealer(rng)
  const hero = [d.random(), d.random()]
  const board = Array.from({ length: boardSize }, () => d.random())
  const seen = [...hero, ...board]
  const table = { hero, board, slots: boardSize === 0 ? 0 : 5 }
  const street = streetName(boardSize)

  if (mode === 'unseen') {
    const answer = 52 - seen.length
    return {
      kind: 'numeric',
      context: `${street}.`,
      prompt: 'How many cards **haven’t you seen** yet?',
      table,
      answer,
      tolerance: 0,
      unit: 'cards',
      hint: 'Start from 52 and remove every card you can see: yours and the board’s.',
      solution: [
        {
          text: `You can see ${seen.length} cards: your 2 and ${boardSize} on the board. Opponents' cards are unknown, so they still count as unseen.`,
          math: `52 − ${seen.length} = ${answer}`,
        },
      ],
      answerLabel: plural(answer, 'card'),
    }
  }
  if (mode === 'suit') {
    const suit = rng.pick([...new Set(seen.map(suitOf))])
    const visible = seen.filter((c) => suitOf(c) === suit).length
    const answer = 13 - visible
    return {
      kind: 'numeric',
      context: `${street}.`,
      prompt: `How many **${suitName(suit)}** are still unseen?`,
      table,
      answer,
      tolerance: 0,
      unit: 'cards',
      hint: 'Each suit has 13 cards.',
      solution: [
        {
          text: `You can see ${plural(visible, suitName(suit).replace(/s$/, ''), suitName(suit))}.`,
          math: `13 − ${visible} = ${answer}`,
        },
      ],
      answerLabel: `${answer} ${suitName(suit)}`,
      highlight: seen.filter((c) => suitOf(c) === suit),
    }
  }
  const rank = rng.pick([...new Set(seen.map(rankOf))])
  const visible = seen.filter((c) => rankOf(c) === rank).length
  const answer = 4 - visible
  return {
    kind: 'numeric',
    context: `${street}.`,
    prompt: `How many **${rankPlural(rank)}** are still unseen?`,
    table,
    answer,
    tolerance: 0,
    unit: 'cards',
    hint: 'Each rank has four cards, one per suit.',
    solution: [{ text: `You can see ${visible} of them.`, math: `4 − ${visible} = ${answer}` }],
    answerLabel: `${answer} ${rankPlural(rank)}`,
    highlight: seen.filter((c) => rankOf(c) === rank),
  }
}

/** Unit 1 · Fractions to percentages, with poker-shaped numbers. */
export const percentages: Generator = (rng, tier) => {
  const friendly: [number, number][] = [
    [1, 2],
    [1, 4],
    [1, 5],
    [1, 10],
    [3, 4],
    [2, 5],
    [1, 3],
    [2, 3],
    [3, 10],
  ]
  let num: number
  let den: number
  let context: string
  if (tier <= 1) {
    ;[num, den] = rng.pick(friendly)
    context =
      num === 1
        ? `Something happens 1 time in ${den}.`
        : `Something happens ${num} times in ${den}.`
  } else {
    den = rng.pick([46, 47])
    num = rng.int(2, 15)
    context = `${num} of the ${den} unseen cards help you.`
  }
  const value = num / den
  const tolerance = tier <= 1 ? 1 : 0.6
  return {
    kind: 'numeric',
    context,
    prompt: 'What is that as a **percentage**?',
    answer: Number((value * 100).toFixed(1)),
    tolerance,
    unit: '%',
    hint: 'Divide, then multiply by 100.',
    solution: [
      {
        text: 'Divide the part by the whole, then multiply by 100.',
        math: `${num} ÷ ${den} = ${value.toFixed(3)} → ${pct(value)}`,
      },
    ],
    answerLabel: pct(value),
  }
}
