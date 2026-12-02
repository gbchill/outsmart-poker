import { describe, expect, it } from 'vitest'
import {
  FULL_DECK,
  assertDistinct,
  cardName,
  formatCard,
  makeCard,
  parseCard,
  parseCards,
  rankOf,
  remainingDeck,
  suitOf,
} from './cards.ts'

describe('cards', () => {
  it('round-trips every card through format and parse', () => {
    for (const card of FULL_DECK) expect(parseCard(formatCard(card))).toBe(card)
  })

  it('encodes rank and suit', () => {
    const aceOfSpades = parseCard('As')
    expect(rankOf(aceOfSpades)).toBe(12)
    expect(suitOf(aceOfSpades)).toBe(3)
    expect(makeCard(0, 0)).toBe(parseCard('2c'))
  })

  it('accepts common spellings', () => {
    expect(parseCard('10h')).toBe(parseCard('Th'))
    expect(parseCard('kd')).toBe(parseCard('Kd'))
    expect(parseCards('Ah Kd, Qs')).toEqual([parseCard('Ah'), parseCard('Kd'), parseCard('Qs')])
    expect(parseCards('AhKd')).toHaveLength(2)
    expect(parseCards('')).toEqual([])
  })

  it('rejects invalid and duplicate input', () => {
    expect(() => parseCard('1h')).toThrow()
    expect(() => parseCard('Ax')).toThrow()
    expect(() => parseCards('AhAh')).toThrow(/Duplicate/)
    expect(() => parseCards('AhK')).toThrow()
    expect(() => assertDistinct([0, 52])).toThrow()
  })

  it('names cards for screen readers', () => {
    expect(cardName(parseCard('Ah'))).toBe('Ace of hearts')
    expect(cardName(parseCard('2c'))).toBe('Two of clubs')
  })

  it('builds the remaining deck', () => {
    const dead = parseCards('Ah Kd')
    const rest = remainingDeck(dead)
    expect(rest).toHaveLength(50)
    expect(rest).not.toContain(dead[0])
    expect(rest).not.toContain(dead[1])
  })
})
