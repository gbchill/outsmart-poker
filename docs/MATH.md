# The math in Outsmart

Every number Outsmart shows comes from code in [`src/engine`](../src/engine), and every
lesson answer is computed by that engine rather than typed in. This page lists the
formulas, with a worked example for each and the file that implements it. It ends with
how each part is tested.

## Conventions

All bet math uses three letters, in the code and in every lesson explanation:

| Symbol | Meaning                                      |
| ------ | -------------------------------------------- |
| **P**  | the pot before the opponent bets             |
| **B**  | the opponent's bet                           |
| **C**  | what you must put in to call (usually C = B) |

Probabilities are fractions in the code (0.25) and percentages on screen (25%).
Expected values are measured from the moment of the decision: money already in the pot
isn't yours any more.

## Hand ranking

[`evaluator.ts`](../src/engine/evaluator.ts) scores the best five-card hand out of five,
six or seven cards as one integer:

```
value = category << 20 | r1 << 16 | r2 << 12 | r3 << 8 | r4 << 4 | r5
```

The category (high card = 0 … straight flush = 8) sits in the top bits. The five 4-bit
"nibbles" hold the ranks that break ties, most important first. A bigger number is
always a better hand, and equal numbers are exact ties, so comparing hands is plain
integer comparison. Straights come from a 13-bit rank mask; the wheel (A-2-3-4-5) is a
five-high straight.

The order of the categories is the order of rarity in five cards: of the 2,598,960
five-card hands, 1,098,240 are a pair (1 in 2.4) and 40 are a straight flush (1 in
64,974). The hand-rankings chart shows these figures from `FIVE_CARD_COUNTS`, which the
evaluator test proves by counting every hand, and each example hand on the chart is
checked against the evaluator ([`hand-rankings.ts`](../src/curriculum/data/hand-rankings.ts)).

## Outs

An **out** is an unseen card that takes your hand to the target (a flush, a straight…)
_and_ beats what the board makes on its own. A card that only pairs the board, or puts a
straight on the board for everyone, is not an out ([`outs.ts`](../src/engine/outs.ts),
`drawOuts`).

From your seat you see your two cards and the board, so the **unseen** cards are 47 on
the flop and 46 on the turn.

- Flush draw: 13 cards in the suit, 4 visible, **9 outs**. With one suited card in hand
  and three on the board it's still 9.
- Open-ended straight draw: 2 ranks × 4 suits = **8 outs**. Gutshot: **4 outs**.
- Both: 9 + 8 − 2 = **15 outs** (the two cards that are both are counted once).
- Two overcards: 3 + 3 = **6 outs**. With a flush draw, 9 + 6 = **15**; with an
  open-ender, 8 + 6 = **14**; with a gutshot, 4 + 6 = **10**.

**Made hands** have outs too (`madeHandOuts` in
[`generators/outs.ts`](../src/curriculum/generators/outs.ts)): a pocket pair to a set,
**2**; one pair to two pair or three of a kind, **5** (three of your other card, two of
your pair); two pair to a full house, **4**; a set to a full house or four of a kind,
**7** on the flop and **10** on the turn. For one pair, a card that only pairs the board
doesn't count: it gives every player the same pair, which is the textbook convention.

**Dirty outs** are outs that still lose. Against a set, a flush card that pairs the board
gives the set a full house; against two pair, a flush card that pairs one of villain's
pairs does the same. Against top pair with a flush draw, a straight card of villain's
suit gives villain a flush: J♦T♠ against A♥K♥ on K♣9♥8♥ has 8 straight cards and 6 that
win. `trueOuts` counts against a known hand which next cards
leave you ahead or tied. A shown hand's cards can't come either, so `drawOuts` takes them
as dead cards: they are neither outs nor unseen.

Being ahead on the turn is not winning. On the flop, `aheadByRiver` counts all 990
turn-and-river runouts against the known hand, because villain can redraw and you can
get there with two running cards. A♥K♥ against a set of sevens on 7♥2♥9♣ has 8 clean
outs; "8 outs with two cards to come" would say 32.7%, and the exact chance is **24.6%**
(244 of 990), because after you hit, 10 of the 44 river cards still give the set a full
house or quads.

## Odds of hitting

[`odds.ts`](../src/engine/odds.ts), `hitProbability`. With _o_ outs and _u_ unseen cards:

```
one card to come:   o / u
two cards to come:  1 − C(u − o, 2) / C(u, 2)
```

