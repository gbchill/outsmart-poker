import { describe, expect, it } from 'vitest'
import { formatCards, parseCards } from './cards.ts'
import { Category } from './evaluator.ts'
import { hitProbability } from './odds.ts'
import { aheadByRiver, drawOuts, trueOuts } from './outs.ts'

const outs = (hole: string, board: string, target: Category) =>
  drawOuts(parseCards(hole), parseCards(board), target)

describe('drawOuts', () => {
  it('counts the classic draws', () => {
    expect(outs('Ah Kh', 'Qh 7h 2c', Category.Flush).outs).toHaveLength(9) // flush draw
    expect(outs('9s 8d', '7c 6h 2d', Category.Straight).outs).toHaveLength(8) // open-ender
    expect(outs('9s 8d', '6c 5h 2d', Category.Straight).outs).toHaveLength(4) // gutshot
    expect(outs('9s 7d', 'Jc 8h 5d', Category.Straight).outs).toHaveLength(8) // double gutter
    expect(outs('As Kd', '8c 5h 2d', Category.Pair).outs).toHaveLength(6) // two overcards
  })

  it('does not double count combo draws', () => {
    const result = outs('Jh Th', '9h 8h 2c', Category.Straight)
    expect(result.outs).toHaveLength(15) // 9 hearts + 8 straight cards − 2 overlaps
  })

  it('knows the number of unseen cards', () => {
    expect(outs('Ah Kh', 'Qh 7h 2c', Category.Flush).unseen).toBe(47)
    expect(outs('Ah Kh', 'Qh 7h 2c 3d', Category.Flush).unseen).toBe(46)
  })

  it('ignores cards that only improve the board', () => {
    // Any 5 or T puts a straight on the board for everyone.
    expect(outs('2c 2d', '9c 8h 7d 6s', Category.Straight).outs).toHaveLength(0)
    // Pairing the board isn't an out for overcards.
    const over = outs('As Kd', '8c 5h 2d', Category.Pair)
    expect(formatCards(over.outs)).not.toMatch(/8|5|2/)
  })

  it('returns no outs when hero already has the target', () => {
    const made = outs('Ah Kh', 'Qh 7h 2h', Category.Flush)
    expect(made.current).toBe(Category.Flush)
    expect(made.outs).toHaveLength(0)
  })

  it('leaves out cards that are known to be in another hand', () => {
    // Villain shows the jack of hearts: one flush card can no longer come.
    const hole = parseCards('Ah Kh')
    const board = parseCards('Qh 7h 2c')
    const dead = parseCards('Jh Js')
    const result = drawOuts(hole, board, Category.Flush, dead)
    expect(result.outs).toHaveLength(8)
    expect(formatCards(result.outs)).not.toContain('Jh')
    expect(result.unseen).toBe(45)
    // A dead card that isn't an out only shrinks the deck.
    const blank = drawOuts(hole, board, Category.Flush, parseCards('Js Jc'))
    expect(blank.outs).toHaveLength(9)
    expect(blank.unseen).toBe(45)
    expect(() => drawOuts(hole, board, Category.Flush, parseCards('Ah Js'))).toThrow(/Duplicate/)
  })
})

describe('trueOuts', () => {
  it('discounts flush cards that give the set a full house', () => {
    // Hero's flush draw vs a set of sevens: 9h pairs the board and fills villain up.
    const result = trueOuts(parseCards('Ah Kh'), parseCards('7s 7d'), parseCards('7h 2h 9c'))
    expect(result.winning).toHaveLength(8)
    expect(formatCards(result.winning)).not.toContain('9h')
    expect(result.unseen).toBe(45)
  })

  it('finds ties', () => {
    const result = trueOuts(parseCards('As Kd'), parseCards('Ad Qc'), parseCards('Ah 7c 2d 3s'))
    expect(result.tying.length).toBe(0)
    expect(result.winning.length).toBeGreaterThan(30) // hero's king kicker is already ahead
  })
})

describe('aheadByRiver', () => {
  const c = parseCards

  it('counts every runout, so a set can still fill up against a flush', () => {
    // Eight turn cards put hero ahead, but "8 outs twice" (32.7%) overstates it:
    // the sevens redraw to a full house on the river.
    const hero = c('Ah Kh')
    const villain = c('7s 7d')
    const flop = c('7h 2h 9c')
    const result = aheadByRiver(hero, villain, flop)
    expect(result.runouts).toBe(990)
    expect(result.win).toBeCloseTo(244 / 990, 12) // 24.6%
    expect(result.tie).toBe(0)
    const naive = hitProbability(trueOuts(hero, villain, flop).winning.length, 45, 2)
    expect(naive).toBeCloseTo(0.327, 3)
    expect(naive - result.win).toBeGreaterThan(0.08)
  })

  it('counts running cards the turn outs miss', () => {
    // Six turn cards pair an overcard; runner-runner straights and flushes add more.
    const result = aheadByRiver(c('Ah Kd'), c('Qs Qc'), c('7h 2h 9c'))
    expect(result.win).toBeCloseTo(273 / 990, 12) // 27.6%
    expect(result.win).toBeGreaterThan(hitProbability(6, 45, 2))
  })

  it('is the plain outs count on the turn', () => {
    const hero = c('Ah Kh')
    const villain = c('7s 7d')
    const turn = c('7h 2h 9c 3s')
    const turnOuts = trueOuts(hero, villain, turn)
    const result = aheadByRiver(hero, villain, turn)
    expect(result.runouts).toBe(44)
    expect(result.win).toBeCloseTo(turnOuts.winning.length / 44, 12)
    expect(result.tie).toBeCloseTo(turnOuts.tying.length / 44, 12)
  })

  it('needs two full hands and a flop or turn', () => {
    expect(() => aheadByRiver(c('Ah'), c('7s 7d'), c('7h 2h 9c'))).toThrow(/two cards/)
    expect(() => aheadByRiver(c('Ah Kh'), c('7s 7d'), c('7h 2h'))).toThrow(/flop or turn/)
  })
})
