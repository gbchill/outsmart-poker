import { rankOf, type Card, type Rank } from '../../engine/cards.ts'
import { combosOf, makeClass } from '../../engine/combos.ts'
import type { Hand } from '../../engine/equity.ts'
import { Category, categoryOf, evaluate } from '../../engine/evaluator.ts'
import { requiredEquity } from '../../engine/odds.ts'
import {
  flushDrawOnFlopChance,
  flushOnFlopChance,
  pairOnFlopChance,
  pocketPairChance,
  setOnFlopChance,
  specificPairChance,
  specificUnpairedChance,
  suitedChance,
  villainPairChance,
} from '../../engine/preflop.ts'
import type { Rng } from '../../engine/rng.ts'
import { Dealer, maxSuitCount, retry } from '../dealer.ts'
import {
  cardsText,
  money,
  numberWord,
  oneInText,
  pct,
  plural,
  rankName,
  rankPlural,
  rankText,
  streetName,
  suitName,
} from '../text.ts'
import type { ComboVisual, Generator, SolutionStep, TableSpec } from '../types.ts'
import { potAndBet } from './potOdds.ts'

/* ---------- Hand specs: a class, or both halves of an unpaired hand ---------- */

export type SpecKind = 'pair' | 'suited' | 'offsuit' | 'any'

export interface HandSpec {
  high: Rank
  low: Rank
  kind: SpecKind
}

const RANKS: Rank[] = Array.from({ length: 13 }, (_, i) => i)

/** "AA", "AKs", "AKo" or "AK" (suited and offsuit together). */
export function specLabel(h: HandSpec): string {
  const a = rankText(h.high).replace('10', 'T')
  const b = rankText(h.low).replace('10', 'T')
  if (h.kind === 'pair') return a + a
  return a + b + (h.kind === 'suited' ? 's' : h.kind === 'offsuit' ? 'o' : '')
}

/** Every concrete combo of the spec that avoids the dead cards. */
export function specCombos(h: HandSpec, dead: readonly Card[]): Hand[] {
  if (h.kind === 'pair') return combosOf(makeClass(h.high, h.high, 'pair'), dead)
  if (h.kind === 'any') {
    return [
      ...combosOf(makeClass(h.high, h.low, 'suited'), dead),
      ...combosOf(makeClass(h.high, h.low, 'offsuit'), dead),
    ]
  }
  return combosOf(makeClass(h.high, h.low, h.kind), dead)
}

export const liveCombos = (h: HandSpec, dead: readonly Card[]) => specCombos(h, dead).length

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const combosText = (count: number, label: string) =>
  `${count} ${count === 1 ? 'combo' : 'combos'} of ${label}`

const baseCombos = (kind: SpecKind) =>
  kind === 'pair' ? 6 : kind === 'suited' ? 4 : kind === 'offsuit' ? 12 : 16

export function comboVisual(h: HandSpec, dead: readonly Card[]): ComboVisual {
  return {
    high: h.high,
    low: h.low,
    kind: h.kind === 'suited' || h.kind === 'offsuit' ? h.kind : undefined,
    dead: [...dead],
  }
}

function randomSpec(rng: Rng, kinds: SpecKind[]): HandSpec {
  const kind = rng.pick(kinds)
  if (kind === 'pair') {
    const r = rng.int(0, 12)
    return { high: r, low: r, kind }
  }
  const [a, b] = rng.sample(RANKS, 2)
  return { high: Math.max(a!, b!), low: Math.min(a!, b!), kind }
}

/** Why the base count is what it is. */
function baseStep(h: HandSpec): SolutionStep {
  const label = specLabel(h)
  switch (h.kind) {
    case 'pair':
      return {
        text: `A pair of ${rankPlural(h.high)} uses two of the four ${rankPlural(h.high)}.`,
        math: `C(4, 2) = 4 × 3 ÷ 2 = 6 combos of ${label}`,
      }
    case 'suited':
      return {
        text: 'Both cards share a suit, and there are four suits.',
        math: `4 combos of ${label}`,
      }
    case 'offsuit':
      return {
        text: 'Each card can take any of four suits; the four suited pairings are left out.',
        math: `4 × 4 − 4 = 12 combos of ${label}`,
      }
    default:
      return {
        text: 'Each card can take any of four suits.',
        math: `4 × 4 = 16 combos of ${label}`,
      }
  }
}

