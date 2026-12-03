import { rankOf, remainingDeck, suitOf, type Card, type Rank } from '../../engine/cards.ts'
import { Category, categoryOf, describeHand, evaluate } from '../../engine/evaluator.ts'
import { drawOuts, trueOuts } from '../../engine/outs.ts'
import type { Rng } from '../../engine/rng.ts'
import { Dealer, hasPair, maxSuitCount, retry } from '../dealer.ts'
import { DRAWS, buildDraw, type DrawSpot, type DrawType, type Street } from '../draws.ts'
import {
  cardsText,
  numberWord,
  plural,
  rankList,
  rankName,
  rankPlural,
  streetName,
  suitName,
  suitSingular,
  withArticle,
} from '../text.ts'
import type { ExerciseDraft, Generator, SolutionStep } from '../types.ts'

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "is" or "are", "it" or "them", for a list of cards. */
const isAre = (n: number) => (n === 1 ? 'is' : 'are')

function flushSteps(spot: DrawSpot): { steps: SolutionStep[]; count: number } {
  const s = spot.flushSuit!
  const inHand = spot.hero.filter((c) => suitOf(c) === s).length
  const onBoard = spot.board.filter((c) => suitOf(c) === s).length
  const visible = inHand + onBoard
  const count = 13 - visible
  return {
    count,
    steps: [
      {
        text: `A suit has 13 cards. You can see ${numberWord(visible)} ${suitName(s)}: ${numberWord(inHand)} in your hand and ${numberWord(onBoard)} on the board.`,
      },
      { text: 'Every other one completes your flush.', math: `13 − ${visible} = ${count} outs` },
    ],
  }
}

/** Worked solution for a draw, with the real cards. */
function drawSolution(spot: DrawSpot): SolutionStep[] {
  const { type, hero, board, outs } = spot
  const seen = [...hero, ...board]
  if (type === 'flush') {
    const { steps } = flushSteps(spot)
    const oneCard = hero.filter((c) => suitOf(c) === spot.flushSuit).length === 1
    return oneCard
      ? [
          ...steps,
          {
            text: 'You only need one card of the suit in your hand. With the ace, yours would be the highest flush possible: the nut flush.',
          },
        ]
      : steps
  }
  if (type === 'overcards') {
    const [a, b] = spot.overRanks
    return [
      {
        text: `Hitting ${rankList([a!])} or ${rankList([b!])} gives you a pair bigger than anything on the board.`,
      },
      {
        text: 'You hold one of each, so three of each are left.',
        math: `3 + 3 = ${outs.length} outs`,
      },
    ]
  }
  if (type === 'oesd' || type === 'gutshot' || type === 'double-gutshot') {
    const n = spot.straightRanks.length
    return [
      { text: `${capital(rankList(spot.straightRanks))} completes the straight.` },
      {
        text: `There are four cards of each rank, and you can't see any of them.`,
        math: `${n} × 4 = ${outs.length} outs`,
      },
    ]
  }
  const [hi, lo] = spot.overRanks
  const overcardStep = (): SolutionStep => ({
    text: `Overcards: three ${rankPlural(hi!)} and three ${rankPlural(lo!)} are left, and each pairs you above the board.`,
    math: '3 + 3 = 6 cards',
  })
  if (type === 'flush-overcards') {
    const s = spot.flushSuit!
    return [
      { text: `Flush: 13 ${suitName(s)} minus the 4 you can see.`, math: '9 cards' },
      overcardStep(),
      {
        text: `You hold the ${rankName(hi!)} and ${rankName(lo!)} of ${suitName(s)}, so none of the overcards left is a flush card. Nothing is counted twice.`,
        math: `9 + 6 = ${outs.length} outs`,
      },
    ]
  }
  if (type === 'oesd-overcards' || type === 'gutshot-overcards') {
    const straight = spot.straightRanks.length * 4
    return [
      {
        text: `Straight: ${rankList(spot.straightRanks)}, four of ${spot.straightRanks.length === 1 ? 'them' : 'each'}.`,
        math: `${straight} cards`,
      },
      overcardStep(),
      {
        text: 'No card is on both lists.',
        math: `${straight} + 6 = ${outs.length} outs`,
      },
    ]
  }
  // Flush and straight draws together: flush cards + straight cards − the ones counted twice.
  const s = spot.flushSuit!
  const flushOuts = outs.filter((c) => suitOf(c) === s)
  const straightCards = remainingDeck(seen).filter((c) => spot.straightRanks.includes(rankOf(c)))
  const both = straightCards.filter((c) => suitOf(c) === s)
  return [
    {
      text: `Flush: 13 ${suitName(s)} minus the 4 you can see.`,
      math: `${flushOuts.length} cards`,
    },
    {
      text: `Straight: ${rankList(spot.straightRanks)}, four of ${spot.straightRanks.length === 1 ? 'them' : 'each'}.`,
      math: `${straightCards.length} cards`,
    },
    {
      text: `${capital(cardsText(both))} ${isAre(both.length)} in both lists, so count ${both.length === 1 ? 'it' : 'them'} once.`,
      math: `${flushOuts.length} + ${straightCards.length} − ${both.length} = ${outs.length} outs`,
    },
  ]
}

