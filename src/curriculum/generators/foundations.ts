import { makeCard, rankOf, suitOf, type Card, type Rank } from '../../engine/cards.ts'
import {
  CATEGORY_NAMES,
  Category,
  bestFive,
  categoryOf,
  decidingRank,
  describeHand,
  evaluate,
} from '../../engine/evaluator.ts'
import type { Rng } from '../../engine/rng.ts'
import { WHAT_IT_IS } from '../data/hand-rankings.ts'
import { Dealer, retry } from '../dealer.ts'
import {
  cardText,
  cardsText,
  numberWord,
  pct,
  plural,
  rankName,
  rankPlural,
  streetName,
  suitName,
  suitSingular,
} from '../text.ts'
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
    // Shuffle first, then a stable sort by distance: ties break at random, but
    // the generator is called a fixed number of times, so a seed rebuilds the
    // same question in any browser (a random comparator would not).
    const nearby = rng
      .shuffle(ALL_CATEGORIES.filter((c) => c !== category))
      .sort((a, b) => Math.abs(a - category) - Math.abs(b - category))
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
  const heroFive = bestFive([...spot.hero, ...spot.board]).cards
  const villainFive = bestFive([...spot.villain, ...spot.board]).cards
  const why: SolutionStep =
    answer === 2
      ? {
          text: 'Both best five-card hands have the same ranks, so the pot is split. Suits never break a tie.',
        }
      : categoryOf(spot.h) !== categoryOf(spot.v)
        ? {
            text: `${CATEGORY_NAMES[categoryOf(Math.max(spot.h, spot.v))]} beats ${CATEGORY_NAMES[categoryOf(Math.min(spot.h, spot.v)) as Category].toLowerCase()}.`,
          }
        : { text: sameKindWhy(spot.h, spot.v) }
  return {
    kind: 'choice',
    context: 'River. Both hands are shown.',
    prompt: 'Who **wins** the pot?',
    table: { hero: spot.hero, villain: spot.villain, board: spot.board },
    options: ['You win', 'Villain wins', 'Split pot'],
    answer,
    hint: 'Find each player’s best five cards out of seven, then compare.',
    solution: [
      { text: `You: ${describeHand(spot.h)}.`, math: cardsText(inPlayOrder(heroFive)) },
      { text: `Villain: ${describeHand(spot.v)}.`, math: cardsText(inPlayOrder(villainFive)) },
      why,
    ],
    answerLabel: ['You win', 'Villain wins', 'Split pot'][answer]!,
  }
}

function rankingReminder(category: Category): SolutionStep[] {
  return [{ text: WHAT_IT_IS[category] }]
}

/** Five cards as a player reads them: the made part first, then the rest from the top. */
function inPlayOrder(cards: readonly Card[]): Card[] {
  const count = (c: Card) => cards.filter((x) => rankOf(x) === rankOf(c)).length
  const sorted = [...cards].sort((a, b) => count(b) - count(a) || rankOf(b) - rankOf(a))
  const ranks = sorted.map(rankOf)
  // The wheel, 5-4-3-2-A: the ace plays low.
  if (ranks.join() === '12,3,2,1,0') sorted.push(sorted.shift()!)
  return sorted
}

const KIND_WITH_ARTICLE: Readonly<Record<Category, string>> = {
  0: 'only high cards',
  1: 'a pair',
  2: 'two pair',
  3: 'three of a kind',
  4: 'a straight',
  5: 'a flush',
  6: 'a full house',
  7: 'four of a kind',
  8: 'a straight flush',
}

const ORDINAL = ['', 'first', 'second', 'third', 'fourth', 'fifth']