The second line is "1 minus the chance that both cards miss". C(n, k) is "n choose k".

_Example:_ a flush draw on the flop, 9 outs, 47 unseen.
Turn only: 9 / 47 = **19.1%**. By the river: 1 − C(38, 2) / C(47, 2) = 1 − 703 / 1081 =
**35.0%**.

**The rule of 2 and 4** (`ruleOf2And4`) estimates this in your head: outs × 2 for one
card, outs × 4 for two. Above 8 outs the ×4 version runs high, so the corrected form
subtracts the excess: 4·o − (o − 8).

| Outs | Exact, two cards | Rule of 4 | Corrected |
| ---- | ---------------- | --------- | --------- |
| 4    | 16.5%            | 16%       | 16%       |
| 9    | 35.0%            | 36%       | 35%       |
| 15   | 54.1%            | 60%       | 53%       |

**Odds against** convert to a probability as 1 / (x + 1): 4 : 1 against is 20%.

## Pot odds and the equity a call needs

`requiredEquity` and `potOddsRatio`:

```
equity needed to call = C / (P + B + C)
pot odds              = (P + B) : C
```

_Example:_ P = $100, B = $50. You call $50 to win $150, so you need 50 / 200 = **25%**
equity, and the pot is laying you **3 : 1**.

## Expected value

[`ev.ts`](../src/engine/ev.ts). EV is what a decision wins on average.

| Decision                        | Formula                               |
| ------------------------------- | ------------------------------------- |
| Call                            | eq · (P + B + C) − C                  |
| Pure bluff, folds f of the time | f · P − (1 − f) · B                   |
| Semi-bluff, eq when called      | f · P + (1 − f) · (eq · (P + 2B) − B) |

_Example:_ P = $100, B = $50, you have 30% equity. EV of calling = 0.3 · 200 − 50 = **+$10**.

**Break-even points** come from setting the EV to zero:

- A pure bluff works if villain folds more than **B / (P + B)** of the time (often called
  _alpha_).
- The semi-bluff break-even fold rate is **f = −X / (P − X)**, where X = eq · (P + 2B) − B
  is what the bet is worth when called. It is 0 when the bet makes money even if always
  called.
- **Implied odds:** when your equity is too low, you need to win an extra **W** on later
  streets when you hit. From eq · (P + B + C + W) − C = 0:
  `W = C · (1 − eq) / eq − (P + B)`.

_Example:_ a flush draw on the turn (9 of 46 = 19.6%), facing $50 into $100. The call
needs 25%, so you are short. W = 50 · (37 / 9) − 150 ≈ **$56** more, on average, when the
flush comes in.

## Bet sizing

The same quantities seen from the bettor's side:

| Quantity                         | Formula      | Pot-sized bet | Half pot |
| -------------------------------- | ------------ | ------------- | -------- |
| Alpha (bluff must work)          | B / (P + B)  | 50%           | 33.3%    |
| Minimum defense frequency        | P / (P + B)  | 50%           | 66.7%    |
| Bluffs in a balanced river range | B / (P + 2B) | 33.3%         | 25%      |
| Value : bluff                    | (P + B) : B  | 2 : 1         | 3 : 1    |

The bluff share makes a bluff-catcher indifferent: calling B to win P + 2B needs exactly
B / (P + 2B) equity, so a range with that share of bluffs gives the caller nothing either
way. Defend less than the minimum defense frequency and any two cards can bluff you
profitably.

## Combinatorics

[`combos.ts`](../src/engine/combos.ts), [`preflop.ts`](../src/engine/preflop.ts). There are
C(52, 2) = **1,326** two-card hands in **169** classes:

| Class                 | Combos | Why          |
| --------------------- | ------ | ------------ |
| Pair (AA)             | 6      | C(4, 2)      |
| Suited (AKs)          | 4      | one per suit |
| Offsuit (AKo)         | 12     | 4 × 4 − 4    |
| Unpaired, either (AK) | 16     | 4 × 4        |

**Card removal:** cards you can see can't be in villain's hand. With one ace on the board,
AA has C(3, 2) = 3 combos left and AK has 3 × 4 = 12. These are **blockers**.

Preflop and flop chances, each counted with combinations:

