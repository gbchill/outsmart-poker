import { describe, expect, it } from 'vitest'
import { formatCards, parseCards } from './cards.ts'
import { Category } from './evaluator.ts'
import { drawOuts, trueOuts } from './outs.ts'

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
