import { describe, expect, it } from 'vitest'
import { assertDistinct, parseCards } from '../engine/cards.ts'
import { Category } from '../engine/evaluator.ts'
import { drawOuts, trueOuts } from '../engine/outs.ts'
import { requiredEquity } from '../engine/odds.ts'
import { allowedKeys, isNumericCorrect, parseAnswer } from './answers.ts'
import { aMoney, withMoneyArticle } from './text.ts'
import { DRAWS, buildDraw, type DrawType } from './draws.ts'
import {
  LESSON_LENGTH,
  buildLesson,
  exerciseFromId,
  makeExercise,
  skillStatuses,
} from './lesson.ts'
import { Rng } from '../engine/rng.ts'
import type { Exercise, NumericExercise } from './types.ts'
import { ALL_SKILLS, UNITS, findSkill } from './units.ts'

const SEEDS = 120

function tableCards(ex: Exercise): number[] {
  const t = ex.table
  if (!t) return []
  return [...(t.hero ?? []), ...(Array.isArray(t.villain) ? t.villain : []), ...(t.board ?? [])]
}

function canonicalInput(ex: NumericExercise): string {
  return String(ex.answer)
}

describe('every generator, every tier', () => {
  for (const skill of ALL_SKILLS) {
    it(`${skill.id} produces valid, self-consistent exercises`, () => {
      for (let tier = 0; tier <= 4; tier++) {
        for (let seed = 1; seed <= SEEDS / (skill.id === 'call-fold-equity' ? 4 : 1); seed++) {
          const ex = makeExercise(skill, seed * 7919 + tier, tier)
          expect(ex.prompt.length).toBeGreaterThan(0)
          expect(ex.hint.length).toBeGreaterThan(0)
          expect(ex.solution.length).toBeGreaterThan(0)
          expect(ex.answerLabel.length).toBeGreaterThan(0)
          expect(() => assertDistinct(tableCards(ex))).not.toThrow()

          if (ex.kind === 'choice') {
            expect(ex.options.length).toBeGreaterThanOrEqual(2)
            expect(new Set(ex.options).size).toBe(ex.options.length)
            expect(ex.answer).toBeGreaterThanOrEqual(0)
            expect(ex.answer).toBeLessThan(ex.options.length)
          } else if (ex.kind === 'numeric') {
            expect(Number.isFinite(ex.answer)).toBe(true)
            expect(isNumericCorrect(canonicalInput(ex), ex)).toBe(true)
          } else {
            expect(ex.answer.length).toBeGreaterThan(0)
            for (const card of ex.answer) expect(ex.dead).not.toContain(card)
            for (const card of tableCards(ex)) expect(ex.dead).toContain(card)
          }
        }
      }
    })
  }

  it('is deterministic for a seed', () => {
    for (const skill of ALL_SKILLS) {
      const a = makeExercise(skill, 4242, 2)
      const b = makeExercise(skill, 4242, 2)
      expect(a).toEqual(b)
    }
  })
})

