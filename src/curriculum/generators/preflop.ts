import { makeCard, type Card } from '../../engine/cards.ts'
import {
  ALL_CLASSES,
  baseComboCount,
  classAt,
  gridPosition,
  parseClass,
  type HandClass,
} from '../../engine/combos.ts'
import { parseRange, rangeComboCount } from '../../engine/ranges.ts'
import type { Rng } from '../../engine/rng.ts'
import {
  PLAYERS_BEHIND,
  RFI,
  RFI_PERCENT,
  SEAT_ADJ,
  SEAT_FROM,
  SEAT_PHRASE,
  SEATS,
  firstSeatOpening,
  type Seat,
} from '../data/rfi-ranges.ts'
import { cardsText, pct, plural, rankText } from '../text.ts'
import type { Generator, GridVisual, SolutionStep } from '../types.ts'

const cellsOf = (range: ReadonlySet<HandClass>): GridVisual['cells'] =>
  Object.fromEntries([...range].map((c) => [c, 1]))

/** Two concrete cards for a class, with random suits that fit it. */
export function dealClass(rng: Rng, cls: HandClass): Card[] {
  const { high, low, kind } = parseClass(cls)
  if (kind === 'suited') {
    const s = rng.int(0, 3)
    return [makeCard(high, s), makeCard(low, s)]
  }
  const [s1, s2] = rng.sample([0, 1, 2, 3], 2)
  return [makeCard(high, s1!), makeCard(low, s2!)]
}

const kindWord = (cls: HandClass) => {
  const { kind } = parseClass(cls)
  return kind === 'pair' ? 'a pair' : kind
}

/* ---------- Skill: reading the grid ---------- */

function whereIs(cls: HandClass): SolutionStep {
  const { high, low, kind } = parseClass(cls)
  const r = (rank: number) => rankText(rank).replace('10', 'T')
  if (kind === 'pair') {
    return {
      text: 'Pairs sit on the diagonal, where the row and column are the same rank.',
      math: `row ${r(high)} · column ${r(high)} → ${cls}`,
    }
  }
  // Suited hands put the higher card on the row; offsuit hands put it on the column.
  return kind === 'suited'
    ? {
        text: 'Above the diagonal the hands are suited: the row is the higher card, the column the lower.',
        math: `row ${r(high)} · column ${r(low)} → ${cls}`,
      }
    : {
        text: 'Below the diagonal the hands are offsuit: the column is the higher card, the row the lower.',
        math: `column ${r(high)} · row ${r(low)} → ${cls}`,
      }
}

function neighbours(cls: HandClass): HandClass[] {
  const { row, col } = gridPosition(cls)
  const out = [classAt(col, row)]
  for (const [dr, dc] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
    [1, 1],
  ] as const) {
    const r = row + dr
    const c = col + dc
    if (r >= 0 && r < 13 && c >= 0 && c < 13) out.push(classAt(r, c))
  }
  return [...new Set(out)].filter((c) => c !== cls)
}