const DRAW_HINTS: Record<DrawType, string> = {
  flush: 'Count the cards of your suit you can see, then subtract from 13.',
  oesd: 'Which two ranks finish the straight? Each rank has four cards.',
  gutshot: 'Only one rank fills the gap. How many of it are left?',
  'double-gutshot': 'Two different ranks each fill a gap.',
  overcards: 'Pairing either of your cards works. You hold one of each rank.',
  'flush-oesd': 'Add the flush cards and the straight cards, but count shared cards once.',
  'flush-gutshot': 'Add the flush cards and the straight cards, but count shared cards once.',
  'flush-overcards': 'Add the flush cards and the cards that pair you. Is any card on both lists?',
  'oesd-overcards':
    'Add the straight cards and the cards that pair you. Is any card on both lists?',
  'gutshot-overcards':
    'Add the cards that fill the gap and the cards that pair you. Is any card on both lists?',
}

const nextStreet = (board: readonly Card[]) => (board.length === 3 ? 'turn' : 'river')

function drawExercise(spot: DrawSpot, named: boolean, asPick: boolean): ExerciseDraft {
  const info = DRAWS[spot.type]
  const street = streetName(spot.board.length)
  const context = named ? `${street}. You have ${withArticle(info.name)}.` : `${street}.`
  const table = { hero: spot.hero, board: spot.board }
  const base = {
    context,
    table,
    hint: DRAW_HINTS[spot.type],
    solution: drawSolution(spot),
    answerLabel: plural(spot.outs.length, 'out'),
    highlight: spot.outs,
  }
  if (asPick) {
    return {
      ...base,
      kind: 'pick-cards',
      prompt: `Tap every card that would let you **${info.goal}** on the ${nextStreet(spot.board)}.`,
      answer: spot.outs,
      dead: [...spot.hero, ...spot.board],
    }
  }
  return {
    ...base,
    kind: 'numeric',
    prompt: `How many outs do you have to **${info.goal}**?`,
    answer: spot.outs.length,
    tolerance: 0,
    unit: 'outs',
  }
}

/** The draws each lesson of "Counting outs" deals, first lesson first. */
const COUNT_OUTS_POOL: DrawType[][] = [
  ['flush', 'oesd', 'gutshot'],
  ['flush', 'oesd', 'gutshot', 'overcards'],
  ['flush', 'oesd', 'gutshot', 'overcards', 'double-gutshot'],
  ['flush', 'oesd', 'gutshot', 'overcards', 'double-gutshot'],
  ['flush', 'oesd', 'gutshot', 'overcards', 'double-gutshot'],
]

/**
 * Unit 2 · Counting outs for one draw. The three common draws from the
 * first lesson; overcards and turn spots next; then double gutshots and
 * one-card flush draws; from the fourth level the draw isn't named.
 */
export const countOuts: Generator = (rng, tier) => {
  const t = Math.min(tier, 4)
  const type = rng.pick(COUNT_OUTS_POOL[t]!)
  const street: Street = t >= 1 && rng.bool(0.4) ? 'turn' : 'flop'
  const oneCardFlush = type === 'flush' && t >= 2 && rng.bool(0.4)
  const spot = buildDraw(rng, type, street, { oneCardFlush })
  return drawExercise(spot, t <= 2, rng.bool(t <= 1 ? 0.5 : 0.35))
}