describe('answers recomputed independently', () => {
  it('outs exercises match the engine', () => {
    const skill = findSkill('count-outs')!.skill
    for (let seed = 1; seed <= 200; seed++) {
      const ex = makeExercise(skill, seed, seed % 5)
      const t = ex.table!
      const counted = (
        ['flush', 'oesd', 'gutshot', 'double-gutshot', 'overcards'] as DrawType[]
      ).map((type) => drawOuts(t.hero!, t.board!, DRAWS[type].target).outs.length)
      const answer =
        ex.kind === 'numeric' ? ex.answer : ex.kind === 'pick-cards' ? ex.answer.length : -1
      expect(counted).toContain(answer)
    }
  })

  it('dirty outs match a fresh true-outs count', () => {
    const skill = findSkill('dirty-outs')!.skill
    for (let seed = 1; seed <= 150; seed++) {
      const ex = makeExercise(skill, seed, seed % 5)
      const t = ex.table!
      const winning = trueOuts(t.hero!, t.villain as number[], t.board!).winning
      const answer =
        ex.kind === 'numeric' ? ex.answer : ex.kind === 'pick-cards' ? ex.answer.length : -1
      expect(answer).toBe(winning.length)
      expect(winning.length).toBeLessThan(9)
      // On the flop villain can still fill up on the river, so the question is about the turn.
      if (t.board!.length === 3) expect(ex.prompt).toMatch(/ahead(\*\*)? (on|after) the turn/)
    }
  })

  it('required-equity answers match the formula', () => {
    const skill = findSkill('required-equity')!.skill
    for (let seed = 1; seed <= 200; seed++) {
      const ex = makeExercise(skill, seed, seed % 5) as NumericExercise
      const { pot, villainBet } = ex.table!
      expect(Math.abs(ex.answer - requiredEquity(pot!, villainBet!) * 100)).toBeLessThanOrEqual(
        0.051,
      )
    }
  })

  it('call/fold decisions are never closer than 3 points', () => {
    const skill = findSkill('call-fold-draws')!.skill
    for (let seed = 1; seed <= 150; seed++) {
      const ex = makeExercise(skill, seed, seed % 5)
      if (ex.kind !== 'choice') throw new Error('expected a decision')
      expect(ex.options).toEqual(['Fold', 'Call'])
      const [eqText, reqText] = ex.answerLabel.match(/[\d.]+%/g)!
      const gap = Math.abs(parseFloat(eqText!) - parseFloat(reqText!))
      expect(gap).toBeGreaterThanOrEqual(2.9)
      expect(ex.answer === 1).toBe(parseFloat(eqText!) > parseFloat(reqText!))
    }
  })
})

describe('explanations say only what the numbers support', () => {
  const solutionText = (ex: Exercise) =>
    ex.solution.map((s) => `${s.text} ${s.math ?? ''}`).join(' ')

  it('rule of 2 and 4 corrects the shortcut when it runs more than 3 points high', () => {
    const skill = findSkill('rule-of-2-and-4')!.skill
    let corrected = 0
    for (let seed = 1; seed <= 600; seed++) {
      const ex = makeExercise(skill, seed, seed % 5) as NumericExercise
      const text = solutionText(ex)
      const exact = Number(/exact answer is ([\d.]+)%/.exec(text)![1])
      if (ex.answer - exact > 3) {
        // 15 outs with two cards: ×4 says 60%, the truth is 54.1%.
        corrected++
        expect(text).not.toContain('close enough')
        expect(text).toContain('runs high')
        const fixed = Number(/= (\d+)%$/.exec(ex.solution[ex.solution.length - 1]!.math!)![1])
        expect(Math.abs(fixed - exact)).toBeLessThan(2)
      } else {
        expect(text).toContain('close enough')
        expect(Math.abs(ex.answer - exact)).toBeLessThanOrEqual(3)
      }
    }
    expect(corrected).toBeGreaterThan(0)
  })

  it('bet-size shortcuts show arithmetic that gives the stated answer', () => {
    const skill = findSkill('bet-size-shortcuts')!.skill
    for (let seed = 1; seed <= 200; seed++) {
      const ex = makeExercise(skill, seed, seed % 5)
      const [, bet, finalPot, shown] = /^(\d+) ÷ (\d+) = ([\d.]+)%$/.exec(ex.solution[0]!.math!)!
      expect(Math.abs((Number(bet) / Number(finalPot)) * 100 - Number(shown))).toBeLessThan(0.051)
    }
  })
})

describe('draw templates', () => {
  it('always deal the textbook number of outs', () => {
    const rng = new Rng(99)
    for (const type of Object.keys(DRAWS) as DrawType[]) {
      for (let i = 0; i < 40; i++) {
        const spot = buildDraw(rng, type, i % 2 ? 'flop' : 'turn')
        expect(spot.outs).toHaveLength(DRAWS[type].outs)
      }
    }
  })
})