/** Unit 9 · Reading the grid: where hands live, what a square holds, how big a range is. */
export const readingTheGrid: Generator = (rng, tier) => {
  const mode =
    tier === 0
      ? 'which'
      : tier === 1
        ? rng.pick(['which', 'combos'] as const)
        : rng.pick(['which', 'combos', 'range-combos', 'range-share'] as const)

  if (mode === 'which' || mode === 'combos') {
    const cls = rng.pick(ALL_CLASSES)
    if (mode === 'which') {
      const options = rng.shuffle([cls, ...rng.shuffle(neighbours(cls)).slice(0, 3)])
      return {
        kind: 'choice',
        context: 'Pairs run down the diagonal, suited hands sit above it and offsuit hands below.',
        prompt: 'Which hand is the **outlined square**?',
        grid: { cells: {}, mark: cls, hideNames: true },
        options,
        answer: options.indexOf(cls),
        hint: 'The row is one card, the column the other. Above the diagonal means suited.',
        solution: [whereIs(cls)],
        answerLabel: cls,
      }
    }
    const n = baseComboCount(cls)
    const options = ['4', '6', '12', '16']
    return {
      kind: 'choice',
      context: `The outlined square is ${cls}: ${kindWord(cls)}.`,
      prompt: 'How many **combos** does this square hold?',
      grid: { cells: {}, mark: cls },
      options,
      answer: options.indexOf(String(n)),
      hint: 'Pairs: pick two of four suits. Suited: one suit for both. Offsuit: every other pairing.',
      solution: [
        whereIs(cls),
        {
          text:
            n === 6
              ? 'A pair uses two of the four cards of its rank.'
              : n === 4
                ? 'Both cards share one of the four suits.'
                : 'Each card takes any of four suits, minus the four suited pairings.',
          math: n === 6 ? 'C(4, 2) = 6' : n === 4 ? '4 suits = 4' : '4 × 4 − 4 = 12',
        },
      ],
      answerLabel: plural(n, 'combo'),
    }
  }

  if (mode === 'range-share') {
    const seat = rng.pick(SEATS)
    const range = RFI[seat]
    const combos = rangeComboCount(range)
    return {
      kind: 'numeric',
      context:
        'A range is a set of squares. Its size is usually given as a share of all 1,326 starting hands.',
      prompt: 'What **share of all hands** is shaded?',
      grid: { cells: cellsOf(range) },
      answer: Number((RFI_PERCENT[seat] * 100).toFixed(1)),
      tolerance: 1.5,
      unit: '%',
      hint: 'Count combos, not squares: pairs hold 6, suited 4, offsuit 12. Then divide by 1,326.',
      solution: [
        { text: `The shaded squares hold ${combos} combos.` },
        {
          text: 'Divide by every starting hand.',
          math: `${combos} ÷ 1,326 = ${pct(combos / 1326)}`,
        },
        { text: `This is the baseline ${SEAT_ADJ[seat]} opening range.` },
      ],
      answerLabel: pct(combos / 1326),
    }
  }

  // A small premium range: count its combos square by square.
  const pairs = rng.pick(['QQ', 'JJ', 'TT', '99', '88'])
  const suitedAces = rng.pick(['AQs', 'AJs', 'ATs'])
  const extras = rng.sample(['AKo', 'KQs', 'AQo', 'KJs'], rng.int(0, 2))
  const text = [`${pairs}+`, `${suitedAces}+`, ...extras].join(', ')
  const range = parseRange(text)
  const classes = [...range]
  const groups = {
    pair: classes.filter((c) => parseClass(c).kind === 'pair').length,
    suited: classes.filter((c) => parseClass(c).kind === 'suited').length,
    offsuit: classes.filter((c) => parseClass(c).kind === 'offsuit').length,
  }
  const total = rangeComboCount(range)
  const parts = [
    groups.pair ? `${groups.pair} × 6` : '',
    groups.suited ? `${groups.suited} × 4` : '',
    groups.offsuit ? `${groups.offsuit} × 12` : '',
  ].filter(Boolean)
  return {
    kind: 'numeric',
    context: `The shaded range is ${text}.`,
    prompt: 'How many **combos** does it hold?',
    grid: { cells: cellsOf(range) },
    answer: total,
    tolerance: 0,
    unit: 'combos',
    hint: 'Count each kind of square: pairs hold 6 combos, suited hands 4, offsuit hands 12.',
    solution: [
      {
        text: `It has ${groups.pair} pairs, ${groups.suited} suited and ${groups.offsuit} offsuit squares.`,
        math: `${parts.join(' + ')} = ${total} combos`,
      },
      { text: `That's ${pct(total / 1326)} of all starting hands.` },
    ],
    answerLabel: plural(total, 'combo'),
  }
}

/* ---------- Skill: raise or fold by seat ---------- */

const PREMIUM = parseRange('TT+, AQs+, AKo')
const WIDER: Record<Seat, Seat | null> = { UTG: 'HJ', HJ: 'CO', CO: 'BTN', BTN: null, SB: 'BTN' }
const TIGHTER: Record<Seat, Seat | null> = { UTG: null, HJ: 'UTG', CO: 'HJ', BTN: 'CO', SB: 'CO' }

/**
 * Why "fewer players behind, wider range" stops at the button: the small
 * blind has one player left but plays every later street out of position.
 */
const SB_TIGHTER =
  'you act first on every later street, so the small blind opens a little tighter than the button'

/** Hands near the button's edge that no seat opens: K7o, Q8o, 86o… */
const BEYOND_BUTTON = ALL_CLASSES.filter((c) => {
  if (RFI.BTN.has(c)) return false
  const { high, low } = parseClass(c)
  return high >= 8 || high - low <= 2
})