const COMBO_DRAWS: DrawType[] = [
  'flush-oesd',
  'flush-gutshot',
  'flush-overcards',
  'oesd-overcards',
  'gutshot-overcards',
]

/**
 * Unit 2 · Combo draws: add the draws, subtract the overlap. Turn spots from
 * the second lesson; from the fourth the draws aren't named.
 */
export const comboDraws: Generator = (rng, tier) => {
  const type = rng.pick(COMBO_DRAWS)
  const street: Street = tier >= 1 && rng.bool(0.4) ? 'turn' : 'flop'
  const spot = buildDraw(rng, type, street)
  return drawExercise(spot, tier <= 2, tier >= 1 && rng.bool(0.3))
}

/* ---------- Improving a made hand ---------- */

type MadeHand = 'pocket-pair' | 'one-pair' | 'two-pair' | 'set'

const MADE_HANDS: Record<MadeHand, { name: string; goal: string; hint: string }> = {
  'pocket-pair': {
    name: 'a pocket pair',
    goal: 'make three of a kind',
    hint: 'How many cards of your pair’s rank are still in the deck?',
  },
  'one-pair': {
    name: 'one pair',
    goal: 'make two pair or three of a kind',
    hint: 'Count the cards that pair your other card, and the ones that make three of a kind.',
  },
  'two-pair': {
    name: 'two pair',
    goal: 'make a full house',
    hint: 'A third card of either pair fills you up. How many of each are left?',
  },
  set: {
    name: 'a set',
    goal: 'make a full house or four of a kind',
    hint: 'The last card of your rank makes four of a kind. Pairing any board card makes a full house.',
  },
}

interface MadeSpot {
  kind: MadeHand
  hero: Card[]
  board: Card[]
  outs: Card[]
}

/** Cards that improve a made hand, by the textbook convention. */
export function madeHandOuts(kind: MadeHand, hero: readonly Card[], board: readonly Card[]) {
  const target: Record<MadeHand, Category> = {
    'pocket-pair': Category.Trips,
    'one-pair': Category.TwoPair,
    'two-pair': Category.FullHouse,
    set: Category.FullHouse,
  }
  const outs = drawOuts(hero, board, target[kind]).outs
  if (kind !== 'one-pair') return outs
  // With one pair, a card that pairs the board makes "two pair" for every
  // player at once. Only cards of your own two ranks count.
  const ranks = hero.map(rankOf)
  return outs.filter((c) => ranks.includes(rankOf(c)))
}

function dealMadeHand(rng: Rng, kind: MadeHand, street: Street): MadeSpot {
  const size = street === 'flop' ? 3 : 4
  return retry(rng, (r) => {
    const d = new Dealer(r)
    let hero: Card[]
    let board: Card[]
    if (kind === 'pocket-pair') {
      const p = r.int(0, 12)
      hero = [d.ofRank(p), d.ofRank(p)]
      board = []
      while (board.length < size) board.push(d.random((c) => rankOf(c) !== p))
    } else if (kind === 'one-pair') {
      const [pair, kicker] = r.sample(
        Array.from({ length: 13 }, (_, i) => i),
        2,
      )
      hero = [d.ofRank(pair!), d.ofRank(kicker!)]
      board = [d.ofRank(pair!)]
      while (board.length < size) board.push(d.random((c) => rankOf(c) !== kicker))
    } else if (kind === 'two-pair') {
      const [a, b] = r.sample(
        Array.from({ length: 13 }, (_, i) => i),
        2,
      )
      hero = [d.ofRank(a!), d.ofRank(b!)]
      board = [d.ofRank(a!), d.ofRank(b!)]
      while (board.length < size) board.push(d.random())
    } else {
      const p = r.int(0, 12)
      hero = [d.ofRank(p), d.ofRank(p)]
      board = [d.ofRank(p)]
      while (board.length < size) board.push(d.random())
    }
    board = r.shuffle(board)
    const all = [...hero, ...board]
    // Keep it about the pairs: no flush or straight draws, no pair on the board.
    if (maxSuitCount(all) > 2) return null
    if (hasPair(board)) return null
    const unseen = remainingDeck(all)
    if (unseen.some((c) => categoryOf(evaluate([...all, c])) === Category.Straight)) return null
    const expected: Record<MadeHand, Category> = {
      'pocket-pair': Category.Pair,
      'one-pair': Category.Pair,
      'two-pair': Category.TwoPair,
      set: Category.Trips,
    }
    if (categoryOf(evaluate(all)) !== expected[kind]) return null
    const outs = madeHandOuts(kind, hero, board)
    return { kind, hero, board, outs }
  })
}