/** How dead cards cut a spec's combos, with the arithmetic. */
function removalStep(h: HandSpec, dead: readonly Card[], source: string): SolutionStep {
  const live = liveCombos(h, dead)
  const label = specLabel(h)
  const seenHigh = dead.filter((c) => rankOf(c) === h.high).length
  if (h.kind === 'pair') {
    const left = 4 - seenHigh
    return {
      text: seenHigh
        ? `${capitalize(numberWord(seenHigh))} of the ${rankPlural(h.high)} ${seenHigh === 1 ? 'is' : 'are'} ${source}, so ${numberWord(left)} ${left === 1 ? 'is' : 'are'} left.`
        : `None of the ${rankPlural(h.high)} are ${source}.`,
      math: `C(${left}, 2) = ${combosText(live, label)}`,
    }
  }
  const seenLow = dead.filter((c) => rankOf(c) === h.low).length
  if (seenHigh === 0 && seenLow === 0) {
    return {
      text: `No ${rankName(h.high)} or ${rankName(h.low)} is ${source}, so nothing is removed.`,
      math: combosText(live, label),
    }
  }
  const hiLeft = 4 - seenHigh
  const loLeft = 4 - seenLow
  const left = `${hiLeft} ${hiLeft === 1 ? rankName(h.high) : rankPlural(h.high)} and ${loLeft} ${loLeft === 1 ? rankName(h.low) : rankPlural(h.low)} left`
  if (h.kind === 'any') {
    return {
      text: `With the cards ${source} removed: ${left}.`,
      math: `${hiLeft} × ${loLeft} = ${combosText(live, label)}`,
    }
  }
  const suitedLive = liveCombos({ ...h, kind: 'suited' }, dead)
  if (h.kind === 'suited') {
    return {
      text: `A suited combo needs both cards of one suit still unseen (${left}).`,
      math: `${live} ${live === 1 ? 'suit' : 'suits'} left = ${combosText(live, label)}`,
    }
  }
  return {
    text: `All pairings of the cards left, minus the suited ones (${left}).`,
    math: `${hiLeft} × ${loLeft} − ${suitedLive} = ${combosText(live, label)}`,
  }
}

/* ---------- Skill: counting combos ---------- */

/** Unit 7 · Combos: 6 / 4 / 12 / 16, then card removal by the board. */
export const combosGen: Generator = (rng, tier) => {
  if (tier === 0 || (tier === 1 && rng.bool(0.35))) {
    const h = randomSpec(rng, ['pair', 'suited', 'offsuit', 'any'])
    const label = specLabel(h)
    return {
      kind: 'numeric',
      context: 'Before any cards are dealt.',
      prompt: `How many combos of **${label}** are there?`,
      answer: baseCombos(h.kind),
      tolerance: 0,
      unit: 'combos',
      hint:
        h.kind === 'pair'
          ? 'Pick two of the four cards of that rank.'
          : 'Pair each of the four suits of one card with each suit of the other.',
      solution: [
        baseStep(h),
        ...(h.kind === 'any'
          ? [{ text: 'That’s 4 suited plus 12 offsuit.' }]
          : h.kind === 'pair'
            ? [{ text: 'Pairs are never suited, so there’s no suited/offsuit split.' }]
            : []),
      ],
      answerLabel: plural(baseCombos(h.kind), 'combo'),
      combos: comboVisual(h, []),
    }
  }

  const spot = retry(rng, (r) => {
    const d = new Dealer(r)
    const size = r.pick([3, 3, 4, 5])
    const board = Array.from({ length: size }, () => d.random())
    const onBoard = [...new Set(board.map(rankOf))]
    // Usually a hand that the board touches, since that's where removal matters.
    let h: HandSpec
    if (r.bool(0.8)) {
      const r1 = r.pick(onBoard)
      const kind = r.pick<SpecKind>(['pair', 'any', 'any', 'suited', 'offsuit'])
      if (kind === 'pair') h = { high: r1, low: r1, kind }
      else {
        const r2 = r.pick(RANKS.filter((x) => x !== r1))
        h = { high: Math.max(r1, r2), low: Math.min(r1, r2), kind }
      }
    } else h = randomSpec(r, ['pair', 'any', 'suited', 'offsuit'])
    if (liveCombos(h, board) === 0) return null
    return { board, h }
  })
  const { board, h } = spot
  const live = liveCombos(h, board)
  const table: TableSpec = { board, villain: 'hidden', slots: 5 }
  return {
    kind: 'numeric',
    context: `${streetName(board.length)}.`,
    prompt: `How many combos of **${specLabel(h)}** can villain have?`,
    table,
    answer: live,
    tolerance: 0,
    unit: 'combos',
    hint: 'Start from the full count, then remove every combo that uses a card on the board.',
    solution: [baseStep(h), removalStep(h, board, 'on the board')],
    answerLabel: plural(live, 'combo'),
    highlight: board.filter((c) => rankOf(c) === h.high || rankOf(c) === h.low),
    combos: comboVisual(h, board),
  }
}

