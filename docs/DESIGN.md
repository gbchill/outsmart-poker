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

| Component                                    | File                         | Notes                                                                                                                   |
| -------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| PlayingCard, CardBack, CardSlot              | `components/PlayingCard.tsx` | 4 sizes; states default / highlight / selected / dim / win; SVG suits (Unicode suits render as emoji on some platforms) |
| FeltTable                                    | `components/FeltTable.tsx`   | Villain seat, pot, board slots, hero seat, bet chips, deal animation                                                    |
| ChipNode, ChipGlyph, ChipStack, MasteryChips | `components/Chips.tsx`       | Lesson nodes are pressable chips: locked / available / current / completed / mastered                                   |
| Button, Kbd, IconButton                      | `components/Button.tsx`      | primary / secondary / ghost / amber / danger; keyboard hints on pointer devices                                         |
| Choice                                       | `components/Choice.tsx`      | idle / selected (neutral) / correct (green) / incorrect (amber) / muted                                                 |
| CardPicker                                   | `components/CardPicker.tsx`  | 4×13 deck grid; dead cards disabled; post-check marking                                                                 |
| NumberPad                                    | `components/NumberPad.tsx`   | Includes `%` and `:` so "25%" and "3:1" are one tap each                                                                |
| FeedbackBar                                  | `components/FeedbackBar.tsx` | Check → Correct (+XP, Why?) / Not quite (Try again, See solution) / Solution                                            |
| SegmentedProgress, ProgressRing              | `components/Progress.tsx`    |                                                                                                                         |
| StatRow, StatTile                            | `components/Stat.tsx`        |                                                                                                                         |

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

## Research references (Mobbin)

The patterns were researched on Mobbin and saved in the collection
"Outsmart: UI references". The key references:

| Screen        | Pattern borrowed                                                   | Reference                          |
| ------------- | ------------------------------------------------------------------ | ---------------------------------- |
| Lesson player | Focus mode, segmented progress, sticky Check bar                   | Brilliant (web exercise)           |
| Feedback      | Correct bar with "Why?"; incorrect with "Try again" / "See answer" | Brilliant                          |
| Number input  | Keypad with a ratio key                                            | Duolingo math, Opal                |
| Results       | Stat rows (XP, accuracy, time) and "Correct my mistakes"           | Uxcel Go, Babbel                   |
| Streak        | Big serif number with a month calendar                             | Babbel, Speak                      |
| Tools         | Input panel with quick-pick chips, large figures                   | Kraken, Uniswap, Coinbase Advanced |
| Range grid    | Matrix with one-hue cells and a legend                             | Profound matrix view               |
| Path map      | Level header and a bottom sheet for the selected lesson            | Brilliant course path              |
