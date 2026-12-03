# Outsmart design system: "Felt & Ink"

The interface has two jobs: make poker math feel calm and learnable, and make the table feel real.
It borrows **interaction patterns** from well-tested products and keeps its **visual identity**
original (no mascots, no borrowed branding).

Run `npm run dev` and open `/styleguide` to see every component in every state, in both themes.

## Principles

1. **The table is the hero.** Each exercise centres on a felt table with real cards. Everything
   else (prompt, answers, feedback) is quiet around it.
2. **One color, one job.** Brand green means progress and primary actions, amber means "not
   quite", gold is only for rewards, and red only for negative EV and destructive actions.
3. **Numbers are data.** Every figure (odds, pot sizes, XP) uses Geist Mono with tabular digits
   so counters and columns never jitter.
4. **Feedback teaches.** A wrong answer is amber, not red, and is followed by "Try again" or a
   worked solution with the real numbers, not just a red X.
5. **Measured, not eyeballed.** Text contrast and chart colors were computed (see below).

## Tokens

Defined in `src/design/tokens.css` and exposed as Tailwind utilities (`bg-surface`,
`text-ink-2`, `border-line`, ...) through `@theme inline` in `src/index.css`.

| Role                           | Dark                              | Light                          | Contrast (on surface) |
| ------------------------------ | --------------------------------- | ------------------------------ | --------------------- |
| `bg` / `surface` / `raised`    | `#0b0d10` / `#12151a` / `#1a1e25` | `#f6f7f9` / `#fff` / `#f1f3f6` |                       |
| `ink`                          | `#e8eaed`                         | `#14171c`                      | 16.1 / 16.8           |
| `ink-2` (secondary)            | `#a1a9b5`                         | `#566070`                      | 7.7 / 6.4             |
| `ink-3` (muted)                | `#7a8390`                         | `#6b7383`                      | 4.8 / 4.6             |
| `brand` + `brand-ink` (button) | `#34c285` + `#04120b`             | `#137a4e` + `#fff`             | 8.4 / 5.4             |
| `amber-text`                   | `#f2b441`                         | `#946000`                      | 9.9 / 5.3             |
| `gold-text`                    | `#edbb4f`                         | `#9a6a00`                      | 10.3 / 4.7            |
| `red-text`                     | `#f26b76`                         | `#c42f3c`                      | 6.2 / 5.5             |

The felt and the cards are physical objects, so they look the same in both themes. Card inks on
ivory (`#f7f4ec`): spade 16.3, heart 4.8, diamond 5.3, club 5.0.

**Charts.** Player series use six categorical slots (blue, orange, aqua, yellow, magenta,
green) that pass a color-vision-deficiency validator on the adjacent-pair test in both themes
(worst CVD ΔE 10.1 dark; normal-vision ΔE ≥ 20). The green magnitude ramp (`seq-1…5`) used by
the range and push/fold grids passes the ordinal checks (monotone lightness, ΔL ≥ 0.06,
light end ≥ 2:1) in both themes. Light-mode slots under 3:1 always carry a direct label.