| Event                             | Count                    | Chance         |
| --------------------------------- | ------------------------ | -------------- |
| Dealt any pocket pair             | 78 / 1,326               | 5.9% (1 in 17) |
| Dealt AA                          | 6 / 1,326                | 1 in 221       |
| Dealt suited cards                | 312 / 1,326              | 23.5%          |
| Pocket pair flops a set or better | 1 − C(48, 3) / C(50, 3)  | 11.8%          |
| Suited cards flop a flush         | C(11, 3) / C(50, 3)      | 0.84%          |
| Suited cards flop a flush draw    | C(11, 2) · 39 / C(50, 3) | 10.9%          |
| Unpaired hand pairs on the flop   | 1 − C(44, 3) / C(50, 3)  | 32.4%          |

## Equity

[`equity.ts`](../src/engine/equity.ts). Equity is your share of the pot over every way the
board can finish, with ties split evenly.

- **Exact:** every remaining board is dealt out. Heads-up preflop that is C(48, 5) =
  **1,712,304** boards; on the flop, C(45, 2) = 990. Known hands are always enumerated
  (up to 2,000,000 boards, which covers even nine players preflop).
- **Monte Carlo**, when a player holds a _range_: 200,000 random deals, skipping deals
  where hands collide with each other or the board. The standard error of an equity _p_
  is √(p(1 − p) / n), at most 0.11% here, and the calculator shows a 95% interval
  (±1.96 standard errors).

The calculator runs in a Web Worker ([`equity.worker.ts`](../src/workers/equity.worker.ts))
so the page stays responsive.

## Preflop equity table

[`scripts/build-preflop-matrix.ts`](../scripts/build-preflop-matrix.ts) estimates the
all-in equity of every class against every other: 169 × 169 = **28,561** matchups. Each
class pair averages over the combo pairs that can be dealt together (AKs against AA can't
use the ace of the same suit twice), with 30,000 seeded samples per pair. That gives a
standard error of at most 0.29% per cell. The result is committed as
[`preflop-equity.json`](../src/engine/data/preflop-equity.json), in basis points.

## Heads-up push/fold

[`pushfold.ts`](../src/engine/pushfold.ts). With short stacks, poker heads-up reduces to
one decision each. The small blind (0.5bb posted) folds or moves all-in for S big
blinds; the big blind (1bb posted) calls or folds. No antes, no limping. Payoffs to the
small blind, in big blinds:

| What happens        | Small blind wins     |
| ------------------- | -------------------- |
| SB folds            | −0.5                 |
| SB shoves, BB folds | +1                   |
| SB shoves, BB calls | S · (2 · equity − 1) |

Hands are the 169 classes, weighted by how many combo pairs can be dealt together, so
holding an ace makes the big blind's aces rarer.

**Solving it.** The game is zero-sum, so a Nash equilibrium exists: a pair of strategies
where neither player gains by changing theirs, even knowing the other's exactly. Outsmart
finds it with **CFR+** (counterfactual regret minimisation with regret matching+,
alternating updates and linearly weighted averages). Each iteration, every class raises
its probability of the action that would have done better, and the average strategy over
the iterations converges to equilibrium.

**Checking it.** For any pair of strategies the solver computes both players' _best
responses_ exactly. The gap between "small blind best-responds" and "big blind
best-responds" is the **exploitability**: how much the two players together could gain
by deviating. It is zero exactly at equilibrium. Every shipped chart, 1bb to 25bb, is
within **0.0005bb** a hand.

That gap is measured against the sampled equity table above.
[`scripts/verify-pushfold.ts`](../scripts/verify-pushfold.ts) repeats it against an
_exact_ table, built by dealing every five-card board once (134,459 boards after
relabelling suits) and comparing every pair of hands on it. The sampled table turns out
to be the exact one plus noise (no bias, 0.26% typical error, 1.09% in the worst cell),
and the worst shipped chart is **0.0004bb** from equilibrium against exact equities. Of
the 8,450 hand-and-stack cells, 14 land on the other side of 50%; all are close to
indifferent, and none is a cell the lessons ask about.

| Stack | SB shoves | BB calls | SB average (bb a hand) |
| ----- | --------- | -------- | ---------------------- |
| 5bb   | 71.9%     | 61.4%    | +0.056                 |
| 10bb  | 58.6%     | 37.3%    | −0.045                 |
| 15bb  | 45.8%     | 28.7%    | −0.127                 |
| 20bb  | 40.0%     | 21.7%    | −0.183                 |
| 25bb  | 36.4%     | 17.3%    | −0.230                 |

