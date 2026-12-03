import { parseCards } from '../engine/cards.ts'
import { alphaGen, mdfGen, valueBluffRatioGen } from './generators/betSizing.ts'
import {
  blockersGen,
  combosGen,
  preflopOddsGen,
  valueBluffCombosGen,
} from './generators/combinatorics.ts'
import { callFoldDraw, callFoldEquity } from './generators/decisions.ts'
import { RFI, RFI_PERCENT } from './data/rfi-ranges.ts'
import { bluffEvGen, evCallGen, impliedOddsGen, semiBluffGen } from './generators/ev.ts'
import { readingTheGrid, rfiBySeat } from './generators/preflop.ts'
import { bbCallGen, chartGrid, sbPushGen, whyPushFold } from './generators/pushfold.ts'
import { countingCards, handRankings, percentages } from './generators/foundations.ts'
import { exactOdds, oddsConversion, ruleOf2And4Gen } from './generators/odds.ts'
import { comboDraws, countOuts, dirtyOuts, madeHandOutsGen } from './generators/outs.ts'
import { betSizeShortcuts, potOddsRatioGen, requiredEquityGen } from './generators/potOdds.ts'
import type { Skill, Unit } from './types.ts'
import { pct } from './text.ts'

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
            reference: 'hand-rankings',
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
          {
            title: 'Thirteen of a suit, four of a rank',
            body: [
              'A deck has four suits of 13 cards, and four cards of each rank, one in each suit.',
              'To count what’s left of a suit or a rank, start from 13 or 4 and subtract the ones you can see. The next unit counts outs this way.',
            ],
            table: { hero: c('Ah 9h'), board: c('Kh 9c 2d') },
            highlight: c('Ah 9h Kh 9c'),
            formula: 'Hearts: 13 − 3 = 10     Nines: 4 − 2 = 2',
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
        id: 'made-hand-outs',
        title: 'Improving a made hand',
        summary: 'Pairs to sets, two pair to a full house.',
        generate: madeHandOutsGen,
        concept: [
          {
            title: 'Made hands have outs too',
            body: [
              'Draws aren’t the only hands that improve. With one pair, a card that pairs your other card gives you two pair, and another card of your pair gives you three of a kind.',
              'A card that only pairs the board doesn’t count: every player shares that pair.',
            ],
            table: { hero: c('As Kd'), board: c('Ac 7h 2s') },
            highlight: c('As Ac'),
            formula: '3 kings + 2 aces = 5 outs',
          },
          {
            title: 'Pairs, two pair and sets',
            body: [
              'A pocket pair that misses the flop has 2 outs to three of a kind. Made with a pocket pair, three of a kind is called a set.',
              'Two pair has 4 outs to a full house. A set has 7 on the flop: the last card of its rank for four of a kind, and three of each other board card for a full house.',
            ],
            table: { hero: c('7s 7d'), board: c('Kc 7h 2d') },
            highlight: c('7s 7d 7h'),
            formula:
              'Pocket pair → set: 2\nTwo pair → full house: 4\nSet → full house or better: 7',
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
          {
            title: 'Overcards add up too',
            body: [
              'Two cards above the board add 6 outs: three of each pairs you higher than the board.',
              'With the ace and king of hearts, none of the aces and kings left is a heart, so nothing is counted twice.',
            ],
            table: { hero: c('Ah Kh'), board: c('7h 4h 2c') },
            formula: '9 + 6 = 15 outs',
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
          {
            title: 'Your straight, their flush',
            body: [
              'A queen or a 7 makes your straight. But villain has a pair of kings and two hearts, so the Q♥ and 7♥ give them a flush, and a flush beats a straight.',
            ],
            table: { hero: c('Jd Ts'), villain: c('Ah Kh'), board: c('Kc 9h 8h') },
            highlight: c('Ah Kh 9h 8h'),
            formula: '8 − 2 hearts = 6 real outs',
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
              'With more than 8 outs, ×4 runs high: 15 outs is really 54%, not 60%. Subtract the outs above 8 to correct it.',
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
  {
    id: 'expected-value',
    title: 'Expected value',
    description: 'What a decision wins or loses on average, in dollars.',
    skills: [
      {
        id: 'ev-call',
        title: 'EV of a call',
        summary: 'Your share of the final pot, minus the call.',
        generate: evCallGen,
        concept: [
          {
            title: 'The average result',
            body: [
              'Expected value (EV) is what a decision wins or loses on average, if you could make it many times.',
              'When you call, you win your equity’s share of the final pot, and you always pay the call.',
            ],
            table: { pot: 100, villainBet: 50, villain: 'hidden', slots: 0 },
            formula: '30% × $200 − $50 = +$10',
          },
          {
            title: 'Zero is break-even',
            body: [
              'At exactly the required equity a call is worth $0. Above it, calling makes money. Below it, folding (always $0) is better.',
            ],
            formula: '25% × $200 − $50 = $0',
          },
        ],
      },
      {
        id: 'bluff-ev',
        title: 'Bluff EV',
        summary: 'A bluff wins only when they fold.',
        generate: bluffEvGen,
        concept: [
          {
            title: 'Folds pay, calls cost',
            body: [
              'A pure bluff can’t win at showdown. It wins the pot when villain folds and loses the bet when villain calls.',
              'Here your flush draw missed. You bet $50 into $100, and villain folds half the time.',
            ],
            table: {
              hero: c('8h 7h'),
              board: c('Ah Kc 4h 2s Qd'),
              villain: 'hidden',
              pot: 100,
              heroBet: 50,
            },
            formula: '50% × $100 − 50% × $50 = +$25',
          },
          {
            title: 'The break-even fold rate',
            body: [
              'A bluff breaks even when folds win back what the calls cost: your bet divided by the pot plus your bet.',
            ],
            formula: '$50 ÷ ($100 + $50) = 33.3%',
          },
        ],
      },
      {
        id: 'implied-odds',
        title: 'Implied odds',
        summary: 'When later streets pay for a call that’s too expensive now.',
        generate: impliedOddsGen,
        concept: [
          {
            title: 'Money you win later',
            body: [
              'Sometimes the price is too high right now, but you’ll win more on the river when you hit.',
              'A turn flush draw hits 9 of 46 cards: about 4.1 to 1 against. To call $50, a hit must pay about $205, and the pot only holds $150.',
            ],
            table: {
              hero: c('Ah Kh'),
              board: c('Qh 7h 2c 3s'),
              villain: 'hidden',
              pot: 100,
              villainBet: 50,
            },
            formula: '$50 × 37 ÷ 9 − $150 = $55.56 more',
          },
        ],
      },
      {
        id: 'semi-bluff',
        title: 'Semi-bluffs',
        summary: 'Bet a draw: win now when they fold, or later when you hit.',
        generate: semiBluffGen,
        concept: [
          {
            title: 'Two ways to win',
            body: [
              'A semi-bluff is a bet with a draw. You win the pot when villain folds, and when called you still hit about 35% of the time.',
              'Shoving $100 into $100 with this flush draw when villain folds 40% of the time:',
            ],
            table: {
              hero: c('Jh Th'),
              board: c('Ah 7h 2c'),
              villain: 'hidden',
              pot: 100,
              heroBet: 100,
            },
            formula: '40% × $100 + 60% × (35% × $300 − $100) ≈ +$43',
          },
        ],
      },
    ],
  },
  {
    id: 'combinatorics',
    title: 'Combinatorics',
    description: 'Count the hands villain can hold, and the cards that block them.',
    skills: [
      {
        id: 'combos',
        title: 'Counting combos',
        summary: 'Pairs, suited and offsuit hands, and what the board removes.',
        generate: combosGen,
        concept: [
          {
            title: 'Hands come in combos',
            body: [
              'AK can be dealt in 16 ways, one for each pairing of suits. Each way is a combo: 4 suited and 12 offsuit.',
              'A pair like AA has 6 combos: pick two of the four aces.',
            ],
            combos: { high: 12, low: 11, dead: [] },
            formula: 'AK: 4 × 4 = 16     AA: C(4, 2) = 6',
          },
          {
            title: 'The board removes combos',
            body: [
              'Villain can’t hold a card you can see. With an ace on the board, three aces are left for villain’s AK.',
            ],
            table: { board: c('As 7d 2c'), villain: 'hidden', slots: 5 },
            combos: { high: 12, low: 11, dead: c('As 7d 2c') },
            formula: '3 × 4 = 12 combos of AK',
          },
        ],
      },
      {
        id: 'blockers',
        title: 'Blockers',
        summary: 'The cards in your hand are cards villain can’t have.',
        generate: blockersGen,
        concept: [
          {
            title: 'You hold their cards',
            body: [
              'Your own cards are blockers. Holding one ace cuts villain’s AA from 6 combos to 3.',
            ],
            table: { hero: c('Ad Qc'), villain: 'hidden', slots: 0 },
            combos: { high: 12, low: 12, dead: c('Ad Qc') },
            formula: 'AA with an ace in your hand: C(3, 2) = 3',
          },
        ],
      },
      {
        id: 'preflop-odds',
        title: 'Preflop odds',
        summary: 'Pairs, sets and flushes, counted rather than memorised.',
        generate: preflopOddsGen,
        concept: [
          {
            title: 'Count, then divide',
            body: [
              'Every preflop chance is the combos that do it over all the combos possible.',
              'There are 1,326 starting hands and 78 of them are pairs, so you’re dealt a pair 1 time in 17. A pair flops a set or better about 1 time in 8.5.',
            ],
            formula: '78 ÷ 1,326 = 5.9%     set on the flop: 11.8%',
          },
        ],
      },
      {
        id: 'value-bluff-combos',
        title: 'Value versus bluffs',
        summary: 'Count villain’s bluffs to decide a river call.',
        generate: valueBluffCombosGen,
        concept: [
          {
            title: 'How often are they bluffing?',
            body: [
              'When villain bets the river, count their value combos and their bluff combos. A bluff-catcher wins exactly as often as villain is bluffing.',
              'Compare that share with the equity the price demands.',
            ],
            formula: '8 bluffs ÷ 20 combos = 40%  >  25% needed → call',
          },
        ],
      },
    ],
  },
  {
    id: 'bet-sizing',
    title: 'Bet sizing',
    description: 'What a bet size asks of both players.',
    skills: [
      {
        id: 'alpha',
        title: 'Alpha',
        summary: 'How often a bluff has to work.',
        generate: alphaGen,
        concept: [
          {
            title: 'The bluffer’s number',
            body: [
              'Alpha is the fold rate a pure bluff needs to break even: what you risk over what you risk plus the pot.',
              'Bet half the pot and villain must fold a third of the time.',
            ],
            table: { pot: 100, heroBet: 50, villain: 'hidden', slots: 0 },
            formula: '$50 ÷ ($100 + $50) = 33.3%',
          },
        ],
      },
      {
        id: 'mdf',
        title: 'Minimum defense',
        summary: 'How much of your range must keep going.',
        generate: mdfGen,
        concept: [
          {
            title: 'Defend enough',
            body: [
              'If you fold too often, villain profits by betting any two cards. The minimum defense frequency (MDF) is the share of your range that has to continue to stop that.',
              'It’s the other side of alpha: 1 − alpha.',
              'It guards against over-folding to someone who bluffs enough. Against a player who rarely bluffs, fold more than MDF says.',
            ],
            table: { pot: 100, villainBet: 50, villain: 'hidden', slots: 0 },
            formula: '$100 ÷ ($100 + $50) = 66.7%',
          },
        ],
      },
      {
        id: 'value-bluff-ratio',
        title: 'Value-to-bluff ratio',
        summary: 'How many bluffs a river bet can carry.',
        generate: valueBluffRatioGen,
        concept: [
          {
            title: 'Balance the river',
            body: [
              'On the river, bluff exactly as often as villain needs equity to call. Their bluff-catchers then break even.',
              'With a pot-sized bet villain needs 33.3%, so you bet two value hands for every bluff.',
            ],
            table: { pot: 100, heroBet: 100, villain: 'hidden', slots: 0 },
            formula: '$100 ÷ ($100 + 2 × $100) = 33.3%     value : bluff = 2 : 1',
          },
        ],
      },
    ],
  },
  {
    id: 'preflop-opens',
    title: 'Preflop opens',
    description: 'Which hands to open from each seat at a 6-max table.',
    skills: [
      {
        id: 'reading-the-grid',
        title: 'Reading the grid',
        summary: 'Where every starting hand lives on the 13×13 chart.',
        generate: readingTheGrid,
        concept: [
          {
            title: 'Thirteen by thirteen',
            body: [
              'Every starting hand fits on one grid. Pairs run down the diagonal. Suited hands sit above it and offsuit hands below, with the higher card first.',
              'The outlined square is AKs: row A, column K, above the diagonal. Its mirror below the diagonal is AKo.',
            ],
            grid: {
              cells: Object.fromEntries(
                ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', '77', '66', '55', '44', '33', '22'].map(
                  (cls) => [cls, 1],
                ),
              ),
              mark: 'AKs',
              caption: 'Pairs shaded, AKs outlined',
            },
            formula: '13 pairs + 78 suited + 78 offsuit = 169 hands',
          },
        ],
      },
      {
        id: 'rfi-by-seat',
        title: 'Opening by seat',
        summary: 'Raise or fold when everyone before you has folded.',
        generate: rfiBySeat,
        concept: [
          {
            title: 'The later, the wider',
            body: [
              'When it’s folded to you, the players left to act are the ones who can wake up with a big hand. Under the gun five players are behind you; on the button only the blinds.',
              'So from under the gun to the button, each seat opens everything the seat before it opens, plus more. This is the cutoff:',
            ],
            grid: {
              cells: Object.fromEntries([...RFI.CO].map((cls) => [cls, 1])),
              caption: `Cutoff: opens ${pct(RFI_PERCENT.CO)} of hands`,
            },
            formula: `UTG ${pct(RFI_PERCENT.UTG)} → HJ ${pct(RFI_PERCENT.HJ)} → CO ${pct(RFI_PERCENT.CO)} → BTN ${pct(RFI_PERCENT.BTN)}`,
          },
          {
            title: 'A baseline, not gospel',
            body: [
              'These ranges are a simplified starting point for 100bb 6-max games, written for Outsmart. Solver strategies mix some hands, and good players adjust to who’s behind them.',
              'Learn the shape first: pairs and suited aces almost everywhere, offsuit hands only from late seats.',
              'The small blind is the exception to "later is wider". Only the big blind is behind, but you act first on every later street, so it opens a little tighter than the button.',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'push-fold',
    title: 'Push or fold',
    description: 'Short-stacked heads-up: shove, call or fold by the numbers.',
    skills: [
      {
        id: 'push-fold-why',
        title: 'Why short stacks shove',
        summary: 'Below about 10bb, all-in or fold is close to optimal.',
        generate: whyPushFold,
        concept: [
          {
            title: 'No room to play',
            body: [
              'With 10bb, a raise to 2.5bb puts a quarter of your stack in. If you’re re-raised all-in you’ll usually have the price to call, so the raise has already committed you.',
              'Shoving instead puts the decision on your opponent, and they can only stop you by calling off their whole stack.',
            ],
            table: {
              villain: 'hidden',
              villainLabel: 'SB · all-in',
              villainBet: 10,
              heroBet: 1,
              unit: 'bb',
              slots: 0,
            },
            formula: 'Call 9bb for a 20bb pot: 9 ÷ 20 = 45% needed',
          },
        ],
      },
      {
        id: 'sb-push',
        title: 'Small blind shoves',
        summary: 'The Nash shoving range from 1 to 25 big blinds.',
        generate: sbPushGen,
        concept: [
          {
            title: 'Solved, not guessed',
            body: [
              'Heads-up push/fold is small enough to solve. Outsmart computes the Nash equilibrium for every stack from 1bb to 25bb: a strategy that can’t be exploited, even by someone who knows it.',
              'At 10bb the small blind shoves more than half of all hands.',
              'Past about 10bb, good players also limp and raise small. The deeper charts are the answer to the shove-or-fold game, not to all of poker.',
            ],
            grid: chartGrid('push', 10),
          },
        ],
      },
      {
        id: 'bb-call',
        title: 'Big blind calls',
        summary: 'Which hands call a Nash shove.',
        generate: bbCallGen,
        concept: [
          {
            title: 'Calling is tighter than shoving',
            body: [
              'The shover wins when you fold and sometimes when called. You only win by calling with a better hand, so the big blind calls a much tighter range than the small blind shoves.',
            ],
            grid: chartGrid('call', 10),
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
