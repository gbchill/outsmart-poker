# Outsmart

**The math behind every call.** A free, gamified trainer for the math of No-Limit
Hold'em: outs, pot odds, equity, expected value, combinatorics, opening ranges and
push/fold. Short lessons, worked solutions, and every answer computed by a real poker
engine.

[![CI](https://github.com/gbchill/outsmart-poker/actions/workflows/ci.yml/badge.svg)](https://github.com/gbchill/outsmart-poker/actions/workflows/ci.yml)
[![Deploy](https://github.com/gbchill/outsmart-poker/actions/workflows/deploy.yml/badge.svg)](https://github.com/gbchill/outsmart-poker/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f9e6e.svg)](LICENSE)

**[Try it live](https://gbchill.github.io/outsmart-poker/)**. No account, works offline,
installs as an app.

![Tapping the nine outs of a flush draw on the landing page, checking, and reading the worked answer](docs/media/demo.gif)

[Watch the 23-second launch video](docs/media/launch.mp4) (with sound).

## What's inside

- **A course of 10 units and 31 skills**, from hand rankings and counting outs to pot odds,
  EV, combinatorics, bet sizing, 6-max opening ranges and heads-up push/fold. Each lesson
  is eight questions dealt fresh from a seed, with a step-by-step solution for every one.
- **Practice that adapts.** Questions you miss come back on a spaced schedule (1, 3, 7, 14,
  30 days), and a 60-second sprint drills pot odds against the clock.
- **Calculators and a chart:** a hand-rankings chart you can open from any lesson, pot odds
  and EV, exact equity for any hands and board (in a Web Worker), outs, a range and combo
  builder, opening ranges by seat, and push/fold charts solved to equilibrium for every
  stack from 1 to 25 big blinds.
- **Progress:** XP, levels, streaks, an activity calendar and per-skill accuracy, kept in
  your browser, with export and import.

<table>
  <tr>
    <td width="33%"><img src="docs/media/learn.png" alt="The course map on a phone, centred on the next skill to learn" /></td>
    <td width="33%"><img src="docs/media/lesson.png" alt="A call-or-fold question: a flush draw on the flop facing a $90 bet into $120" /></td>
    <td width="33%"><img src="docs/media/landing.png" alt="The landing page on desktop with a playable hand beside the headline" /></td>
  </tr>
</table>

![The push/fold chart tool at 10 big blinds: the small blind shoves 58.6% of hands](docs/media/push-fold.png)

## How it's verified

A trainer that teaches math has to get the math right, so every layer is checked
against something independent:

| What                   | How                                                                                                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hand evaluator         | All 2,598,960 five-card hands match the textbook category counts, with exactly 7,462 distinct ranks. All 133,784,560 seven-card hands are checked by script, and 100,000 random hands against a separate reference evaluator.  |
| Equity                 | Exact enumeration of every board (1,712,304 heads-up preflop). Monte Carlo agrees with it within its standard error.                                                                                                           |
| Odds and combinatorics | Every preflop and flop formula against brute-force counting.                                                                                                                                                                   |
| Push/fold charts       | Solved with CFR+ and checked with exact best responses: every chart from 1bb to 25bb is within 0.0005bb a hand of Nash equilibrium. A script repeats the check against an exact equity table built from every five-card board. |
| Lessons                | Every generator at every difficulty, 120 seeds each, and every answer recomputed independently of the code that made the question. Call/fold spots are never within 3 points of break-even.                                    |
| The app                | Playwright smoke test of the production build at desktop and phone sizes, including offline use. Lighthouse on a simulated phone: 100 for accessibility, best practices and SEO, 94–100 for performance.                       |

The formulas, worked examples and the full test map are in **[docs/MATH.md](docs/MATH.md)**.

## How it works

```mermaid
flowchart LR
  UI["React UI<br/>lessons, practice, tools"] --> C["Curriculum<br/>seeded generators"]
  C --> E["Engine<br/>pure TypeScript"]
  UI --> E
  UI -- "equity" --> W["Web Worker"] --> E
  UI <--> S[("Progress in<br/>localStorage")]
  SW["Service worker"] -.-> UI
```

There is no backend and no account: progress stays in your browser, and the only thing
sent anywhere is an anonymous visit count ([GoatCounter](https://www.goatcounter.com), no
cookies). Lessons are generated in the browser from a seed, so any question
can be rebuilt from its id weeks later for review. The engine (`src/engine`) knows nothing
about React and is shared with the Node scripts that build the push/fold charts. Details
in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**; the design system and its rules are in
[docs/DESIGN.md](docs/DESIGN.md).

## Run it locally

Needs Node 24 or newer.

```bash
npm install
npm run dev
```

| Script                                                  | What it does                                                                           |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `npm run dev`                                           | Dev server at http://localhost:5173                                                    |
| `npm run build` / `npm run preview`                     | Production build into `dist/`, and serve it                                            |
| `npm test`                                              | Unit tests (Vitest)                                                                    |
| `npm run test:e2e`                                      | Smoke test of the production build (Playwright, uses your installed Chrome)            |
| `npm run lint` / `npm run typecheck` / `npm run format` | oxlint, TypeScript, Prettier                                                           |
| `npm run verify:7card`                                  | Check the evaluator on all 133,784,560 seven-card hands (a few minutes)                |
| `npm run verify:pushfold`                               | Check the push/fold charts against an exact equity table (6 to 9 minutes)              |
| `npm run audit:lessons`                                 | For every skill and level: how many different answers come up, and the Call/Fold split |
| `npm run build:matrix` / `npm run build:pushfold`       | Rebuild the preflop equity table (about 2.5 minutes) and re-solve the push/fold charts |
| `npm run og` / `npm run media`                          | Re-render the share image and the README screenshots                                   |

## Deploy your own

Fork the repo, set **Settings → Pages → Source** to **GitHub Actions**, and push to `main`.
The deploy workflow builds for `https://<you>.github.io/<repo>/`. Change `SITE_URL` and
`REPO_URL` in [`src/seo/site.ts`](src/seo/site.ts) so canonical links and link previews
point at your copy.

## Built with

React 19, TypeScript, Vite, Tailwind CSS 4, zustand, Radix UI, Motion, vite-plugin-pwa,
Vitest, Playwright, oxlint and Prettier.

## Disclaimer

Outsmart is an educational project about the mathematics of poker. It has no real-money
play and doesn't link to gambling sites. If gambling is causing you problems, talk to a
local support service.

## License

[MIT](LICENSE)