describe('concept card examples are correct', () => {
  it('matches the numbers the cards teach', () => {
    const c = parseCards
    expect(drawOuts(c('Ah Kh'), c('Qh 7h 2c'), Category.Flush).outs).toHaveLength(9)
    expect(drawOuts(c('9s 8d'), c('7c 6h 2d'), Category.Straight).outs).toHaveLength(8)
    expect(drawOuts(c('Jh Th'), c('9h 8h 2c'), Category.Straight).outs).toHaveLength(15)
    expect(trueOuts(c('Ah Kh'), c('7s 7d'), c('7h 2h 9c')).winning).toHaveLength(8)
    expect(drawOuts(c('Ah Kh'), c('Qh 7h 2c 3s'), Category.Flush).outs.length / 46).toBeCloseTo(
      0.196,
      3,
    )
  })
})

describe('answer parsing', () => {
  const pctEx = { kind: 'numeric', answer: 25, tolerance: 1, unit: '%' } as NumericExercise
  it('reads percentages the way people type them', () => {
    expect(isNumericCorrect('25', pctEx)).toBe(true)
    expect(isNumericCorrect('25%', pctEx)).toBe(true)
    expect(isNumericCorrect(' 24.5 % ', pctEx)).toBe(true)
    expect(isNumericCorrect('0.25', pctEx)).toBe(true)
    expect(isNumericCorrect('27', pctEx)).toBe(false)
    expect(isNumericCorrect('', pctEx)).toBe(false)
    expect(isNumericCorrect('abc', pctEx)).toBe(false)
  })

  it('reads ratios', () => {
    expect(parseAnswer('3:1', 'ratio')).toBe(3)
    expect(parseAnswer('3 to 1', 'ratio')).toBe(3)
    expect(parseAnswer('7:2', 'ratio')).toBe(3.5)
    expect(parseAnswer('3', 'ratio')).toBe(3)
    expect(parseAnswer('3:0', 'ratio')).toBeNull()
  })

  it('reads money with signs', () => {
    expect(parseAnswer('$1,250', '$')).toBe(1250)
    expect(parseAnswer('−20', '$')).toBe(-20)
  })

  it('offers the right keys', () => {
    expect(allowedKeys('outs')).not.toContain('%')
    expect(allowedKeys('ratio')).toContain(':')
  })
})

describe('lessons', () => {
  it('builds a full lesson of distinct exercises', () => {
    for (const skill of ALL_SKILLS) {
      const lesson = buildLesson(skill, 1, 12345)
      expect(lesson).toHaveLength(LESSON_LENGTH)
      expect(new Set(lesson.map((e) => e.id)).size).toBe(LESSON_LENGTH)
    }
  })

  it('re-creates an exercise from its id', () => {
    const ex = makeExercise(ALL_SKILLS[3]!, 777, 2)
    expect(exerciseFromId(ex.id)).toEqual(ex)
    expect(exerciseFromId('nope:1:1')).toBeNull()
  })

  it('unlocks skills in order', () => {
    const first = ALL_SKILLS[0]!.id
    const second = ALL_SKILLS[1]!.id
    const third = ALL_SKILLS[2]!.id
    let statuses = skillStatuses({})
    expect(statuses[first]).toBe('current')
    expect(statuses[second]).toBe('locked')
    statuses = skillStatuses({ [first]: { level: 1, lessonsAtLevel: 0, attempts: 8, correct: 8 } })
    expect(statuses[first]).toBe('completed')
    expect(statuses[second]).toBe('current')
    expect(statuses[third]).toBe('locked')
    statuses = skillStatuses({ [first]: { level: 5, lessonsAtLevel: 0, attempts: 8, correct: 8 } })
    expect(statuses[first]).toBe('mastered')
  })

  it('has unique skill ids across units', () => {
    const ids = UNITS.flatMap((u) => u.skills.map((s) => s.id))
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('money in sentences', () => {
  it('picks a or an the way the amount is read aloud', () => {
    expect([50, 80, 8, 11, 18, 100, 800, 1800, 8500, 11000, 18500, 110].map(aMoney)).toEqual([
      'a $50',
      'an $80',
      'an $8',
      'an $11',
      'an $18',
      'a $100',
      'an $800',
      'a $1,800',
      'an $8,500',
      'an $11,000',
      'an $18,500',
      'a $110',
    ])
    expect(withMoneyArticle('$83.33')).toBe('an $83.33')
    expect(withMoneyArticle('$166.67')).toBe('a $166.67')
  })
})