function pickSpot(rng: Rng, tier: number): { seat: Seat; cls: HandClass } {
  const seats: Seat[] = tier === 0 ? ['UTG', 'BTN'] : tier === 1 ? ['UTG', 'CO', 'BTN'] : [...SEATS]
  const seat = rng.pick(seats)
  const range = RFI[seat]
  const raise = rng.bool(0.5)
  const edge = rng.bool(0.75)
  let pool: HandClass[]
  if (raise) {
    const tighter = TIGHTER[seat]
    pool = [...range].filter((c) => !PREMIUM.has(c) && (!edge || !tighter || !RFI[tighter].has(c)))
  } else {
    const wider = WIDER[seat]
    pool = edge
      ? wider
        ? [...RFI[wider]].filter((c) => !range.has(c))
        : BEYOND_BUTTON
      : ALL_CLASSES.filter((c) => !range.has(c))
  }
  return { seat, cls: rng.pick(pool) }
}

/** Unit 9 · Raise or fold when it's folded to you, by seat. */
export const rfiBySeat: Generator = (rng, tier) => {
  if (tier >= 3 && rng.bool(0.3)) {
    const cls = rng.pick(
      ALL_CLASSES.filter((c) => {
        const first = firstSeatOpening(c)
        return first !== null && first !== 'UTG'
      }),
    )
    const first = firstSeatOpening(cls)!
    const options = ['HJ', 'CO', 'BTN', 'SB']
    return {
      kind: 'choice',
      context: '6-max, 100bb, folded to you. The seats in order: UTG, HJ, CO, BTN, SB.',
      prompt: `From which seat is **${cls}** first an open?`,
      grid: { cells: {}, mark: cls },
      options,
      answer: options.indexOf(first),
      hint: 'The fewer players left to act behind you, the wider you can open.',
      solution: [
        {
          text:
            first !== 'BTN'
              ? `${cls} first appears in the ${SEAT_ADJ[first]} range, and every seat after it opens it too.`
              : RFI.SB.has(cls)
                ? `${cls} first appears in the button range, and the small blind opens it too.`
                : `${cls} first appears in the button range. The small blind folds it: ${SB_TIGHTER}.`,
        },
        {
          text: `Widths: UTG ${pct(RFI_PERCENT.UTG)}, HJ ${pct(RFI_PERCENT.HJ)}, CO ${pct(RFI_PERCENT.CO)}, BTN ${pct(RFI_PERCENT.BTN)}.`,
        },
      ],
      answerLabel: first,
      solutionGrid: {
        cells: cellsOf(RFI[first]),
        mark: cls,
        caption: `${first} opens ${pct(RFI_PERCENT[first])}`,
      },
    }
  }

  const { seat, cls } = pickSpot(rng, tier)
  const raise = RFI[seat].has(cls)
  const cards = dealClass(rng, cls)
  const first = firstSeatOpening(cls)
  const behind = PLAYERS_BEHIND[seat]
  return {
    kind: 'choice',
    layout: 'decision',
    context: `6-max, 100bb. Everyone before you folds; you’re ${SEAT_PHRASE[seat]}.`,
    prompt: `You hold ${cardsText(cards)}. **Raise or fold?**`,
    table: { hero: cards, seat, slots: 0 },
    options: ['Fold', 'Raise'],
    answer: raise ? 1 : 0,
    hint:
      seat === 'SB'
        ? `Only the big blind is left to act, but ${SB_TIGHTER}.`
        : `${behind} players are left to act. The fewer behind you, the wider you open.`,
    solution: [
      {
        text:
          seat === 'SB'
            ? `From the SB, with only the big blind behind, this baseline opens ${pct(RFI_PERCENT.SB)} of hands. That's a little tighter than the button's ${pct(RFI_PERCENT.BTN)}, because you act first on every later street.`
            : `From the ${seat}, with ${behind} players behind, this baseline opens ${pct(RFI_PERCENT[seat])} of hands.`,
      },
      {
        text: raise
          ? `${cls} is in the range: raise.`
          : first
            ? `${cls} is just outside it: fold. It’s first an open ${SEAT_FROM[first]}.`
            : `${cls} isn't opened from any seat in this baseline: fold.`,
      },
    ],
    answerLabel: raise
      ? `Raise (${cls} is in the ${seat} range)`
      : `Fold (${cls} is outside the ${seat} range)`,
    solutionGrid: {
      cells: cellsOf(RFI[seat]),
      mark: cls,
      caption: `${seat}: opens ${pct(RFI_PERCENT[seat])}`,
    },
  }
}