/** Two hands of the same kind: say exactly which rank decides, from the evaluator. */
function sameKindWhy(h: number, v: number): string {
  const d = decidingRank(h, v)!
  const [mine, theirs] = h > v ? ['your', 'villain’s'] : ['villain’s', 'your']
  const category = categoryOf(h)
  const both = `Both have ${KIND_WITH_ARTICLE[category]}`
  switch (category) {
    case Category.Straight:
    case Category.StraightFlush:
      return `${both}. The higher one wins: ${mine} ${rankName(d.winner)}-high beats ${theirs} ${rankName(d.loser)}-high.`
    case Category.Flush:
    case Category.HighCard:
      return `${both}. Compare them card by card from the top: the ${ORDINAL[d.position]} card decides, and ${mine} ${rankName(d.winner)} beats ${theirs} ${rankName(d.loser)}.`
    case Category.TwoPair:
      if (d.index === 0)
        return `${both}. The top pair decides: ${mine} ${rankPlural(d.winner)} beat ${theirs} ${rankPlural(d.loser)}.`
      if (d.index === 1)
        return `${both} with the same top pair. The second pair decides: ${mine} ${rankPlural(d.winner)} beat ${theirs} ${rankPlural(d.loser)}.`
      break
    case Category.FullHouse:
      return d.index === 0
        ? `${both}. The three of a kind decides: ${mine} ${rankPlural(d.winner)} beat ${theirs} ${rankPlural(d.loser)}.`
        : `${both} with the same three of a kind. The pair decides: ${mine} ${rankPlural(d.winner)} beat ${theirs} ${rankPlural(d.loser)}.`
    default:
      if (d.index === 0)
        return `${both}. The higher rank wins: ${mine} ${rankPlural(d.winner)} beat ${theirs} ${rankPlural(d.loser)}.`
  }
  // The made part is the same, so a kicker decides.
  const shared = describeHand(h > v ? v : h).toLowerCase()
  const sharedText = category === Category.Pair ? `a ${shared}` : shared
  return `Both have ${sharedText}. The ${ORDINAL[d.position]} card, the kicker, decides: ${mine} ${rankName(d.winner)} beats ${theirs} ${rankName(d.loser)}.`
}

type CountMode = 'unseen' | 'suit' | 'rank' | 'folded' | 'shown' | 'two-ranks' | 'suit-or-rank'

/** The questions each lesson of "Counting unseen cards" asks, first lesson first. */
const COUNT_MODES: CountMode[][] = [
  ['unseen', 'suit', 'rank'],
  ['unseen', 'suit', 'rank', 'folded'],
  ['suit', 'rank', 'folded', 'shown', 'two-ranks'],
  ['rank', 'shown', 'two-ranks', 'suit-or-rank'],
  ['shown', 'two-ranks', 'suit-or-rank'],
]

/**
 * Unit 1 · Counting what you can't see: unseen cards, suits and ranks; then
 * folded cards (still unseen), a shown hand (not), and two groups at once
 * with the shared card counted once, which is how combo draws are counted.
 */
