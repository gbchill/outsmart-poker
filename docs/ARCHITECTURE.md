# Architecture

Outsmart is a static single-page app: React 19, TypeScript, Vite and Tailwind v4.
There is no server and no account. Lessons are generated in the browser, progress lives
in `localStorage`, and a service worker makes the whole thing work offline. The one thing
sent anywhere is an anonymous visit count (`src/lib/analytics.ts`, GoatCounter: no
cookies, published site only). It deploys to
GitHub Pages as plain files.

```mermaid
flowchart TB
  subgraph UI["UI (src/features, src/components)"]
    landing["Landing /"]
    learn["Course map /learn"]
    lesson["Lesson player /lesson/:id"]
    practice["Review and sprint /practice"]
    tools["Calculators /tools/*"]
    profile["Profile and settings"]
  end

  subgraph curriculum["Curriculum (src/curriculum)"]
    units["units.ts: 10 units, 31 skills, concept cards"]
    generators["generators/*: (rng, tier) → exercise"]
    dealer["dealer.ts: deals clean spots"]
  end

  subgraph engine["Engine (src/engine), pure TypeScript"]
    evaluator["evaluator: hand ranking"]
    equity["equity: exact and Monte Carlo"]
    odds["odds, ev, outs, combos, ranges, preflop"]
    pushfold["push/fold solver and charts"]
  end

  subgraph state["State (src/state)"]
    logic["progress-logic.ts: pure reducers"]
    store["zustand stores, persisted"]
  end

  worker["Web Worker: equity.worker.ts"]
  storage[("localStorage")]
  sw["Service worker: precache, offline"]
  data[("engine/data/*.json")]

  landing & lesson & practice --> generators
  generators --> dealer --> engine
  units --> generators
  tools --> engine
  tools -- "big equity runs" --> worker --> equity
  lesson & practice & profile --> store --> logic
  store <--> storage
  pushfold --> data
  sw -. "serves the app offline" .-> UI
```

## Layers

The dependency arrows only point down. The engine knows nothing about lessons, and
lessons know nothing about React.

| Layer      | Folder                                      | What it is                                                                                                                                                                                                 |
| ---------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine     | `src/engine`                                | Pure functions over cards stored as integers 0–51: hand evaluation, equity, outs, odds, EV, combos, range notation, preflop counting, the push/fold solver. No DOM, no React; the Node scripts use it too. |
| Curriculum | `src/curriculum`                            | The course as data. A **skill** has concept cards and a **generator**, a function `(rng, tier) → exercise` that deals a spot and asks the engine for the answer and the worked solution.                   |
| State      | `src/state`                                 | Progress (XP, streak, skill levels, review queue, sprint record) as pure functions in `progress-logic.ts`, wrapped in zustand stores that persist to `localStorage`.                                       |
| UI         | `src/features`, `src/components`, `src/app` | Pages, the lesson player, calculators, and the design-system components.                                                                                                                                   |

## How a lesson works

1. The course map (`features/learn`) reads each skill's status (locked, available,
   current, completed, mastered) from progress.
2. `buildLesson` (`curriculum/lesson.ts`) makes eight exercises. Each one gets its own
   seed, and the **tier** (difficulty 0–4) follows the skill's level. It skips a
   question whose answer already came up three times in the lesson (five for Call/Fold
   and other two- or three-way choices), so no lesson can be passed by repeating one
   answer. `npm run audit:lessons` prints, for every skill and level, how many different
   answers come up, the most common one, and the Call/Fold split.
3. A generator deals with a seeded `Rng` (mulberry32) through the `Dealer`. It retries
   until the spot is clean, for example a draw with exactly the textbook number of outs or
   a call/fold decision at least 3 points from break-even. It returns the prompt, the
   table to draw, the answer, and solution steps, all computed by the engine.
4. `useSession` (`features/lesson/useLesson.ts`) runs the exercise state machine: idle →
   check → correct, or not quite → try again or see the solution. A missed exercise comes
   back once at the end of the lesson.
5. On finish, `completeLesson` (pure) updates XP, the streak, the skill level and the
   review queue, and the store persists it.

Because an exercise is fully determined by `skillId:seed:tier`, the review queue stores
only that id and rebuilds the question weeks later. A generator must therefore never draw
random numbers inside a sort comparator: how often a comparator runs depends on the
browser's sort, so the same seed could rebuild a different question. A test rebuilds
every skill with a different sort algorithm and compares.

## Progress and storage

