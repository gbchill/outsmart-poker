/**
 * Cards are plain integers 0..51 so the hot paths (evaluation, enumeration)
 * never allocate. Layout: `card = rank * 4 + suit`.
 *
 *   rank: 0 = deuce … 12 = ace
 *   suit: 0 = clubs, 1 = diamonds, 2 = hearts, 3 = spades
 */
export type Card = number
export type Rank = number
export type Suit = number

export const RANK_CHARS = '23456789TJQKA'
export const SUIT_CHARS = 'cdhs'
export const SUIT_SYMBOLS = ['♣', '♦', '♥', '♠'] as const
export const SUIT_NAMES = ['clubs', 'diamonds', 'hearts', 'spades'] as const
export const RANK_NAMES = [
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Jack',
  'Queen',
  'King',
  'Ace',
] as const
export const RANK_NAMES_PLURAL = [
  'Twos',
  'Threes',
  'Fours',
  'Fives',
  'Sixes',
  'Sevens',
  'Eights',
  'Nines',
  'Tens',
  'Jacks',
  'Queens',
  'Kings',
  'Aces',
] as const

export const ACE: Rank = 12
export const DECK_SIZE = 52

export const rankOf = (card: Card): Rank => card >> 2
export const suitOf = (card: Card): Suit => card & 3
export const makeCard = (rank: Rank, suit: Suit): Card => (rank << 2) | suit

/** All 52 cards in ascending order. */
export const FULL_DECK: readonly Card[] = Array.from({ length: DECK_SIZE }, (_, i) => i)

export function isCard(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < DECK_SIZE
}

/** Parse a single card such as `"Ah"`, `"td"` or `"10s"`. */
export function parseCard(text: string): Card {
  const t = text.trim()
  const m = /^(10|[2-9TJQKA])([cdhs])$/i.exec(t)
  if (!m) throw new Error(`Invalid card: "${text}"`)
  const rankText = m[1]!.toUpperCase() === '10' ? 'T' : m[1]!.toUpperCase()
  return makeCard(RANK_CHARS.indexOf(rankText), SUIT_CHARS.indexOf(m[2]!.toLowerCase()))
}

/** Parse several cards: `"AhKd"`, `"Ah Kd"` or `"Ah,Kd"`. */
export function parseCards(text: string): Card[] {
  const compact = text.replace(/[\s,]+/g, '')
  if (compact.length === 0) return []
  const tokens = compact.match(/(10|[2-9TJQKA])[cdhs]/gi)
  if (!tokens || tokens.join('').length !== compact.length) {
    throw new Error(`Invalid card list: "${text}"`)
  }
  const cards = tokens.map(parseCard)
  assertDistinct(cards)
  return cards
}

export const formatCard = (card: Card): string =>
  RANK_CHARS[rankOf(card)]! + SUIT_CHARS[suitOf(card)]!

export const formatCards = (cards: readonly Card[], separator = ' '): string =>
  cards.map(formatCard).join(separator)

/** Human-readable name, used for screen readers: "Ace of hearts". */
export const cardName = (card: Card): string =>
  `${RANK_NAMES[rankOf(card)]} of ${SUIT_NAMES[suitOf(card)]}`

/** Throws if any card appears twice. */
export function assertDistinct(cards: readonly Card[]): void {
  let seen = 0n
  for (const c of cards) {
    if (!isCard(c)) throw new Error(`Not a card: ${c}`)
    const bit = 1n << BigInt(c)
    if (seen & bit) throw new Error(`Duplicate card: ${formatCard(c)}`)
    seen |= bit
  }
}

/** The deck minus the given cards, in ascending order. */
export function remainingDeck(dead: readonly Card[]): Card[] {
  const used = new Uint8Array(DECK_SIZE)
  for (const c of dead) used[c] = 1
  const out: Card[] = []
  for (let c = 0; c < DECK_SIZE; c++) if (!used[c]) out.push(c)
  return out
}