function madeHandSolution(spot: MadeSpot): SolutionStep[] {
  const { kind, hero, board, outs } = spot
  if (kind === 'pocket-pair') {
    const p = rankOf(hero[0]!)
    return [
      {
        text: `You hold two ${rankPlural(p)}, so two are left. Either one gives you three of a kind with a pocket pair: a set.`,
        math: `4 − 2 = ${outs.length} outs`,
      },
    ]
  }
  if (kind === 'one-pair') {
    const boardRanks = board.map(rankOf)
    const pair = hero.map(rankOf).find((r) => boardRanks.includes(r))!
    const kicker = hero.map(rankOf).find((r) => r !== pair)!
    return [
      {
        text: `Another ${rankName(pair)} gives you three of a kind. You can see two, so two are left.`,
        math: '4 − 2 = 2 cards',
      },
      {
        text: `Pairing your ${rankName(kicker)} gives you two pair. You hold one, so three are left.`,
        math: '4 − 1 = 3 cards',
      },
      {
        text: 'A card that pairs the board doesn’t count: every player shares that pair, so it doesn’t improve your hand against theirs.',
        math: `2 + 3 = ${outs.length} outs`,
      },
    ]
  }
  if (kind === 'two-pair') {
    const [a, b] = hero.map(rankOf).sort((x, y) => y - x)
    return [
      {
        text: `A third ${rankName(a!)} or a third ${rankName(b!)} gives you a full house. You can see two of each, so two of each are left.`,
        math: `2 + 2 = ${outs.length} outs`,
      },
    ]
  }
  const p = rankOf(hero[0]!)
  const others = board.map(rankOf).filter((r) => r !== p)
  return [
    { text: `The last ${rankName(p)} gives you four of a kind.`, math: '1 card' },
    {
      text: `Pairing the board gives you a full house: ${rankList(others)}, three of each left.`,
      math: `${others.length} × 3 = ${others.length * 3} cards`,
    },
    { text: 'Add them.', math: `1 + ${others.length * 3} = ${outs.length} outs` },
  ]
}

/**
 * Unit 2 · Improving a made hand: pocket pair → set (2), one pair → two
 * pair or trips (5), two pair → full house (4), set → full house or quads
 * (7 on the flop, 10 on the turn).
 */
export const madeHandOutsGen: Generator = (rng, tier) => {
  const pool: MadeHand[] =
    tier === 0
      ? ['pocket-pair', 'one-pair', 'two-pair']
      : ['pocket-pair', 'one-pair', 'two-pair', 'set']
  const kind = rng.pick(pool)
  const street: Street = tier >= 2 && rng.bool(0.4) ? 'turn' : 'flop'
  const spot = dealMadeHand(rng, kind, street)
  const info = MADE_HANDS[kind]
  const named = tier <= 2
  const base = {
    context: named
      ? `${streetName(spot.board.length)}. You have ${info.name}.`
      : `${streetName(spot.board.length)}.`,
    table: { hero: spot.hero, board: spot.board },
    hint: info.hint,
    solution: madeHandSolution(spot),
    answerLabel: plural(spot.outs.length, 'out'),
    highlight: spot.outs,
  }
  if (rng.bool(tier <= 1 ? 0.4 : 0.3)) {
    return {
      ...base,
      kind: 'pick-cards',
      prompt: `Tap every card that would let you **${info.goal}** on the ${nextStreet(spot.board)}.`,
      answer: spot.outs,
      dead: [...spot.hero, ...spot.board],
    }
  }
  return {
    ...base,
    kind: 'numeric',
    prompt: `How many outs do you have to **${info.goal}**?`,
    answer: spot.outs.length,
    tolerance: 0,
    unit: 'outs',
  }
}

/* ---------- Dirty outs ---------- */

type DirtyKind = 'set' | 'two-pair' | 'straight-vs-flush'

interface DirtySpot {
  kind: DirtyKind
  hero: Card[]
  villain: Card[]
  board: Card[]
  /** Hero's outs before looking at villain's hand. */
  outs: Card[]
  winning: Card[]
  dirty: Card[]
  /** Hero's flush suit, or villain's for a straight draw against a flush draw. */
  suit: number
  /** For straight draws: the ranks that complete it. */
  straightRanks: Rank[]
}