- **Schema** (`progress-logic.ts`, version 2): XP, daily log, streak, per-skill progress,
  the review queue, and the sprint record. `migrateProgress` upgrades older data and
  clamps anything out of range. It runs both when the store loads and when you import a
  backup.
- **Levels:** five per skill. Moving up takes 1, 2, 2, 3 then 3 lessons at 50% accuracy or
  better. `levelProgress` reports how many of those a skill has, for the results screen
  and the course map.
- **Review queue:** Leitner boxes. A missed question goes to box 1 (back tomorrow). Each
  right answer moves it up a box: 1, 3, 7, 14, then 30 days, and a right answer in the
  last box retires it. A miss sends it back to box 1.
- **Backup:** Settings exports the progress as JSON and imports it with validation
  (`state/backup.ts`).
- Keys: `outsmart:progress`, `outsmart:settings`, and `outsmart:theme`, which is read
  before first paint to avoid a theme flash.

## Calculators and the worker

The calculators call the engine directly. Equity can mean 1.7 million boards, so it runs
in a Web Worker: exact enumeration for known hands, Monte Carlo for ranges. The page
stays responsive and shows how the number was computed ("Exact · 1,712,304 boards").

## Push/fold data pipeline

```mermaid
flowchart LR
  A["build-preflop-matrix.ts<br/>30,000 samples per class pair"] --> B[("preflop-equity.json<br/>169 × 169")]
  B --> C["build-pushfold.ts<br/>CFR+ per stack, 1–25bb"]
  C --> D[("pushfold.json<br/>push and call frequencies")]
  D --> E["pushfoldCharts.ts"]
  E --> F["Unit 10 lessons"]
  E --> G["Push/fold tool"]
```

Only the small chart file ships to the browser. The matrix is used by the build script and
the tests. See [MATH.md](MATH.md#heads-up-pushfold).

## Build and deploy

- **Vite** splits every page into its own chunk; the first load only ships what it shows.
- **PWA** (`vite-plugin-pwa`, prompt mode): the service worker precaches the app, the
  equity worker and the fonts. A new version waits for "Reload", so a lesson is never
  swapped out mid-question.
- **`scripts/seo-plugin.ts`** fills the `<!-- seo -->` block in `index.html` (title,
  description, canonical, Open Graph, JSON-LD) from `src/seo/site.ts`. It writes an
  `index.html` per public page, so `/tools/equity/` answers 200 with its own title on
  GitHub Pages, plus `404.html` (the single-page-app fallback), `sitemap.xml` and
  `robots.txt`.
- **`scripts/preload-plugin.ts`** preloads the three font files, and on the home page
  only, the landing chunk's modules, so they download alongside the entry script.
- **`npm run og`** renders the share image from the dev-only `/og-card` route with
  Playwright, using the app's own components.
- **GitHub Actions:** `ci.yml` runs lint, format, typecheck, unit tests and the build, then
  the Playwright smoke test. `deploy.yml` builds with `BASE_PATH=/<repo>/` and publishes to
  Pages.

## Testing

| Layer      | Tool       | What                                                                               |
| ---------- | ---------- | ---------------------------------------------------------------------------------- |
| Engine     | Vitest     | Exhaustive and reference checks; see [How it's verified](MATH.md#how-its-verified) |
| Curriculum | Vitest     | Every generator × tier × 120 seeds, plus answers recomputed independently          |
| State      | Vitest     | Reducers, migrations, review grading, backup round trips                           |
| App        | Playwright | Smoke test of the production build on desktop and phone sizes                      |

## Design system

"Felt & Ink": graphite surfaces, felt green for progress, gold only for rewards, amber for
"not quite", a serif only for big moments, and monospace tabular numbers. Tokens live in
`src/design/tokens.css`, for dark and light. Components, references and the rules against
generic UI are in [DESIGN.md](DESIGN.md); `/styleguide` (dev only) shows every component
in every state.

## Decisions

- **No backend.** Progress stays in the browser: nothing to run, nothing to leak, and it
  works offline. The cost is no sync between devices, mitigated by export and import.
- **A bitmask evaluator** instead of a multi-megabyte lookup table: 2 KB minified, and
  fast enough to enumerate all 1,712,304 heads-up preflop boards in about 0.4 seconds.
- **CFR+** instead of fictitious play for push/fold: same equilibrium, much faster
  convergence, and the result is checked with exact best responses rather than trusted.
- **Generated, not authored, exercises:** endless fresh practice, and every answer comes
  from the engine, so a lesson can't contain a typo in its math.
