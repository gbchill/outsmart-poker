import { describe, expect, it, vi } from 'vitest'
import {
  RANK_NAMES_PLURAL,
  SUIT_NAMES,
  assertDistinct,
  parseCards,
  rankOf,
  remainingDeck,
  suitOf,
  type Card,
} from '../engine/cards.ts'
import { Category, categoryOf, decidingRank, evaluate } from '../engine/evaluator.ts'
import { drawOuts, trueOuts } from '../engine/outs.ts'
import { requiredEquity } from '../engine/odds.ts'
import { allowedKeys, isNumericCorrect, parseAnswer } from './answers.ts'
import { madeHandOuts } from './generators/outs.ts'
import { aMoney, rankName, withMoneyArticle } from './text.ts'
import { DRAWS, buildDraw, type DrawType } from './draws.ts'
import {
  LESSON_LENGTH,
  answerKey,
  buildLesson,
  exerciseFromId,
  makeExercise,
  maxSameAnswer,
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

  it('builds the same exercise whatever sort algorithm the browser uses', () => {
    // Missed questions are rebuilt from their seed. If a generator drew random
    // numbers inside a sort comparator, the result would depend on how many
    // comparisons the engine's sort makes, and another browser could rebuild a
    // different question. Swap in a different (stable) sort and compare.
    function insertionSort<T>(this: T[], compare?: (a: T, b: T) => number): T[] {
      const cmp =
        compare ?? ((a: T, b: T) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
      for (let i = 1; i < this.length; i++) {
        const item = this[i]!
        let j = i - 1
        while (j >= 0 && cmp(this[j]!, item) > 0) {
          this[j + 1] = this[j]!
          j--
        }
        this[j + 1] = item
      }
      return this
    }
    const build = () =>
      ALL_SKILLS.flatMap((skill) =>
        [0, 1, 2, 3, 4].flatMap((tier) =>
          [1, 2, 3].map((seed) => makeExercise(skill, seed * 31 + tier, tier)),
        ),
      )
    const expected = build()
    const sort = vi.spyOn(Array.prototype, 'sort').mockImplementation(insertionSort)
    let rebuilt: Exercise[]
    try {
      rebuilt = build()
    } finally {
      sort.mockRestore()
    }
    rebuilt.forEach((ex, i) => expect(ex, ex.id).toEqual(expected[i]))
  })
})

/** The number a learner types or the cards they tap. */
const countAnswer = (ex: Exercise) =>
  ex.kind === 'numeric' ? ex.answer : ex.kind === 'pick-cards' ? ex.answer.length : -1

describe('lessons vary', () => {
  it('never repeat one answer more often than the variety rule allows', () => {
    for (const skill of ALL_SKILLS) {
      const lessons = skill.id === 'call-fold-equity' ? 8 : 30
      for (let tier = 0; tier <= 4; tier++) {
        for (let seed = 1; seed <= lessons; seed++) {
          const counts = new Map<string, { n: number; cap: number }>()
          for (const ex of buildLesson(skill, tier, seed * 104_729 + tier)) {
            const entry = counts.get(answerKey(ex)) ?? { n: 0, cap: 0 }
            counts.set(answerKey(ex), {
              n: entry.n + 1,
              cap: Math.max(entry.cap, maxSameAnswer(ex)),
            })
          }
          for (const [key, { n, cap }] of counts) {
            expect(
              n,
              `${skill.id}, level ${tier + 1}, lesson ${seed}: "${key}"`,
            ).toBeLessThanOrEqual(cap)
          }
        }
      }
    }
  })

  it('make call and fold equally likely in the call-or-fold lessons', () => {
    for (const id of ['call-fold-draws', 'call-fold-equity']) {
      const skill = findSkill(id)!.skill
      const n = id === 'call-fold-equity' ? 150 : 400
      let calls = 0
      for (let seed = 1; seed <= n; seed++) {
        const ex = makeExercise(skill, seed, seed % 5)
        if (ex.kind !== 'choice') throw new Error('expected a decision')
        if (ex.options[ex.answer] === 'Call') calls++
      }
      expect(calls / n, id).toBeGreaterThan(0.4)
      expect(calls / n, id).toBeLessThan(0.6)
    }
  })

  it('include semi-bluffs that lose money', () => {
    const skill = findSkill('semi-bluff')!.skill
    let money = 0
    let losing = 0
    for (let seed = 1; seed <= 300; seed++) {
      const ex = makeExercise(skill, seed, seed % 5)
      if (ex.kind !== 'numeric' || ex.unit !== '$') continue
      money++
      if (ex.answer < 0) {
        losing++
        expect(ex.solution.at(-1)!.text).toMatch(/^Negative/)
      }
    }
    expect(losing / money).toBeGreaterThan(0.25)
  })

  it('start counting outs with flush draws, open-enders and gutshots', () => {
    const skill = findSkill('count-outs')!.skill
    const answers = new Set<number>()
    for (let seed = 1; seed <= 60; seed++) answers.add(countAnswer(makeExercise(skill, seed, 0)))
    expect([...answers].sort((a, b) => a - b)).toEqual([4, 8, 9])
  })
})