/* ---------- Skill: blockers ---------- */

const PREMIUM: HandSpec[] = [
  { high: 12, low: 12, kind: 'pair' },
  { high: 11, low: 11, kind: 'pair' },
  { high: 10, low: 10, kind: 'pair' },
  { high: 12, low: 11, kind: 'any' },
  { high: 12, low: 10, kind: 'any' },
  { high: 12, low: 11, kind: 'suited' },
]

/** Unit 7 · Blockers: the cards in your hand remove combos from villain's range. */
export const blockersGen: Generator = (rng, tier) => {
  if (tier >= 3 && rng.bool(0.5)) {
    // A whole (small) range, counted with removal.
    const spot = retry(rng, (r) => {
      const d = new Dealer(r)
      const range = r
        .sample(
          PREMIUM.filter((s) => s.kind !== 'suited'),
          r.int(2, 3),
        )
        .sort(
          (a, b) =>
            Number(b.kind === 'pair') - Number(a.kind === 'pair') ||
            b.high - a.high ||
            b.low - a.low,
        )
      const hero = [d.ofRank(r.pick([12, 11, 10])), d.random()]
      const blocked = range.some((s) =>
        hero.some((c) => rankOf(c) === s.high || rankOf(c) === s.low),
      )
      if (!blocked) return null
      return { hero, range }
    })
    const { hero, range } = spot
    const counts = range.map((s) => liveCombos(s, hero))
    const total = counts.reduce((a, b) => a + b, 0)
    const labels = range.map(specLabel)
    return {
      kind: 'numeric',
      context: `Preflop. Villain only 4-bets ${labels.join(', ').replace(/, ([^,]*)$/, ' or $1')}.`,
      prompt: `You hold ${cardsText(hero)}. How many **combos** can villain have?`,
      table: { hero, villain: 'hidden', slots: 0 },
      answer: total,
      tolerance: 0,
      unit: 'combos',
      hint: 'Count each hand separately with your cards removed, then add.',
      solution: [
        ...range.map((s) => removalStep(s, hero, 'in your hand')),
        {
          text: 'Add them up.',
          math: `${counts.join(' + ')} = ${total} combos (${range.reduce((a, s) => a + baseCombos(s.kind), 0)} without your cards)`,
        },
      ],
      answerLabel: plural(total, 'combo'),
      highlight: hero.filter((c) => range.some((s) => rankOf(c) === s.high || rankOf(c) === s.low)),
    }
  }

  const spot = retry(rng, (r) => {
    const d = new Dealer(r)
    const target: HandSpec = r.bool(0.5)
      ? r.pick(PREMIUM)
      : randomSpec(r, ['pair', 'any', 'suited', 'offsuit'])
    // Usually one blocker; sometimes two (both your cards touch the hand), sometimes none.
    const blockers = r.pick([0, 1, 1, 2])
    const touches = (c: number) => rankOf(c) === target.high || rankOf(c) === target.low
    const hero =
      blockers === 2
        ? [d.ofRank(target.high), d.ofRank(target.low)]
        : blockers === 1
          ? [d.ofRank(r.pick([target.high, target.low])), d.random((c) => !touches(c))]
          : [d.random((c) => !touches(c)), d.random((c) => !touches(c))]
    const board = tier >= 2 && r.bool(0.5) ? [d.random(), d.random(), d.random()] : []
    const dead = [...hero, ...board]
    if (liveCombos(target, dead) === 0) return null
    return { hero, board, target, dead }
  })
  const { hero, board, target, dead } = spot
  const live = liveCombos(target, dead)
  const label = specLabel(target)
  return {
    kind: 'numeric',
    context: board.length ? `${streetName(board.length)}.` : 'Preflop.',
    prompt: `You hold ${cardsText(hero)}. How many combos of **${label}** can villain have?`,
    table: board.length
      ? { hero, board, villain: 'hidden', slots: 5 }
      : { hero, villain: 'hidden', slots: 0 },
    answer: live,
    tolerance: 0,
    unit: 'combos',
    hint: 'Villain can’t hold a card you can see. Remove your cards (and the board’s) first.',
    solution: [
      baseStep(target),
      removalStep(target, dead, board.length ? 'in your hand or on the board' : 'in your hand'),
      {
        text:
          live < baseCombos(target.kind)
            ? `Your cards block ${baseCombos(target.kind) - live} of the ${baseCombos(target.kind)} combos.`
            : 'Your cards don’t block any of them.',
      },
    ],
    answerLabel: plural(live, 'combo'),
    highlight: dead.filter((c) => rankOf(c) === target.high || rankOf(c) === target.low),
    combos: comboVisual(target, dead),
  }
}