const RANKS: Rank[] = Array.from({ length: 13 }, (_, i) => i)

/** Hero's flush draw against a set or two pair: flush cards that pair the board fill villain up. */
function flushAgainstMadeHand(rng: Rng, kind: 'set' | 'two-pair', boardSize: number) {
  return retry(rng, (r): DirtySpot | null => {
    const d = new Dealer(r)
    const s = r.int(0, 3)
    const off = (c: Card) => suitOf(c) !== s
    const hero = [d.ofSuit(s), d.ofSuit(s)]
    let villain: Card[]
    let board: Card[]
    if (kind === 'set') {
      const setRank = r.int(0, 12)
      villain = [d.ofRank(setRank, off), d.ofRank(setRank, off)]
      board = [d.ofRank(setRank, off), d.ofSuit(s), d.ofSuit(s)]
    } else {
      const [x, y] = r.sample(RANKS, 2)
      villain = [d.ofRank(x!, off), d.ofRank(y!, off)]
      // One of villain's pairs is in hero's suit on the board, the other isn't.
      board = [d.exact(x!, s), d.ofRank(y!, off), d.ofSuit(s)]
    }
    while (board.length < boardSize) board.push(d.random(off))
    if (hasPair([...hero, ...board])) return null
    const made = kind === 'set' ? Category.Trips : Category.TwoPair
    if (categoryOf(evaluate([...villain, ...board])) !== made) return null

    const outs = drawOuts(hero, board, Category.Flush).outs
    if (outs.length !== 9) return null
    const result = trueOuts(hero, villain, board)
    if (result.tying.length > 0) return null
    const winning = result.winning
    if (winning.some((c) => !outs.includes(c))) return null // only flush cards should win
    const dirty = outs.filter((c) => !winning.includes(c))
    if (dirty.length === 0 || winning.length < 5) return null
    return {
      kind,
      hero,
      villain,
      board: r.shuffle(board),
      outs,
      winning,
      dirty,
      suit: s,
      straightRanks: [],
    }
  })
}

/**
 * Hero's straight draw against top pair with a flush draw: the straight
 * cards of villain's suit give villain a flush.
 */
function straightAgainstFlushDraw(rng: Rng, gutshot: boolean, boardSize: number) {
  return retry(rng, (r): DirtySpot | null => {
    const d = new Dealer(r)
    const s = r.int(0, 3)
    const off = (c: Card) => suitOf(c) !== s
    // Leave room above the draw for villain's top pair and kicker.
    const low = r.int(gutshot ? 0 : 1, gutshot ? 5 : 6)
    const ranks = gutshot ? [low, low + 1, low + 3, low + 4] : [low, low + 1, low + 2, low + 3]
    const order = r.shuffle(ranks.slice())
    const hero = [d.ofRank(order[0]!, off), d.ofRank(order[1]!, off)]
    // Villain's two suited cards meet two of hero's straight cards on the board.
    const board = [d.exact(order[2]!, s), d.exact(order[3]!, s)]
    const top = r.int(Math.max(...ranks) + 3, 12)
    board.push(d.ofRank(top, off))
    const kicker = r.pick(RANKS.filter((x) => x > Math.max(...ranks) + 1 && x !== top))
    const villain = [d.exact(top, s), d.exact(kicker, s)]
    while (board.length < boardSize) {
      board.push(d.random((c) => off(c) && (rankOf(c) < low - 2 || rankOf(c) > low + 6)))
    }
    if (hasPair([...hero, ...board])) return null
    if (maxSuitCount([...hero, ...board].filter(off)) > 2) return null
    if (categoryOf(evaluate([...villain, ...board])) !== Category.Pair) return null

    const outs = drawOuts(hero, board, Category.Straight).outs
    if (outs.length !== (gutshot ? 4 : 8)) return null
    const result = trueOuts(hero, villain, board)
    if (result.tying.length > 0) return null
    const winning = result.winning
    if (winning.some((c) => !outs.includes(c))) return null
    const dirty = outs.filter((c) => !winning.includes(c))
    if (dirty.length === 0 || dirty.some(off)) return null
    const straightRanks = [...new Set(outs.map(rankOf))].sort((a, b) => b - a)
    return {
      kind: 'straight-vs-flush',
      hero,
      villain,
      board: r.shuffle(board),
      outs,
      winning,
      dirty,
      suit: s,
      straightRanks,
    }
  })
}