describe('answers recomputed independently', () => {
  it('made-hand outs match a card-by-card count', () => {
    const skill = findSkill('made-hand-outs')!.skill
    const counts = new Set<number>()
    for (let seed = 1; seed <= 250; seed++) {
      const ex = makeExercise(skill, seed, seed % 5)
      const t = ex.table!
      const all = [...t.hero!, ...t.board!]
      const before = categoryOf(evaluate(all))
      const pocketPair = rankOf(t.hero![0]!) === rankOf(t.hero![1]!)
      const heroRanks = t.hero!.map(rankOf)
      const counted = remainingDeck(all).filter((card) => {
        const after = categoryOf(evaluate([...all, card]))
        if (before === Category.Pair && pocketPair) return after === Category.Trips
        // One pair: only cards of your own ranks; a board pair is everyone's.
        if (before === Category.Pair) return heroRanks.includes(rankOf(card)) && after > before
        return after >= Category.FullHouse
      }).length
      expect(countAnswer(ex)).toBe(counted)
      counts.add(counted)
    }
    expect([...counts].sort((a, b) => a - b)).toEqual([2, 4, 5, 7, 10])
  })

  it('counting-cards answers match a recount of the table', () => {
    const skill = findSkill('counting-cards')!.skill
    const suitIndex = (word: string) => SUIT_NAMES.indexOf(word as (typeof SUIT_NAMES)[number])
    const rankIndex = (word: string) => RANK_NAMES_PLURAL.findIndex((w) => w.toLowerCase() === word)
    const matches = (word: string) => {
      const s = suitIndex(word)
      const r = rankIndex(word)
      if (s < 0 && r < 0) throw new Error(`unknown group "${word}"`)
      return (c: Card) => (s >= 0 ? suitOf(c) === s : rankOf(c) === r)
    }
    for (let seed = 1; seed <= 300; seed++) {
      const ex = makeExercise(skill, seed, seed % 5) as NumericExercise
      const unseen = remainingDeck(tableCards(ex))
      const either = /\*\*(\w+) or (\w+)\*\*/.exec(ex.prompt)
      const one = /\*\*(\w+)\*\* are still unseen/.exec(ex.prompt)
      const expected = /haven’t you seen/.test(ex.prompt)
        ? unseen.length
        : either
          ? unseen.filter((c) => matches(either[1]!)(c) || matches(either[2]!)(c)).length
          : unseen.filter(matches(one![1]!)).length
      expect(ex.answer, ex.prompt).toBe(expected)
    }
  })

  it('showdown explanations name the rank that decides', () => {
    const skill = findSkill('hand-rankings')!.skill
    let checked = 0
    for (let seed = 1; seed <= 200; seed++) {
      const ex = makeExercise(skill, seed, 3)
      if (ex.kind !== 'choice' || ex.answer === 2) continue
      const t = ex.table!
      const h = evaluate([...t.hero!, ...t.board!])
      const v = evaluate([...(t.villain as Card[]), ...t.board!])
      const d = decidingRank(h, v)!
      const why = ex.solution.at(-1)!.text
      expect(why).toContain(`${h > v ? 'your' : 'villain’s'} ${rankName(d.winner)}`)
      expect(why).toContain(`${h > v ? 'villain’s' : 'your'} ${rankName(d.loser)}`)
      checked++
    }
    expect(checked).toBeGreaterThan(150)
  })

  it('dirty outs cover sets, two pair and straight draws against a flush draw', () => {
    const skill = findSkill('dirty-outs')!.skill
    const answers = new Set<number>()
    for (let seed = 1; seed <= 200; seed++) answers.add(countAnswer(makeExercise(skill, seed, 2)))
    expect([...answers].sort((a, b) => a - b)).toEqual([3, 6, 7, 8])
  })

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
    // Counting unseen cards: 10 hearts and 2 nines left.
    const seen = c('Ah 9h Kh 9c 2d')
    expect(remainingDeck(seen).filter((card) => suitOf(card) === 2)).toHaveLength(10)
    expect(remainingDeck(seen).filter((card) => rankOf(card) === 7)).toHaveLength(2)
    // Improving a made hand.
    expect(madeHandOuts('one-pair', c('As Kd'), c('Ac 7h 2s'))).toHaveLength(5)
    expect(madeHandOuts('set', c('7s 7d'), c('Kc 7h 2d'))).toHaveLength(7)
    // A flush draw with two overcards, and a straight draw against a flush draw.
    expect(drawOuts(c('Ah Kh'), c('7h 4h 2c'), Category.Pair).outs).toHaveLength(15)
    expect(trueOuts(c('Jd Ts'), c('Ah Kh'), c('Kc 9h 8h')).winning).toHaveLength(6)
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