export const countingCards: Generator = (rng, tier) => {
  const mode = rng.pick(COUNT_MODES[Math.min(tier, 4)]!)
  const boardSize =
    mode === 'folded'
      ? rng.pick([3, 4])
      : mode === 'shown'
        ? rng.pick([0, 3, 4])
        : rng.pick([0, 3, 3, 4, 4, 5])
  const d = new Dealer(rng)
  const hero = [d.random(), d.random()]
  const villain = mode === 'shown' ? [d.random(), d.random()] : []
  const board = Array.from({ length: boardSize }, () => d.random())
  const seen = [...hero, ...villain, ...board]
  const table = {
    hero,
    board,
    slots: boardSize === 0 ? 0 : 5,
    ...(villain.length ? { villain } : {}),
  }
  const street = streetName(boardSize)

  if (mode === 'unseen' || mode === 'folded' || (mode === 'shown' && rng.bool(0.6))) {
    const answer = 52 - seen.length
    const parts = [
      'your 2',
      ...(mode === 'shown' ? ['villain’s 2'] : []),
      ...(boardSize ? [`${boardSize} on the board`] : []),
    ]
    const listed =
      parts.length === 1 ? 'your 2' : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
    const youSee = `You can see ${seen.length} cards: ${listed}.`
    const note =
      mode === 'folded'
        ? 'Folded cards go into the muck face down. You never saw them, so they count as unseen, like the cards still in the deck. However many players fold, it’s 47 on the flop and 46 on the turn.'
        : mode === 'shown'
          ? 'Villain’s cards are face up now, so they’re no longer unseen.'
          : 'Opponents’ cards are unknown to you, so they still count as unseen.'
    const folded = rng.int(2, 4)
    return {
      kind: 'numeric',
      context:
        mode === 'folded'
          ? `${street}. ${capitalize(numberWord(folded))} players folded before the flop, and their cards went into the muck face down.`
          : mode === 'shown'
            ? `${street}. Villain is all-in, and both hands are turned face up.`
            : `${street}.`,
      prompt: 'How many cards **haven’t you seen** yet?',
      table,
      answer,
      tolerance: 0,
      unit: 'cards',
      hint:
        mode === 'folded'
          ? 'Did you see the folded cards? Start from 52 and remove only the cards you can see.'
          : 'Start from 52 and remove every card you can see.',
      solution: [{ text: `${youSee} ${note}`, math: `52 − ${seen.length} = ${answer}` }],
      answerLabel: plural(answer, 'card'),
    }
  }

  if (mode === 'suit' || mode === 'shown') {
    const suit = rng.pick([...new Set(seen.map(suitOf))])
    const visible = seen.filter((c) => suitOf(c) === suit).length
    const answer = 13 - visible
    return {
      kind: 'numeric',
      context: mode === 'shown' ? `${street}. Both hands are face up.` : `${street}.`,
      prompt: `How many **${suitName(suit)}** are still unseen?`,
      table,
      answer,
      tolerance: 0,
      unit: 'cards',
      hint: 'Each suit has 13 cards.',
      solution: [
        {
          text: `You can see ${plural(visible, suitSingular(suit), suitName(suit))}.`,
          math: `13 − ${visible} = ${answer}`,
        },
      ],
      answerLabel: `${answer} ${suitName(suit)}`,
      highlight: seen.filter((c) => suitOf(c) === suit),
    }
  }

  if (mode === 'rank') {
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

  if (mode === 'two-ranks') {
    // Two ranks, at least one of them on the table, like the two ends of a straight draw.
    const first = rng.pick([...new Set(seen.map(rankOf))])
    const second = rng.pick(RANKS.filter((r) => r !== first))
    const [a, b] = [first, second].sort((x, y) => y - x) as [Rank, Rank]
    const left = (r: Rank) => 4 - seen.filter((c) => rankOf(c) === r).length
    const answer = left(a) + left(b)
    return {
      kind: 'numeric',
      context: `${street}.`,
      prompt: `How many **${rankPlural(a)} or ${rankPlural(b)}** are still unseen?`,
      table,
      answer,
      tolerance: 0,
      unit: 'cards',
      hint: 'Count each rank on its own, four minus the ones you can see, then add.',
      solution: [
        { text: `${capitalize(rankPlural(a))} left:`, math: `4 − ${4 - left(a)} = ${left(a)}` },
        { text: `${capitalize(rankPlural(b))} left:`, math: `4 − ${4 - left(b)} = ${left(b)}` },
        { text: 'No card is both, so add them.', math: `${left(a)} + ${left(b)} = ${answer}` },
      ],
      answerLabel: plural(answer, 'card'),
      highlight: seen.filter((c) => rankOf(c) === a || rankOf(c) === b),
    }
  }

  // Suit or rank: the card that is both is counted once, as in a flush-and-straight draw.
  const suitCounts = [0, 1, 2, 3].map((s) => seen.filter((c) => suitOf(c) === s).length)
  const suit = suitCounts.indexOf(Math.max(...suitCounts))
  const overlapUnseen = rng.bool(0.8)
  const rank = rng.pick(RANKS.filter((r) => seen.includes(makeCard(r, suit)) !== overlapUnseen))
  const suitLeft = 13 - suitCounts[suit]!
  const rankLeft = 4 - seen.filter((c) => rankOf(c) === rank).length
  const both = makeCard(rank, suit)
  const shared = seen.includes(both) ? 0 : 1
  const answer = suitLeft + rankLeft - shared
  return {
    kind: 'numeric',
    context: `${street}.`,
    prompt: `How many unseen cards are **${suitName(suit)} or ${rankPlural(rank)}**?`,
    table,
    answer,
    tolerance: 0,
    unit: 'cards',
    hint: 'Count the suit, count the rank, then check whether one card is in both counts.',
    solution: [
      {
        text: `${capitalize(suitName(suit))} left: 13 minus the ${suitCounts[suit]} you can see.`,
        math: `13 − ${suitCounts[suit]} = ${suitLeft}`,
      },
      {
        text: `${capitalize(rankPlural(rank))} left: 4 minus the ${4 - rankLeft} you can see.`,
        math: `4 − ${4 - rankLeft} = ${rankLeft}`,
      },
      shared
        ? {
            text: `The ${cardText(both)} is a ${suitSingular(suit)} and a ${rankName(rank)}, so it’s in both counts. Count it once.`,
            math: `${suitLeft} + ${rankLeft} − 1 = ${answer}`,
          }
        : {
            text: `The ${cardText(both)}, the one card that is both, is already in sight. Nothing is counted twice.`,
            math: `${suitLeft} + ${rankLeft} = ${answer}`,
          },
    ],
    answerLabel: plural(answer, 'card'),
    highlight: seen.filter((c) => suitOf(c) === suit || rankOf(c) === rank),
  }
}

const RANKS: Rank[] = Array.from({ length: 13 }, (_, i) => i)
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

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
    // The second lesson adds less tidy fractions, so it isn't a repeat of the first.
    const pool: [number, number][] =
      tier === 0 ? friendly : [...friendly, [1, 6], [1, 8], [1, 9], [3, 5]]
    ;[num, den] = rng.pick(pool)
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