/* ---------- Skill: preflop odds ---------- */

interface OddsFact {
  context: string
  prompt: string
  value: number
  table?: TableSpec
  steps: SolutionStep[]
}

const n = (x: number) => x.toLocaleString('en-US')

function preflopFact(rng: Rng, tier: number): OddsFact {
  const d = new Dealer(rng)
  const pool = tier <= 1 ? [0, 1, 2, 4, 6] : [0, 1, 2, 3, 4, 5, 6, 7, 8]
  switch (rng.pick(pool)) {
    case 0:
      return {
        context: 'Preflop, before you look at your cards.',
        prompt: 'How often are you dealt **a pocket pair**?',
        value: pocketPairChance(),
        steps: [
          {
            text: 'There are 1,326 two-card hands. Each of the 13 ranks makes 6 pairs.',
            math: '13 × 6 = 78 pairs',
          },
          {
            text: 'Divide by every starting hand.',
            math: `78 ÷ 1,326 = ${pct(pocketPairChance())} (1 in 17)`,
          },
        ],
      }
    case 1: {
      const r = rng.int(0, 12)
      const label = rankText(r).replace('10', 'T').repeat(2)
      return {
        context: 'Preflop, before you look at your cards.',
        prompt: `How often are you dealt exactly **${label}**?`,
        value: specificPairChance(),
        steps: [
          { text: `There are 6 ways to make ${label}: C(4, 2).` },
          {
            text: 'Out of 1,326 starting hands.',
            math: `6 ÷ 1,326 = ${pct(specificPairChance(), 2)} (1 in 221)`,
          },
        ],
      }
    }
    case 2:
      return {
        context: 'Preflop, before you look at your cards.',
        prompt: 'How often are your two cards **suited**?',
        value: suitedChance(),
        steps: [
          {
            text: 'Whatever your first card is, 12 of the 51 cards left share its suit.',
            math: '12 ÷ 51 = 23.5%',
          },
          {
            text: 'Counting combos gives the same: 4 suits × C(13, 2) = 312 suited hands.',
            math: `312 ÷ 1,326 = ${pct(suitedChance())}`,
          },
        ],
      }
    case 3: {
      const [a, b] = rng.sample(RANKS, 2)
      const kind = rng.pick(['suited', 'offsuit', 'any'] as const)
      const h: HandSpec = { high: Math.max(a!, b!), low: Math.min(a!, b!), kind }
      const value = specificUnpairedChance(kind)
      return {
        context: 'Preflop, before you look at your cards.',
        prompt: `How often are you dealt **${specLabel(h)}**${kind === 'any' ? ' (suited or offsuit)' : ''}?`,
        value,
        steps: [
          baseStep(h),
          {
            text: 'Out of 1,326 starting hands.',
            math: `${baseCombos(kind)} ÷ 1,326 = ${pct(value, 2)} (${oneInText(value)})`,
          },
        ],
      }
    }
    case 4: {
      const r = rng.int(0, 12)
      const hero = [d.ofRank(r), d.ofRank(r)]
      return {
        context: `You hold a pair of ${rankPlural(r)}.`,
        prompt: 'How often do you **flop a set** or better?',
        value: setOnFlopChance(),
        table: { hero, slots: 3 },
        steps: [
          {
            text: `Two ${rankPlural(r)} are left among the 50 cards you can’t see. There are C(50, 3) = 19,600 flops.`,
          },
          {
            text: 'Count the flops that miss both of them: C(48, 3) = 17,296.',
            math: `1 − 17,296 ÷ 19,600 = ${pct(setOnFlopChance())} (about 1 in 8.5)`,
          },
        ],
      }
    }
    case 5: {
      const s = rng.int(0, 3)
      const [a, b] = rng.sample(RANKS, 2)
      const hero = [d.exact(a!, s), d.exact(b!, s)]
      return {
        context: `You hold two ${suitName(s)}.`,
        prompt: 'How often do you **flop a flush**?',
        value: flushOnFlopChance(),
        table: { hero, slots: 3 },
        steps: [
          {
            text: `All three flop cards must be ${suitName(s)}, and 11 are left: C(11, 3) = 165 flops.`,
          },
          {
            text: 'Out of 19,600 possible flops.',
            math: `165 ÷ 19,600 = ${pct(flushOnFlopChance(), 2)} (${oneInText(flushOnFlopChance())})`,
          },
        ],
      }
    }
    case 6: {
      const s = rng.int(0, 3)
      const [a, b] = rng.sample(RANKS, 2)
      const hero = [d.exact(a!, s), d.exact(b!, s)]
      return {
        context: `You hold two ${suitName(s)}.`,
        prompt: 'How often do you flop **exactly a flush draw** (two more of your suit)?',
        value: flushDrawOnFlopChance(),
        table: { hero, slots: 3 },
        steps: [
          {
            text: `Two of the 11 ${suitName(s)} left, and one of the other 39 cards.`,
            math: 'C(11, 2) × 39 = 55 × 39 = 2,145 flops',
          },
          {
            text: 'Out of 19,600 possible flops.',
            math: `2,145 ÷ 19,600 = ${pct(flushDrawOnFlopChance())}`,
          },
        ],
      }
    }
    case 7: {
      const [a, b] = rng.sample(RANKS, 2)
      const hero = [d.ofRank(a!), d.ofRank(b!)]
      return {
        context: `You hold ${cardsText(hero)}.`,
        prompt: 'How often does at least one of your cards **pair on the flop**?',
        value: pairOnFlopChance(),
        table: { hero, slots: 3 },
        steps: [
          { text: 'Six unseen cards pair you: three of each rank. The other 44 don’t.' },
          {
            text: 'Count the flops with none of the six: C(44, 3) = 13,244.',
            math: `1 − 13,244 ÷ 19,600 = ${pct(pairOnFlopChance())} (about 1 in 3)`,
          },
        ],
      }
    }
    default: {
      const blocked = rng.pick([0, 1, 2] as const)
      const hero =
        blocked === 2
          ? [d.ofRank(12), d.ofRank(12)]
          : blocked === 1
            ? [d.ofRank(12), d.random((c) => rankOf(c) !== 12)]
            : [d.ofRank(11), d.random((c) => rankOf(c) !== 12)]
      const value = villainPairChance(blocked)
      const left = 4 - blocked
      return {
        context: `You hold ${cardsText(hero)}.`,
        prompt: 'How likely is villain to hold **AA**?',
        value,
        table: { hero, villain: 'hidden', slots: 0 },
        steps: [
          { text: `Villain’s two cards come from the 50 you can’t see: C(50, 2) = 1,225 hands.` },
          {
            text: `${left === 4 ? 'All four aces are unseen' : `Only ${numberWord(left)} ace${left === 1 ? ' is' : 's are'} unseen`}, so AA has C(${left}, 2) = ${n(Math.round(value * 1225))} combo${Math.round(value * 1225) === 1 ? '' : 's'}.`,
            math: `${Math.round(value * 1225)} ÷ 1,225 = ${pct(value, 2)} (${oneInText(value)})`,
          },
        ],
      }
    }
  }
}

