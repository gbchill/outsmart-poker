import { describe, expect, it } from 'vitest'
import { potOddsRatio, requiredEquity } from '../engine/odds.ts'
import { Rng } from '../engine/rng.ts'
import { MIN_GAP_PCT, MIN_GAP_RATIO, sprintQuestion, sprintTier } from './generators/sprint.ts'
import { parseAnswer } from './answers.ts'

const pctOf = (label: string) => parseFloat(label)

describe('sprint questions', () => {
  it('always have one right answer, recomputed from the table', () => {
    for (let tier = 0; tier <= 4; tier++) {
      for (let seed = 1; seed <= 300; seed++) {
        const q = sprintQuestion(new Rng(seed * 31 + tier), tier)
        if (q.kind !== 'choice') throw new Error('sprint questions are multiple choice')
        expect(new Set(q.options).size).toBe(q.options.length)
        expect(q.answer).toBeGreaterThanOrEqual(0)
        expect(q.answer).toBeLessThan(q.options.length)
        expect(q.options[q.answer]).toBe(
          q.answerLabel.split(' (')[0]!.replace(/^(Call|Fold)$/, '$1'),
        )

        const pot = q.table?.pot
        const bet = q.table?.villainBet
        if (q.prompt === 'Equity needed to call?' && pot && bet) {
          expect(
            Math.abs(pctOf(q.options[q.answer]!) - requiredEquity(pot, bet) * 100),
          ).toBeLessThan(0.051)
        }
        if (q.prompt === 'Your pot odds?' && pot && bet) {
          expect(
            Math.abs(parseAnswer(q.options[q.answer]!, 'ratio')! - potOddsRatio(pot, bet)),
          ).toBeLessThan(0.051)
        }
        if (q.prompt === 'Call or fold?') {
          const eq = pctOf(/equity: ([\d.]+)%/.exec(q.context!)![1]!) / 100
          expect(q.answer === 1).toBe(eq > requiredEquity(pot!, bet!))
          expect(Math.abs(eq - requiredEquity(pot!, bet!))).toBeGreaterThan(0.04)
        }
      }
    }
  })

  it('keeps options far enough apart to answer quickly', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const q = sprintQuestion(new Rng(seed), seed % 5)
      if (q.kind !== 'choice' || q.options.length !== 4) continue
      const values = q.options.map((o) => (o.includes(':') ? parseAnswer(o, 'ratio')! : pctOf(o)))
      const gap = q.options[0]!.includes(':') ? MIN_GAP_RATIO : MIN_GAP_PCT
      for (let i = 0; i < 4; i++)
        for (let j = i + 1; j < 4; j++)
          expect(Math.abs(values[i]! - values[j]!)).toBeGreaterThanOrEqual(gap - 0.11)
    }
  })

  it('gets harder every five correct answers', () => {
    expect([0, 4, 5, 9, 10, 20, 99].map(sprintTier)).toEqual([0, 0, 1, 1, 2, 4, 4])
  })
})