The SB average includes the 0.5bb blind it posted, so a value above −0.5 means shoving
beats folding every hand. The charts aren't strictly monotone in the stack: a few hands
are shoved at short stacks, folded a little deeper, then shoved again (63s is a shove at
1–2bb and 6–7bb but not in between). The app always lists the exact stacks instead of a
single cut-off.

Push/fold is close to optimal play only below about 10bb. Deeper than that, strong
players also limp and raise small, so the 15–25bb charts are the solution of the
shove-or-fold game, not of heads-up poker.

Rebuild with `npm run build:matrix` (about 2.5 minutes) and `npm run build:pushfold`
(under a second). Check the result against exact equities with `npm run verify:pushfold`
(6 to 9 minutes).

## Opening ranges

The 6-max raise-first-in ranges ([`rfi-ranges.ts`](../src/curriculum/data/rfi-ranges.ts))
are a **simplified baseline written for Outsmart, not solver output**. They get the shape
right: later seats open wider (15.5% under the gun up to 45.1% on the button), and each
seat's range contains every earlier seat's, which a test enforces. Real strategies mix
some hands and adjust to the players behind.

## Random numbers

Exercises are dealt from a seeded **mulberry32** generator
([`rng.ts`](../src/engine/rng.ts)). The same seed always gives the same exercise, which
keeps tests deterministic and lets the review queue rebuild a missed question weeks later
from its id.

## How it's verified

| What                      | How                                                                                                                                                                                                                                                       | Where                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Hand evaluator, 5 cards   | All 2,598,960 hands: every category count matches the textbook, and there are exactly 7,462 distinct ranks                                                                                                                                                | `evaluator.test.ts`                                             |
| Hand evaluator, 7 cards   | All 133,784,560 seven-card hands against the textbook category counts (too slow for CI)                                                                                                                                                                   | `npm run verify:7card`                                          |
| Evaluator, second opinion | 100,000 random 7-card hands against a deliberately simple reference evaluator that shares no code                                                                                                                                                         | `evaluator.test.ts`, `testing/reference-evaluator.ts`           |
| Exact equity              | AA vs KK over all 1,712,304 boards; seat symmetry; split pots; three-way ties                                                                                                                                                                             | `equity.test.ts`                                                |
| Monte Carlo equity        | Agrees with exact enumeration within its standard error; reproducible per seed                                                                                                                                                                            | `equity.test.ts`                                                |
| Outs                      | Classic draws, combo draws counted once, board-only improvements excluded, dirty outs against a set; cards in a shown hand left out; the river figure against a known hand counted over all 990 runouts. Made-hand outs recounted card by card            | `outs.test.ts`, `curriculum.test.ts`                            |
| Preflop and flop odds     | Every formula against brute-force counting                                                                                                                                                                                                                | `preflop.test.ts`                                               |
| Preflop equity table      | Antisymmetric (e[i][j] + e[j][i] = 100%), and AA vs KK and AKs vs QQ against exact enumeration                                                                                                                                                            | `pushfold.test.ts`                                              |
| Push/fold solver          | Converges below 0.005bb at 10bb from scratch and matches the shipped chart; shares stay in published bands; AA always played, 72o never shoved past 5bb                                                                                                   | `pushfold.test.ts`                                              |
| Push/fold charts, exact   | An exact equity table from every five-card board: counts per cell equal combo pairs × 1,712,304, the sampled table is unbiased, and every shipped chart is within 0.0005bb of equilibrium (too slow for CI)                                               | `npm run verify:pushfold`                                       |
| Lessons                   | Every generator at every difficulty tier, 120 seeds each: valid, self-consistent, deterministic. Each skill's answers are recomputed independently of the generator                                                                                       | `curriculum.test.ts`, `units-6-8.test.ts`, `units-9-10.test.ts` |
| Decisions are clear       | Call/fold spots are never within 3 points of break-even; push/fold spots are played at least 90% or at most 10% by the chart                                                                                                                              | `curriculum.test.ts`, `units-9-10.test.ts`                      |
| Lessons vary              | No answer comes up more than three times in a lesson (five for two- and three-way choices); call and fold are each right 40–60% of the time; some semi-bluffs lose; every skill rebuilds the same question from its seed under a different sort algorithm | `curriculum.test.ts`, `npm run audit:lessons`                   |
| The app                   | Playwright smoke test of the production build on desktop and phone sizes: the landing demo, lesson 1, the explanation panel in view, level progress after a lesson, onboarding, two calculators, deep links, and offline use                              | `e2e/smoke.spec.ts`                                             |
