import { ArrowRight, Check, RotateCcw, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, Navigate } from 'react-router'
import { ThemeToggle } from '../../app/AppShell.tsx'
import { Button } from '../../components/Button.tsx'
import { Logo } from '../../components/Logo.tsx'
import { RampLegend, RangeGrid } from '../../components/RangeGrid.tsx'
import { sprintQuestion } from '../../curriculum/generators/sprint.ts'
import { LESSON_LENGTH } from '../../curriculum/lesson.ts'
import { UNITS } from '../../curriculum/units.ts'
import {
  chartSummary,
  playedStacks,
  pushFrequency,
  stackRangesText,
} from '../../engine/pushfoldCharts.ts'
import { Rng } from '../../engine/rng.ts'
import { cn } from '../../lib/cn.ts'
import { formatInt, formatPercent } from '../../lib/format.ts'
import { REVIEW_INTERVALS } from '../../state/progress-logic.ts'
import { useProgress } from '../../state/progress.ts'
import { DemoHand } from './DemoHand.tsx'
import { ENGINE_FACTS } from './facts.ts'
import { FIRST_LESSON, REPO_URL } from './links.ts'

const WRAP = 'mx-auto w-full max-w-[1200px] px-4 sm:px-8'
// Below-the-fold sections skip style and layout until they scroll near (a big win on phones).
const OFFSCREEN = '[content-visibility:auto] [contain-intrinsic-size:auto_2400px]'
const FIRST_SKILL = UNITS[0]!.skills[0]!
const SKILL_COUNT = UNITS.reduce((n, u) => n + u.skills.length, 0)

