import type { Suit } from '../engine/cards.ts'

/**
 * Text color class for a suit. On ivory card faces the suits use the card
 * inks; on app surfaces (`onSurface`) black suits switch to the theme ink so
 * a spade never disappears on a dark background.
 */
export function suitColorClass(suit: Suit, fourColor = true, onSurface = false): string {
  if (suit === 2) return 'text-suit-h'
  if (suit === 1) return fourColor ? 'text-suit-d' : 'text-suit-h'
  if (suit === 0 && fourColor) return 'text-suit-c'
  return onSurface ? 'text-ink' : 'text-suit-s'
}