**XP bars** use their own `xp-bar` token (XP is a reward, so it's gold): `#d28e05` dark and
`#b07a0c` light. Both were run through the dataviz validator: inside the lightness band and at
least 3:1 against the surface (the brighter UI gold is only 2.4:1 on white, too faint for a bar).
The XP chart follows the dataviz mark specs: columns at most 24px wide with a 4px rounded top and
a square foot, solid hairline gridlines, the daily goal as the one dashed line (it's a
threshold), direct labels only for today and the best day, a tooltip on hover and keyboard focus,
and a table view with the same numbers.

## Type

| Use              | Face             | Notes                                              |
| ---------------- | ---------------- | -------------------------------------------------- |
| UI and body      | Geist (variable) | 13–17px, `-0.005em` on buttons                     |
| Numbers          | Geist Mono       | `tabular-nums slashed-zero` via the `.num` utility |
| Big moments only | Instrument Serif | Hero, "Lesson complete.", streak, wordmark         |

Fonts are self-hosted through @fontsource (no third-party font requests; works offline).

## Shape, depth and motion

- 4px spacing grid; radii 6 / 10 / 16 / 24.
- Dark mode separates layers with borders and surface steps, not drop shadows.
- Tactile controls (primary buttons, chip nodes, keypad) have a 2–4px "side" that the face
  sinks into when pressed.
- Motion is functional: cards deal in with a 60ms stagger, the feedback bar slides in, progress
  springs. Everything respects `prefers-reduced-motion`.

## Components

| Component                                    | File                                                         | Notes                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PlayingCard, CardBack, CardSlot              | `components/PlayingCard.tsx`                                 | 4 sizes; states default / highlight / selected / dim / win; SVG suits (Unicode suits render as emoji on some platforms)                                                                                                                                                                          |
| FeltTable                                    | `components/FeltTable.tsx`                                   | Villain seat, pot, board slots, hero seat, bet chips, deal animation                                                                                                                                                                                                                             |
| ChipNode, ChipGlyph, ChipStack, MasteryChips | `components/Chips.tsx`                                       | Lesson nodes are pressable chips: locked / available / current / completed / mastered                                                                                                                                                                                                            |
| Button, Kbd, IconButton                      | `components/Button.tsx`                                      | primary / secondary / ghost / amber / danger; keyboard hints on pointer devices                                                                                                                                                                                                                  |
| Choice                                       | `components/Choice.tsx`                                      | idle / selected (neutral) / correct (green) / incorrect (amber) / muted                                                                                                                                                                                                                          |
| CardPicker                                   | `components/CardPicker.tsx`                                  | 4×13 deck grid; dead cards disabled; post-check marking                                                                                                                                                                                                                                          |
| NumberPad                                    | `components/NumberPad.tsx`                                   | Includes `%` and `:` so "25%" and "3:1" are one tap each                                                                                                                                                                                                                                         |
| FeedbackBar                                  | `components/FeedbackBar.tsx`                                 | Check → Correct (+XP, Why?) / Not quite (Try again, See solution) / Solution                                                                                                                                                                                                                     |
| SegmentedProgress, ProgressRing              | `components/Progress.tsx`                                    |                                                                                                                                                                                                                                                                                                  |
| StatRow, StatTile                            | `components/Stat.tsx`                                        |                                                                                                                                                                                                                                                                                                  |
| ComboMatrix                                  | `components/ComboMatrix.tsx`                                 | 4×4 suit grid for one hand; combos blocked by visible cards are crossed out; aria summary ("AK: 16 combos, 4 blocked")                                                                                                                                                                           |
| XpChart, XpTable                             | `components/XpChart.tsx`                                     | 14-day XP columns with goal threshold, tooltips, focusable bars, and the table twin                                                                                                                                                                                                              |
| ActivityCalendar                             | `components/ActivityCalendar.tsx`                            | Rolling six weeks; consecutive practice days join into one gold band, even across months; today ringed                                                                                                                                                                                           |
| ThemePicker, Switch, Segmented               | `components/ThemePreview.tsx`, `Switch.tsx`, `Segmented.tsx` | Theme radio group with miniature app previews; on/off switch; option row                                                                                                                                                                                                                         |
| Toaster                                      | `components/Toaster.tsx`                                     | Radix Toast: icon, title, detail, optional action; bottom-right on desktop, above the tab bar on phones                                                                                                                                                                                          |
| RangeGrid                                    | `components/RangeGrid.tsx`                                   | 13×13 chart; paint or read-only frequencies; one tab stop with arrow keys (roving tabindex); optional outlined hand                                                                                                                                                                              |
| GridCard                                     | `components/GridCard.tsx`                                    | A range grid for lessons (question, concept card, worked solution) with caption and Rarely → Always legend                                                                                                                                                                                       |
| HandRankingsList, HandRankingsSheet          | `components/HandRankings.tsx`                                | The nine hands, strongest first: compact rows for the sheet, detailed rows for the Tools page. Kickers fade by the `--c-kicker-opacity` token (the table's `dim` state vanishes on a white sheet). Bottom sheet on phones, centred dialog from `sm`; focus returns to whichever button opened it |
| SeatStrip                                    | `components/SeatStrip.tsx`                                   | The six 6-max seats in betting order: folded, you, still to act                                                                                                                                                                                                                                  |
| StackSlider                                  | `components/StackSlider.tsx`                                 | Radix slider with the value in a bubble above the thumb and evenly spaced quick picks                                                                                                                                                                                                            |
| DemoHand (landing)                           | `features/landing/DemoHand.tsx`                              | A real "tap every out" exercise from the outs generator, with check, worked answer and "Deal another". The landing hero uses it instead of a screenshot.                                                                                                                                         |

## Do / don't

Don't use any of these:

- purple-to-blue gradients, glassmorphism, sparkles, or gradient text
- emoji as icons (use Lucide or custom SVG)
- stock copy ("Unlock your potential"), fake stats or fake testimonials
- default component-library looks (Radix primitives are restyled with our tokens)
- red for a wrong answer (red is reserved for money lost and destructive actions)

Do these:

- real poker content in every screen and screenshot
- design every state: empty, loading, error, locked, disabled, hover, focus, active
- visible focus rings, keyboard shortcuts, and labels for screen readers ("Ace of hearts")

## Decisions

Choices made with the owner from real options. Rejected options stay rejected unless
reopened.

### Hand-rankings chart (2026-12-02)

- Picked: a ladder with rules. Nine rows, strongest first: rank number, name, a few words
  of rule, and five small cards with the kickers faded. All nine fit one screen on a
  390pt-wide iPhone; smaller phones scroll inside the sheet.
- Why: picked from three previews; no reason was given.
- Rejected: a ladder with names only (no rule text), and big cards with full sentences
  that scroll at about three hands a screen. The full sentences live on the Tools page
  instead.
- Also decided: opening the chart is free. It never changes XP, accuracy or the review
  queue. Rejected: counting a peek as a hint (half XP), and hiding the chart once the
  skill reaches level 3.
- Rule this creates: a reference opened over a lesson is a sheet on phones and a centred
  dialog from `sm`, it records nothing, and Esc closes it without asking to leave.
- References:
  [Noom](https://mobbin.com/screens/27e947eb-a597-4a6c-a420-b8cb52437848),
  [Preply](https://mobbin.com/screens/cb7dbe74-be12-4d54-a8ab-09a7e4538ad8),
  Duolingo guidebook on [iOS](https://mobbin.com/screens/6b4f1767-dff4-44bd-9618-966b33563dc8)
  and [web](https://mobbin.com/screens/994927dd-0d79-4078-ba7a-db4aeb7d7fae),
  [Fly Delta](https://mobbin.com/screens/06500164-1bf6-40cc-95d3-6ec12476899f),
  [Asana](https://mobbin.com/screens/76f8900b-c09a-41b3-92a0-b6446a14c2b6).

### Level progress (2026-12-03)

- Picked: keep the pace (a level takes 1, 2, 2, 3 then 3 passed lessons) and show where a
  skill stands between levels. The results screen has a "Toward level 2 · 1 of 2
  lessons" card with a segmented bar and the line "Pass one more lesson to reach level
  2"; a level-up card names what the next level needs; the course-map popover shows
  "1 of 2 lessons to level 2" and its button says "Next lesson".
- Why: the owner finished a lesson, saw "Level 1 of 5" stay put, and nothing said why.
- Rejected: one passed lesson per level (five lessons to master a skill). The owner chose
  to keep the repetition at each difficulty.
- References:
  [Duolingo path, "Lesson 4 of 6"](https://mobbin.com/screens/3ecf07e8-cea8-4414-b5d9-05cd21033429),
  [Circle, "Completed 0 of 4 lessons"](https://mobbin.com/screens/afde5712-b2c0-4fc1-be7b-4ac42446d642),
  [Mimo lesson complete](https://mobbin.com/screens/b5772854-5c51-4fca-b828-0df669bfa4d4).

### Worked explanation (2026-12-03)

- Rule: once a question is answered, the inputs that can no longer be used (the number
  pad) leave the screen, and the "How it works" panel scrolls itself into view, clear of
  the sticky header and the feedback bar. It used to open below the pad, off the bottom
  of a phone, so "Why?" looked like it did nothing.
- References:
  [Nibble](https://mobbin.com/screens/ca0ac0ab-8387-4956-9e29-549ab1ebe54d),
  [Microsoft Copilot](https://mobbin.com/screens/ad4cfea5-9bb7-434f-b520-c27647970001),
  [Crypto.com](https://mobbin.com/screens/24a5e389-93b5-43a7-8f39-b149f3448746).

## Research references (Mobbin)

The patterns were researched on Mobbin and saved in the collection
"Outsmart: UI references". The key references:

| Screen                       | Pattern borrowed                                                                                                                                                                                                                                                | Reference                                                                                                                             |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Lesson player                | Focus mode, segmented progress, sticky Check bar                                                                                                                                                                                                                | Brilliant (web exercise)                                                                                                              |
| Feedback                     | Correct bar with "Why?"; incorrect with "Try again" / "See answer"                                                                                                                                                                                              | Brilliant                                                                                                                             |
| Number input                 | Keypad with a ratio key                                                                                                                                                                                                                                         | Duolingo math, Opal                                                                                                                   |
| Results                      | Stat rows (XP, accuracy, time) and "Correct my mistakes"                                                                                                                                                                                                        | Uxcel Go, Babbel                                                                                                                      |
| Streak                       | Big serif number with a month calendar                                                                                                                                                                                                                          | Babbel, Speak                                                                                                                         |
| Tools                        | Input panel with quick-pick chips, large figures                                                                                                                                                                                                                | Kraken, Uniswap, Coinbase Advanced                                                                                                    |
| Range grid                   | Matrix with one-hue cells and a legend                                                                                                                                                                                                                          | Profound matrix view                                                                                                                  |
| Path map                     | Level header and a bottom sheet for the selected lesson                                                                                                                                                                                                         | Brilliant course path                                                                                                                 |
| Practice hub                 | Review hero card (due / caught up / empty), drill tiles, weakest skills                                                                                                                                                                                         | Babbel Review (iOS + web), Speak Smart Review, Vocabulary challenges, Duolingo web practice, Etsy empty state                         |
| Sprint                       | Start screen with the record, timer track, 2×2 answers, "Time's up", score vs best                                                                                                                                                                              | Duolingo challenge flow, Nibble, Uxcel web quiz, Tripadvisor game, Quizlet and Acorns results                                         |
| Profile                      | 2×2 stat tiles, streak band across days, XP chart with a goal line                                                                                                                                                                                              | Uxcel profile, Duolingo web profile, Speak streak calendar, Emergent, Ladder, Yazio, Commons                                          |
| Settings                     | Theme previews, live preview, grouped rows ending in a danger zone, import/export cards                                                                                                                                                                         | Deepstash, Better Stack, Amie, Mimo, Todoist, Plausible, Quizlet reset, Runna                                                         |
| Toasts                       | Bottom-right status toast with title, detail and close                                                                                                                                                                                                          | n8n, Base44, Proton                                                                                                                   |
| Combo grid                   | The diagram is the centrepiece of the exercise                                                                                                                                                                                                                  | Brilliant chart exercise                                                                                                              |
| Push/fold and opening charts | Segmented toggle, one big figure, slider with a value bubble, one-hue ramp with a Fewer → More legend                                                                                                                                                           | Lightyear interest calculator, Crypto.com DCA, Monzo projection, Cursor activity heatmap, Gorgias heatmap, Perplexity heatmap tooltip |
| Landing page                 | Serif hero with mono eyebrow and one green CTA; the product working beside the copy; a hairline facts strip; 01/02/03 step rows                                                                                                                                 | Cartesia, Brilliant (web section and iOS welcome), Spade and Amplemarket stat strips, Beside "How it works"                           |
| Hand-rankings chart          | Rows with the name on the left and a small picture on the right; a reference button in the lesson header that opens a sheet over the exercise; course reference you can reopen any time; a plain legend; the same reference as a centred dialog on wide screens | Noom portion guide, Preply lesson header, Duolingo guidebook (iOS and web), Fly Delta seat key, Asana shortcuts                       |

M5 added 37 screens and 2 flows to the collection (iOS and web for every screen), M6 six
chart references and M7 eleven landing-page sections and screens. The main references carry
a comment on Mobbin naming the pattern borrowed.