const fmtProb = (v: number) => pct(v, v < 0.02 ? 2 : 1)

/** Unit 7 · Preflop odds: counted from combinations, not memorised. */
export const preflopOddsGen: Generator = (rng, tier) => {
  const fact = preflopFact(rng, tier)
  const label = `${fmtProb(fact.value)} (${oneInText(fact.value)})`
  const useChoice = tier <= 1 || fact.value < 0.02
  if (useChoice) {
    const correct = fmtProb(fact.value)
    const options = [correct]
    for (const m of rng.shuffle([2, 0.5, 3, 1 / 3, 1.5, 0.66])) {
      const v = fact.value * m
      const text = fmtProb(v)
      if (v <= 0.6 && !options.includes(text) && options.length < 4) options.push(text)
    }
    const shuffled = rng.shuffle(options)
    return {
      kind: 'choice',
      context: fact.context,
      prompt: fact.prompt,
      table: fact.table,
      options: shuffled,
      answer: shuffled.indexOf(correct),
      hint: 'Count the combos that do it, then divide by every possible combo.',
      solution: fact.steps,
      answerLabel: label,
    }
  }
  const percent = Number((fact.value * 100).toFixed(1))
  return {
    kind: 'numeric',
    context: fact.context,
    prompt: fact.prompt,
    table: fact.table,
    answer: percent,
    tolerance: Math.max(0.3, Math.round(percent * 0.05 * 10) / 10),
    unit: '%',
    hint: 'Count the combos that do it, then divide by every possible combo.',
    solution: fact.steps,
    answerLabel: label,
  }
}