function dirtySolution(spot: DirtySpot): SolutionStep[] {
  const { kind, outs, dirty, winning, suit } = spot
  const lose = dirty.length === 1 ? 'That card loses' : 'Those cards lose'
  if (kind === 'straight-vs-flush') {
    const n = spot.straightRanks.length
    return [
      {
        text: `${capital(rankList(spot.straightRanks))} completes your straight, four of ${n === 1 ? 'them' : 'each'}.`,
        math: `${n} × 4 = ${outs.length} outs`,
      },
      {
        text: `But ${cardsText(dirty)} ${dirty.length === 1 ? `is a ${suitSingular(suit)}, which gives` : `are ${suitName(suit)}, which give`} villain a flush, and a flush beats a straight. ${lose}.`,
        math: `${outs.length} − ${dirty.length} = ${winning.length} outs that win`,
      },
    ]
  }
  const fills =
    kind === 'set'
      ? "turns villain's set into a full house or better"
      : "turns villain's two pair into a full house"
  return [
    { text: `You have ${outs.length} flush outs: the ${suitName(suit)} you can't see.` },
    {
      text: `But ${cardsText(dirty)} also ${dirty.length === 1 ? 'pairs' : 'pair'} the board, which ${fills}. ${lose}.`,
      math: `${outs.length} − ${dirty.length} = ${winning.length} outs that win`,
    },
  ]
}

/** The spots each lesson of "Dirty outs" deals, first lesson first. */
const DIRTY_POOL: DirtyKind[][] = [
  ['set', 'set', 'straight-vs-flush'],
  ['set', 'straight-vs-flush'],
  ['set', 'straight-vs-flush', 'two-pair'],
  ['set', 'straight-vs-flush', 'two-pair'],
  ['set', 'straight-vs-flush', 'two-pair'],
]

/**
 * Unit 2 · Dirty outs: cards that complete your draw but still lose. A flush
 * card that pairs the board fills up a set or two pair; a straight card of
 * villain's suit gives a flush draw its flush.
 */
export const dirtyOuts: Generator = (rng, tier) => {
  const t = Math.min(tier, 4)
  const kind = rng.pick(DIRTY_POOL[t]!)
  const boardSize = rng.bool(t >= 2 ? 0.5 : 0.35) ? 4 : 3
  const spot =
    kind === 'straight-vs-flush'
      ? straightAgainstFlushDraw(rng, t >= 1 && rng.bool(0.35), boardSize)
      : flushAgainstMadeHand(rng, kind, boardSize)

  const villainValue = evaluate([...spot.villain, ...spot.board])
  const villainHand =
    kind === 'straight-vs-flush'
      ? `${withArticle(describeHand(villainValue).toLowerCase())} and a flush draw`
      : describeHand(villainValue).toLowerCase()
  const drawWord = kind === 'straight-vs-flush' ? 'straight' : 'flush'
  const flop = spot.board.length === 3
  const asPick = rng.bool(0.4)
  const base = {
    context: `${streetName(spot.board.length)}. Villain shows ${villainHand}.`,
    table: { hero: spot.hero, board: spot.board, villain: spot.villain },
    hint:
      kind === 'straight-vs-flush'
        ? 'A flush beats a straight. Which of your straight cards also give villain a flush?'
        : 'A full house beats a flush. Which flush cards would also pair the board?',
    solution: dirtySolution(spot),
    answerLabel: `${plural(spot.winning.length, 'out')} (not ${spot.outs.length})`,
    highlight: spot.winning,
  }
  if (asPick) {
    return {
      ...base,
      kind: 'pick-cards',
      prompt: `Tap every card that puts you **ahead** after the ${flop ? 'turn' : 'river'}.`,
      answer: spot.winning,
      dead: [...spot.hero, ...spot.villain, ...spot.board],
    }
  }
  return {
    ...base,
    kind: 'numeric',
    prompt: flop
      ? `How many of your ${drawWord} outs put you **ahead on the turn**?`
      : 'How many of your outs **actually win**?',
    answer: spot.winning.length,
    tolerance: 0,
    unit: 'outs',
  }
}