/** The public front door at `/`: what Outsmart is, with a hand you can play right here. */
export function LandingPage() {
  const onboarded = useProgress((s) => s.onboarded)
  // Installed as an app, "/" should open the course (older installs start here).
  if (onboarded && isStandalone()) return <Navigate to="/learn" replace />
  const primary = onboarded
    ? { to: '/learn', label: 'Continue learning' }
    : { to: FIRST_LESSON, label: 'Start lesson 1' }

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className={cn(WRAP, 'flex h-16 items-center gap-2')}>
          <Link to="/" aria-label="Outsmart home" className="shrink-0">
            <Logo size="sm" />
          </Link>
          <nav aria-label="Main" className="ml-8 hidden items-center gap-1 md:flex">
            <HeaderLink href="#how-it-works">How it works</HeaderLink>
            <HeaderLink to="/tools">Tools</HeaderLink>
            <HeaderLink href={REPO_URL}>Source</HeaderLink>
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle />
            <Button size="sm" asChild>
              <Link to={onboarded ? '/learn' : '/welcome'}>
                {onboarded ? 'Open the app' : 'Get started'}
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        {/* Hero */}
        <section
          aria-labelledby="hero-title"
          className={cn(
            WRAP,
            'grid items-center gap-10 pb-16 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-16 lg:pb-24 lg:pt-20',
          )}
        >
          <div>
            <p className="num text-[12px] font-medium uppercase tracking-[0.14em] text-ink-3">
              Poker math trainer · free and open source
            </p>
            <h1
              id="hero-title"
              className="mt-4 font-display text-[54px] leading-[0.95] tracking-[-0.015em] text-ink sm:text-[76px] lg:text-[88px]"
            >
              The math behind every call.
            </h1>
            <p className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-ink-2 sm:text-[19px]">
              Outs, pot odds, equity, EV and push/fold, in lessons of {LESSON_LENGTH} questions. A
              real poker engine works out every answer, so you learn the method instead of
              memorizing a chart.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to={primary.to}>
                  {primary.label} <ArrowRight size={18} />
                </Link>
              </Button>
              <Button size="lg" variant="secondary" asChild>
                <Link to="/tools">Open the calculators</Link>
              </Button>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-2">
              {['No account', 'Works offline', 'Progress stays in your browser'].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check size={14} className="text-brand-text" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <DemoHand />
        </section>

        {/* Engine facts */}
        <section aria-labelledby="facts-title" className="border-y border-line bg-surface">
          <div className={cn(WRAP, 'flex flex-wrap items-baseline justify-between gap-2 pt-6')}>
            <h2
              id="facts-title"
              className="num text-[12px] font-medium uppercase tracking-[0.14em] text-ink-3"
            >
              Under the hood
            </h2>
            <a
              href={`${REPO_URL}#how-its-verified`}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline"
            >
              How each number is verified <ArrowRight size={14} />
            </a>
          </div>
          <dl className={cn(WRAP, 'grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4')}>
            {ENGINE_FACTS.map((fact, i) => (
              <div
                key={fact.label}
                className={cn(
                  'flex flex-col-reverse gap-1.5 border-line py-6 lg:py-8',
                  i > 0 && 'border-t sm:border-t-0',
                  i > 1 && 'sm:border-t lg:border-t-0',
                )}
              >
                <dt className="max-w-[30ch] text-[14px] leading-snug text-ink-2">{fact.label}</dt>
                <dd className="num text-[32px] font-semibold leading-none tracking-[-0.03em] text-ink sm:text-[36px]">
                  {formatInt(fact.value)}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          aria-labelledby="how-title"
          className={cn(WRAP, 'scroll-mt-20 py-16 lg:py-28', OFFSCREEN)}
        >
          <p className="num text-[12px] font-medium uppercase tracking-[0.14em] text-ink-3">
            How it works
          </p>
          <h2
            id="how-title"
            className="mt-3 max-w-[20ch] font-display text-[42px] leading-[1] tracking-[-0.01em] sm:text-[56px]"
          >
            Learn it, practice it, then use it at the table.
          </h2>

          <div className="mt-12 flex flex-col gap-16 lg:mt-20 lg:gap-28">
            <FeatureRow
              step="01"
              eyebrow="Learn"
              title={`${UNITS.length} units, ${SKILL_COUNT} skills, from outs to push/fold`}
              body={`New skills open with a short concept card, then ${LESSON_LENGTH} questions dealt fresh every time. Miss one and you can try again or open the worked solution, and missed questions come back before the lesson ends.`}
              link={{ to: FIRST_LESSON, label: 'Start lesson 1' }}
              visual={<UnitList />}
            />
            <FeatureRow
              step="02"
              eyebrow="Practice"
              title="Mistakes come back until they stick"
              body="Every question you miss joins a review queue. Get it right and it returns later, after 1, 3, 7, 14, then 30 days; miss it and it starts over. A 60-second sprint drills pot odds against the clock."
              link={{ to: '/practice', label: 'Open practice' }}
              visual={<PracticePreview />}
              flip
            />
            <FeatureRow
              step="03"
              eyebrow="Use"
              title="Calculators that show their work"
              body="Pot odds and EV, exact equity for any hands and board, outs, range combos, opening ranges by seat, and heads-up push/fold charts solved to equilibrium for every stack from 1 to 25 big blinds."
              link={{ to: '/tools/push-fold', label: 'Open the push/fold charts' }}
              visual={<PushFoldPreview />}
            />
          </div>
        </section>

        {/* Closing call to action */}
        <section
          aria-labelledby="start-title"
          className="border-t border-line [content-visibility:auto] [contain-intrinsic-size:auto_420px]"
        >
          <div className={cn(WRAP, 'flex flex-col items-center py-16 text-center lg:py-24')}>
            <h2
              id="start-title"
              className="text-balance font-display text-[44px] leading-none tracking-[-0.01em] sm:text-[64px]"
            >
              {onboarded ? 'Pick up where you left off.' : 'Start with the first hand.'}
            </h2>
            <p className="mt-4 max-w-[32rem] text-balance text-[17px] text-ink-2">
              {onboarded
                ? 'Your progress is saved in this browser, streak and all.'
                : `Lesson 1 is ${LESSON_LENGTH} questions on ${FIRST_SKILL.title.toLowerCase()}. Nothing to sign up for.`}
            </p>
            <Button size="lg" asChild className="mt-8">
              <Link to={primary.to}>
                {primary.label} <ArrowRight size={18} />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className={cn(WRAP, 'grid gap-8 py-10 md:grid-cols-[minmax(0,1fr)_auto]')}>
          <div className="max-w-[36rem]">
            <Logo size="sm" />
            <p className="mt-3 text-[13px] leading-relaxed text-ink-3">
              Outsmart teaches the math of No-Limit Hold’em for learning only. There is no
              real-money play, and it doesn’t link to gambling sites. If gambling is causing you
              problems, talk to a local support service.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-ink-2 md:flex-col md:items-end"
          >
            <Link to="/learn" className="hover:text-ink">
              Lessons
            </Link>
            <Link to="/practice" className="hover:text-ink">
              Practice
            </Link>
            <Link to="/tools" className="hover:text-ink">
              Tools
            </Link>
            <a href={REPO_URL} className="hover:text-ink">
              Source on GitHub
            </a>
            <a href={`${REPO_URL}/blob/main/LICENSE`} className="hover:text-ink">
              MIT license
            </a>
          </nav>
        </div>
      </footer>
    </div>
  )
}

function isStandalone(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches
}

function HeaderLink({ to, href, children }: { to?: string; href?: string; children: ReactNode }) {
  const className =
    'rounded-md px-3 py-2 text-[14px] font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink'
  return to ? (
    <Link to={to} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className}>
      {children}
    </a>
  )
}

function FeatureRow({
  step,
  eyebrow,
  title,
  body,
  link,
  visual,
  flip,
}: {
  step: string
  eyebrow: string
  title: string
  body: string
  link: { to: string; label: string }
  visual: ReactNode
  flip?: boolean
}) {
  return (
    <article className="grid items-center gap-8 lg:grid-cols-2 lg:gap-20">
      <div className={cn('max-w-[30rem]', flip && 'lg:order-2')}>
        <p className="num flex items-center gap-3 text-[12px] font-medium uppercase tracking-[0.14em] text-ink-3">
          <span className="text-brand-text">{step}</span>
          <span aria-hidden className="h-px w-8 bg-line-strong" />
          {eyebrow}
        </p>
        <h3 className="mt-4 text-[26px] font-semibold leading-tight tracking-[-0.02em] sm:text-[30px]">
          {title}
        </h3>
        <p className="mt-4 text-[16px] leading-relaxed text-ink-2">{body}</p>
        <Link
          to={link.to}
          className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-text underline-offset-4 hover:underline"
        >
          {link.label} <ArrowRight size={16} />
        </Link>
      </div>
      <div className={cn('min-w-0', flip && 'lg:order-1')}>{visual}</div>
    </article>
  )
}

/** The real course outline, straight from the curriculum. */
function UnitList() {
  return (
    <ol
      aria-label="Course units"
      className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface"
    >
      {UNITS.map((unit, i) => (
        <li key={unit.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
          <span className="num w-6 text-[12px] text-ink-3">{String(i + 1).padStart(2, '0')}</span>
          <span className="min-w-0 truncate text-[15px] font-medium text-ink">{unit.title}</span>
          <span className="num ml-auto shrink-0 text-[12px] text-ink-3">
            {unit.skills.length} {unit.skills.length === 1 ? 'skill' : 'skills'}
          </span>
        </li>
      ))}
    </ol>
  )
}

// A real sprint question: "Villain bets half the pot. Equity needed to call?"
const SPRINT_SAMPLE = sprintQuestion(new Rng(155), 0)

/** The review schedule and a sprint question, drawn with the app's own tokens. */
function PracticePreview() {
  const sample = SPRINT_SAMPLE.kind === 'choice' ? SPRINT_SAMPLE : null
  return (
    <div className="flex flex-col gap-4">
      <figure className="rounded-xl border border-line bg-surface p-4 sm:p-5">
        <figcaption className="text-[13px] font-semibold text-ink">Review schedule</figcaption>
        <ol className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-2">
          {REVIEW_INTERVALS.map((days, i) => (
            <li
              key={days}
              className="flex flex-col items-center rounded-lg border border-line bg-raised px-1 py-3 sm:py-4"
            >
              <span className="num text-[11px] text-ink-2">Box {i + 1}</span>
              <span className="num mt-1 text-[22px] font-semibold leading-none text-ink">
                {days}
              </span>
              <span className="mt-1 text-[12px] text-ink-2">{days === 1 ? 'day' : 'days'}</span>
            </li>
          ))}
        </ol>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-ink-2">
          <span className="flex items-center gap-1.5">
            <ArrowRight size={14} className="text-brand-text" aria-hidden /> Right: next box
          </span>
          <span className="flex items-center gap-1.5">
            <RotateCcw size={14} className="text-amber-text" aria-hidden /> Wrong: back to box 1
          </span>
        </div>
      </figure>

      {sample ? (
        <figure className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <figcaption className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            <Timer size={16} className="text-ink-2" aria-hidden /> 60-second sprint
          </figcaption>
          <p className="mt-3 text-[14px] text-ink-2">{sample.context}</p>
          <p className="mt-0.5 text-[17px] font-medium text-ink">{sample.prompt}</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {sample.options.map((option, i) => (
              <li
                key={option}
                className={cn(
                  'num flex h-11 items-center gap-2.5 rounded-md border px-3 text-[15px] font-semibold',
                  i === sample.answer
                    ? 'border-brand bg-brand-soft text-brand-text'
                    : 'border-line text-ink-2',
                )}
              >
                <span className="text-[11px] font-medium text-ink-2">{i + 1}</span>
                {option}
                {i === sample.answer ? (
                  <Check size={16} className="ml-auto" aria-label="correct answer" />
                ) : null}
              </li>
            ))}
          </ul>
        </figure>
      ) : null}
    </div>
  )
}

const PREVIEW_STACK = 10

/** The live push/fold chart at 10bb, the same component the tool uses. */
function PushFoldPreview() {
  const share = chartSummary(PREVIEW_STACK).pushShare
  return (
    <figure className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] text-ink-2">
          <span className="font-semibold text-ink">Small blind shoves {formatPercent(share)}</span>{' '}
          of hands at {PREVIEW_STACK}bb
        </span>
        <RampLegend low="Never" high="Always" />
      </figcaption>
      <RangeGrid
        value={(cls) => pushFrequency(cls, PREVIEW_STACK)}
        describe={(cls) =>
          `${cls} · ${pushFrequency(cls, PREVIEW_STACK) >= 0.5 ? 'shove' : 'fold'} at ${PREVIEW_STACK}bb · shoved at ${stackRangesText(playedStacks(cls, 'push'))}`
        }
        label={`Small blind shoving range at ${PREVIEW_STACK}bb`}
        hint="Hover a hand, or use the arrow keys, to see when it’s shoved."
      />
    </figure>
  )
}
