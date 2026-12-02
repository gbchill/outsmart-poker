import {
  RANK_CHARS,
  RANK_NAMES,
  RANK_NAMES_PLURAL,
  SUIT_NAMES,
  rankOf,
  suitOf,
  type Card,
  type Rank,
  type Suit,
} from '../engine/cards.ts'

// U+FE0E asks for the text (not emoji) form of the suit symbol.
const SUIT_TEXT = ['♣︎', '♦︎', '♥︎', '♠︎'] as const

export const rankText = (rank: Rank) => (rank === 8 ? '10' : RANK_CHARS[rank]!)
export const cardText = (card: Card) => rankText(rankOf(card)) + SUIT_TEXT[suitOf(card)]
export const cardsText = (cards: readonly Card[]) => cards.map(cardText).join(' ')
export const suitName = (suit: Suit) => SUIT_NAMES[suit]
export const suitSingular = (suit: Suit) => SUIT_NAMES[suit].replace(/s$/, '')
export const rankName = (rank: Rank) => RANK_NAMES[rank].toLowerCase()
export const rankPlural = (rank: Rank) => RANK_NAMES_PLURAL[rank].toLowerCase()

/** "a 5 or a 10", "a 7", "a jack, a 9 or a 4" */
export function rankList(ranks: readonly Rank[]): string {
  const words = ranks.map(
    (r) => (r === 12 || r === 6 ? 'an ' : 'a ') + (r >= 9 ? rankName(r) : rankText(r)),
  )
  if (words.length <= 1) return words.join('')
  return `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Round to one decimal and drop a trailing ".0". */
export function pct(value: number, digits = 1): string {
  const v = Number((value * 100).toFixed(digits))
  return `${Number.isInteger(v) ? v.toFixed(0) : v.toFixed(digits)}%`
}

export const money = (n: number) => `$${n.toLocaleString('en-US')}`

/** Dollars with cents when needed and a real minus sign: "$40", "$12.50", "−$7.25". */
export function cash(n: number): string {
  const abs = Math.abs(n)
  const rounded = Math.round(abs * 100) / 100
  const text = Number.isInteger(rounded)
    ? rounded.toLocaleString('en-US')
    : rounded.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${n < 0 && rounded !== 0 ? '−' : ''}$${text}`
}

/** EV with an explicit sign: "+$10", "−$12.50", "$0". */
export function signedCash(n: number): string {
  const text = cash(n)
  return n > 0 && text !== '$0' ? `+${text}` : text
}

/** "a $50" / "an $80": the article for a dollar amount as it's read aloud. */
export function aMoney(n: number): string {
  return withMoneyArticle(money(n))
}

/**
 * "a" or "an" before a formatted amount, from how its first group is read
 * aloud: "$80" (eighty), "$800" (eight hundred), "$11,000" (eleven thousand)
 * and "$18,500" take "an"; "$1,800" (one thousand…) takes "a".
 */
export function withMoneyArticle(amount: string): string {
  const lead = amount.replace(/^[−-]?\$/, '').split(/[,.]/)[0] ?? ''
  const vowel = lead.startsWith('8') || lead === '11' || lead === '18'
  return `${vowel ? 'an' : 'a'} ${amount}`
}

/** Round a probability to a whole "1 in n": 0.0588 → "1 in 17". */
export const oneInText = (p: number) => `1 in ${Math.round(1 / p).toLocaleString('en-US')}`

export function ratio(x: number): string {
  const v = Math.round(x * 10) / 10
  return `${Number.isInteger(v) ? v.toFixed(0) : v.toFixed(1)} : 1`
}

export const streetName = (boardSize: number) =>
  boardSize === 0 ? 'Preflop' : boardSize === 3 ? 'Flop' : boardSize === 4 ? 'Turn' : 'River'

const WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
]
/** Small counts read better as words in a sentence: "two in your hand". */
export const numberWord = (n: number) => WORDS[n] ?? String(n)

/** "a flush draw", "an open-ended straight draw", "two overcards" */
export function withArticle(noun: string): string {
  if (/^(two|three|four) /.test(noun)) return noun
  return /^[aeiou]/i.test(noun) ? `an ${noun}` : `a ${noun}`
}
