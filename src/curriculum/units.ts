import { parseCards } from '../engine/cards.ts'
import { callFoldDraw, callFoldEquity } from './generators/decisions.ts'
import { countingCards, handRankings, percentages } from './generators/foundations.ts'
import { exactOdds, oddsConversion, ruleOf2And4Gen } from './generators/odds.ts'
import { comboDraws, countOuts, dirtyOuts } from './generators/outs.ts'
import { betSizeShortcuts, potOddsRatioGen, requiredEquityGen } from './generators/potOdds.ts'
import type { Skill, Unit } from './types.ts'

const c = parseCards

export const UNITS: Unit[] = [
  {
    id: 'foundations',
    title: 'Foundations',
    description: 'Hand rankings and the counting every other skill builds on.',
    skills: [
      {
        id: 'hand-rankings',
        title: 'Hand rankings',
        summary: 'Name the hand and pick the winner at showdown.',
        generate: handRankings,
        concept: [
          {
            title: 'Best five cards win',
            body: [
              'In Hold’em you make the best five-card hand from your two cards and the five on the board. You can use both, one, or none of your own cards.',
              'From strongest to weakest: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card.',
            ],
            table: { hero: c('Ah Kh'), board: c('Qh 7h 2h Jc 3d') },
            highlight: c('Ah Kh Qh 7h 2h'),
          },
          {
            title: 'Ties go to the kickers',
            body: [
              'When both players have the same kind of hand, compare the ranks that make it, then the leftover cards (kickers), one by one.',
              'If the best five cards are identical, the pot is split.',
            ],
          },
        ],
      },
      {
        id: 'counting-cards',
        title: 'Counting unseen cards',
        summary: 'How many cards are left, and how many of a suit or rank.',
        generate: countingCards,
        concept: [
          {
            title: 'Count what you can’t see',
            body: [
              'Poker math starts with the cards you haven’t seen. Your opponents’ cards are unknown to you, so they count as unseen too.',
              'On the flop you’ve seen 5 cards (2 + 3), so 47 are unseen. On the turn, 46.',
            ],
            formula: 'Flop: 52 − 5 = 47     Turn: 52 − 6 = 46',
          },
        ],
      },
      {
        id: 'percentages',
        title: 'Fractions to percentages',
        summary: 'Turn "9 out of 46" into a number you can compare.',
        generate: percentages,
        concept: [
          {
            title: 'Everything becomes a percentage',
            body: [
              'Chances and prices are easiest to compare as percentages. Divide the part by the whole and multiply by 100.',
              'A few to know by heart: 1 in 2 = 50%, 1 in 3 ≈ 33%, 1 in 4 = 25%, 1 in 5 = 20%.',
            ],
            formula: '9 ÷ 46 = 0.196 → 19.6%',
          },
        ],
      },
    ],
  },
  {
    id: 'outs',
    title: 'Outs',
    description: 'The cards that improve your hand, and the ones that only look like they do.',
    skills: [
      {
        id: 'count-outs',
        title: 'Counting outs',
        summary: 'Flush draws, straight draws and overcards.',
        generate: countOuts,
        concept: [
          {
            title: 'An out is a card that helps',
            body: [
              'An out is an unseen card that turns your hand into a winner. Here, any of the nine hearts you can’t see gives you a flush.',
            ],
            table: { hero: c('Ah Kh'), board: c('Qh 7h 2c') },
            formula: 'Flush draw: 13 − 4 = 9 outs',
          },
          {
            title: 'The common draws',
            body: [
              'Open-ended straight draw: two ranks finish it, so 8 outs. Gutshot: one rank fills the gap, so 4. Two overcards: pairing either one, so 6.',
            ],
            table: { hero: c('9s 8d'), board: c('7c 6h 2d') },
            formula: 'Open-ender: 2 ranks × 4 = 8 outs',
          },
        ],
      },
      {
        id: 'combo-draws',
        title: 'Combo draws',
        summary: 'Add the draws together without counting a card twice.',
        generate: comboDraws,
        concept: [
          {
            title: 'Don’t count a card twice',
            body: [
              'With a flush draw and an open-ender, some cards complete both. Add the draws, then subtract the overlap.',
              'Here a queen or a 7 makes a straight, and the Q♥ and 7♥ also make a flush, so they’re counted once.',
            ],
            table: { hero: c('Jh Th'), board: c('9h 8h 2c') },
            formula: '9 + 8 − 2 = 15 outs',
          },
        ],
      },
      {
        id: 'dirty-outs',
        title: 'Dirty outs',
        summary: 'Outs that complete your hand but still lose.',
        generate: dirtyOuts,
        concept: [
          {
            title: 'Some outs are poisoned',
            body: [
              'Against a set, a flush card that also pairs the board gives your opponent a full house. It completes your hand and still loses.',
              'Here the 9♥ is a heart, but it fills up the sevens.',
            ],
            table: { hero: c('Ah Kh'), villain: c('7s 7d'), board: c('7h 2h 9c') },
            highlight: c('7h 7s 7d'),
            formula: '9 hearts − 1 dirty = 8 real outs',
          },
        ],
      },
    ],
  },
  {
    id: 'odds',
    title: 'Odds of hitting',
    description: 'Turn outs into a chance: fast at the table, exact at home.',
    skills: [
      {
        id: 'rule-of-2-and-4',
        title: 'Rule of 2 and 4',
        summary: 'Estimate your chance to hit in seconds.',
        generate: ruleOf2And4Gen,
        concept: [
          {
            title: 'A shortcut that’s close enough',
            body: [
              'With one card to come, multiply your outs by 2. With two cards to come, multiply by 4.',
              'Only use ×4 on the flop when you’re all-in. If there’s more betting on the turn, you’re only paying to see one card.',
            ],
            formula: '9 outs: one card ≈ 18%, two cards ≈ 36%',
          },
        ],
      },
      {
        id: 'exact-odds',
        title: 'Exact odds',
        summary: 'Outs over unseen cards, and the two-card formula.',
        generate: exactOdds,
        concept: [
          {
            title: 'The exact version',
            body: [
              'For the next card: outs ÷ unseen cards.',
              'For two cards, it’s easier to find the chance of missing twice and subtract it from 1.',
            ],
            formula: '9 outs on the flop: 1 − (38/47 × 37/46) = 35.0%',
          },
        ],
      },
      {
        id: 'odds-conversion',
        title: 'Odds against',
        summary: 'Translate "4 to 1" into percentages and back.',
        generate: oddsConversion,
        concept: [
          {
            title: 'Two ways to say the same thing',
            body: [
              '"4 to 1 against" means 4 misses for every 1 hit: 1 hit in 5 tries, so 20%.',
              'With 9 outs on the turn, 37 cards miss and 9 hit: about 4.1 to 1 against.',
            ],
            formula: 'x : 1 against = 1 ÷ (x + 1)',
          },
        ],
      },
    ],
  },
  {
    id: 'pot-odds',
    title: 'Pot odds',
    description: 'What the pot is offering you, and how much equity a call needs.',
    skills: [
      {
        id: 'pot-odds-ratio',
        title: 'Pot odds',
        summary: 'What you can win compared with what it costs.',
        generate: potOddsRatioGen,
        concept: [
          {
            title: 'The price of a call',
            body: [
              'Pot odds compare what you can win with what you must put in. The pot is $100 and villain bets $50: you call $50 to win $150.',
            ],
            table: { pot: 100, villainBet: 50, villain: 'hidden', slots: 0 },
            formula: '$150 : $50 = 3 : 1',
          },
        ],
      },
      {
        id: 'required-equity',
        title: 'Required equity',
        summary: 'The win rate a call needs to break even.',
        generate: requiredEquityGen,
        concept: [
          {
            title: 'Your break-even point',
            body: [
              'To break even, you need to win the pot at least as often as your call is a share of the final pot.',
              'After you call $50, the pot is $200. You put in $50 of it, so you need 25%.',
            ],
            formula: 'call ÷ (pot + bet + call) = 50 ÷ 200 = 25%',
          },
        ],
      },
      {
        id: 'bet-size-shortcuts',
        title: 'Bet-size shortcuts',
        summary: 'The equity each common bet size demands.',
        generate: betSizeShortcuts,
        concept: [
          {
            title: 'Memorize five numbers',
            body: [
              'The answer only depends on the bet as a fraction of the pot. These come up constantly:',
            ],
            formula: '⅓ pot → 20%   ½ pot → 25%   ⅔ pot → 28.6%   pot → 33.3%   2× pot → 40%',
          },
        ],
      },
    ],
  },
  {
    id: 'decisions',
    title: 'Call or fold',
    description: 'Put it together: compare your equity with the price.',
    skills: [
      {
        id: 'call-fold-draws',
        title: 'Drawing hands',
        summary: 'Is your draw worth the price?',
        generate: callFoldDraw,
        concept: [
          {
            title: 'Equity versus price',
            body: [
              'Call when your chance to win is higher than the equity the price demands. Fold when it’s lower.',
              'With a flush draw on the turn you hit about 20% of the time. Facing a half-pot bet you need 25%, so this is a fold (unless you expect to win more later).',
            ],
            table: {
              hero: c('Ah Kh'),
              board: c('Qh 7h 2c 3s'),
              villain: 'hidden',
              pot: 100,
              villainBet: 50,
            },
            formula: '19.6% < 25% → fold',
          },
        ],
      },
      {
        id: 'call-fold-equity',
        title: 'Against a shown hand',
        summary: 'Exact equity against a known hand, versus the price.',
        generate: callFoldEquity,
        concept: [
          {
            title: 'Exact equity',
            body: [
              'When you know villain’s hand, your equity is the share of the pot you’d win across every possible runout. Ties count as half.',
              'Outsmart counts every runout exactly, so the answers are precise, not estimates.',
            ],
          },
        ],
      },
    ],
  },
]

export const ALL_SKILLS: Skill[] = UNITS.flatMap((u) => u.skills)

export function findSkill(id: string): { skill: Skill; unit: Unit; index: number } | null {
  let index = 0
  for (const unit of UNITS) {
    for (const skill of unit.skills) {
      if (skill.id === id) return { skill, unit, index }
      index++
    }
  }
  return null
}