/* ---------- Skill: value versus bluff combos (the capstone) ---------- */

interface RangePart {
  spec: HandSpec
  name: string
}

/** Unit 7 · Count villain's value and bluff combos, then decide with pot odds. */
export const valueBluffCombosGen: Generator = (rng, tier) => {
  // Decide the right answer first so calls and folds come up equally often.
  const wantCall = rng.bool(0.5)
  const spot = retry(rng, (r) => {
    const d = new Dealer(r)
    const ranks = r.sample(RANKS, 5)
    const board = ranks.map((rank) => d.ofRank(rank))
    if (maxSuitCount(board) > 2) return null
    const sorted = [...ranks].sort((a, b) => b - a)
    const top = sorted[0]!
    const kickers = RANKS.filter((x) => !ranks.includes(x) && x < top)
    if (kickers.length === 0) return null
    const kicker = r.pick(kickers)
    const hero = [d.ofRank(top), d.ofRank(kicker)]
    const heroValue = evaluate([...hero, ...board])
    if (categoryOf(heroValue) !== Category.Pair) return null
    const dead = [...hero, ...board]

    // Value: one or two sets, sometimes top two pair.
    const value: RangePart[] = r
      .sample(sorted.slice(1), r.int(1, 2))
      .sort((a, b) => b - a)
      .map((rk) => ({ spec: { high: rk, low: rk, kind: 'pair' as const }, name: 'set' }))
    if (r.bool(wantCall ? 0.4 : 0.8)) {
      value.push({ spec: { high: top, low: sorted[1]!, kind: 'any' }, name: 'two pair' })
    }

    // Bluffs: unpaired hands with no card on the board that lose to hero every time.
    const candidates: HandSpec[] = []
    for (let hi = 12; hi >= 1; hi--)
      for (let lo = hi - 1; lo >= 0; lo--) {
        if (ranks.includes(hi) || ranks.includes(lo) || hi - lo > 3) continue
        candidates.push({
          high: hi,
          low: lo,
          kind: r.bool(wantCall ? 0.4 : 0.8) ? 'suited' : 'any',
        })
      }
    if (candidates.length < 2) return null
    const bluffs: RangePart[] = r
      .sample(candidates, wantCall ? r.int(1, 2) : 1)
      .sort((a, b) => b.high - a.high)
      .map((spec) => ({ spec, name: 'bluff' }))

    // The engine checks the story: every value combo beats hero, every bluff loses.
    for (const part of value)
      for (const combo of specCombos(part.spec, dead))
        if (evaluate([...combo, ...board]) <= heroValue) return null
    for (const part of bluffs)
      for (const combo of specCombos(part.spec, dead))
        if (evaluate([...combo, ...board]) >= heroValue) return null

    const valueCount = value.reduce((s, p) => s + liveCombos(p.spec, dead), 0)
    const bluffCount = bluffs.reduce((s, p) => s + liveCombos(p.spec, dead), 0)
    if (valueCount === 0 || bluffCount === 0) return null
    const share = bluffCount / (valueCount + bluffCount)
    const { pot, bet } = potAndBet(r, Math.max(tier, 2))
    const req = requiredEquity(pot, bet)
    if (Math.abs(share - req) < 0.05 || share > req !== wantCall) return null
    return { hero, board, value, bluffs, valueCount, bluffCount, share, pot, bet, req, dead }
  })
  const { hero, board, value, bluffs, valueCount, bluffCount, share, pot, bet, req, dead } = spot
  const call = share > req
  const line = (parts: RangePart[]) =>
    parts.map((p) => `${specLabel(p.spec)}: ${liveCombos(p.spec, dead)}`).join(' · ')
  const names = (parts: RangePart[]) => parts.map((p) => specLabel(p.spec)).join(', ')
  return {
    kind: 'choice',
    layout: 'decision',
    context: `River. You have top pair. Villain bets with value (${names(value)}) and bluffs (${names(bluffs)}) only.`,
    prompt: `Villain bets ${money(bet)} into ${money(pot)}. You beat every bluff and lose to every value hand. **Call or fold?**`,
    table: { hero, board, villain: 'hidden', pot, villainBet: bet },
    options: ['Fold', 'Call'],
    answer: call ? 1 : 0,
    hint: 'Count villain’s value combos and bluff combos with the visible cards removed. How often is villain bluffing?',
    solution: [
      {
        text: 'Value combos, without the cards you can see:',
        math: `${line(value)} = ${valueCount}`,
      },
      { text: 'Bluff combos:', math: `${line(bluffs)} = ${bluffCount}` },
      {
        text: 'Your call wins whenever villain is bluffing.',
        math: `${bluffCount} ÷ ${valueCount + bluffCount} = ${pct(share)}`,
      },
      {
        text: `The price: ${money(bet)} into a final pot of ${money(pot + 2 * bet)}.`,
        math: `${money(bet)} ÷ ${money(pot + 2 * bet)} = ${pct(req)}`,
      },
      { text: call ? `${pct(share)} > ${pct(req)}: call.` : `${pct(share)} < ${pct(req)}: fold.` },
    ],
    answerLabel: call
      ? `Call (bluffs ${pct(share)} vs ${pct(req)} needed)`
      : `Fold (bluffs ${pct(share)} vs ${pct(req)} needed)`,
    combos: comboVisual(bluffs[0]!.spec, dead),
  }
}
