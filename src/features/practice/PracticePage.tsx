import { ArrowRight, RotateCcw, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Page } from '../../app/AppShell.tsx'
import { Button } from '../../components/Button.tsx'
import { MasteryChips } from '../../components/Chips.tsx'
import { findSkill } from '../../curriculum/units.ts'
import { cn } from '../../lib/cn.ts'
import { useToday } from '../../lib/useToday.ts'
import {
  REVIEW_INTERVALS,
  accuracy,
  daysBetween,
  dueReviews,
  type ProgressData,
} from '../../state/progress-logic.ts'
import { useProgress } from '../../state/progress.ts'
import { REVIEW_SESSION, usePruneUnplayableReviews } from './review.ts'

const pctText = (v: number) => `${Math.round(v * 100)}%`

export function PracticePage() {
  usePruneUnplayableReviews()
  return (
    <Page
      width="lg"
      title="Practice"
      description="Bring back the questions you missed, and drill the numbers against the clock."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <ReviewCard />
          <WeakestSkills />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <SprintCard />
          <BoxStrip />
        </div>
      </div>
    </Page>
  )
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border border-line bg-surface p-5 sm:p-6', className)}>
      {children}
    </section>
  )
}

function Eyebrow({ children, tone = 'ink' }: { children: ReactNode; tone?: 'ink' | 'amber' }) {
  return (
    <p
      className={cn(
        'text-[12px] font-semibold uppercase tracking-[0.1em]',
        tone === 'amber' ? 'text-amber-text' : 'text-ink-3',
      )}
    >
      {children}
    </p>
  )
}

const whenText = (days: number) =>
  days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`

/* ---------- Mistakes review: due, caught up, or empty ---------- */

function ReviewCard() {
  const today = useToday()
  const review = useProgress((s) => s.review)
  const due = review.filter((r) => daysBetween(r.due, today) >= 0)

  if (review.length === 0) {
    return (
      <Card className="flex flex-col items-start">
        <Eyebrow tone="amber">Mistakes review</Eyebrow>
        <h2 className="mt-3 font-display text-[34px] leading-[1.05]">Nothing to review yet.</h2>
        <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-ink-2">
          Every question you miss in a lesson is saved here and comes back on a schedule: the next
          day, then after 3 days, a week, two weeks and a month. Getting it right moves it further
          out.
        </p>
        <Button asChild variant="secondary" className="mt-5">
          <Link to="/learn">
            Go to lessons
            <ArrowRight size={16} />
          </Link>
        </Button>
      </Card>
    )
  }

  if (due.length === 0) {
    const next = review.reduce((min, r) => (r.due < min ? r.due : min), review[0]!.due)
    const nextCount = review.filter((r) => r.due === next).length
    return (
      <Card>
        <Eyebrow tone="amber">Mistakes review</Eyebrow>
        <h2 className="mt-3 font-display text-[34px] leading-[1.05]">All caught up.</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
          <span className="num font-semibold text-ink">{nextCount}</span>{' '}
          {nextCount === 1 ? 'question comes' : 'questions come'} back{' '}
          {whenText(daysBetween(today, next))}. {review.length} in your queue in total.
        </p>
      </Card>
    )
  }

  const skillIds = [...new Set(due.map((r) => r.skillId))]
  const titles = skillIds.flatMap((id) => findSkill(id)?.skill.title ?? [])
  const session = Math.min(due.length, REVIEW_SESSION)
  return (
    <Card className="border-amber/40">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Eyebrow tone="amber">Mistakes review</Eyebrow>
          <p className="mt-3 flex items-baseline gap-3">
            <span className="font-display text-[64px] leading-none">{due.length}</span>
            <span className="text-[17px] font-medium text-ink">
              {due.length === 1 ? 'question' : 'questions'} ready to review
            </span>
          </p>
        </div>
        <span className="hidden size-11 shrink-0 place-items-center rounded-full bg-amber-soft text-amber-text sm:grid">
          <RotateCcw size={20} />
        </span>
      </div>
      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Skills to review">
        {titles.slice(0, 4).map((t) => (
          <li
            key={t}
            className="rounded-full border border-line bg-raised px-2.5 py-1 text-[12px] font-medium text-ink-2"
          >
            {t}
          </li>
        ))}
        {titles.length > 4 ? (
          <li className="px-1 py-1 text-[12px] text-ink-3">+{titles.length - 4} more</li>
        ) : null}
      </ul>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button asChild size="lg" className="sm:w-56">
          <Link to="/practice/review">
            Review {session === due.length ? 'now' : `${session} now`}
          </Link>
        </Button>
        <span className="num text-[13px] text-ink-2">
          {session} questions · about {Math.max(1, Math.round(session * 0.4))} min
        </span>
      </div>
    </Card>
  )
}

/* ---------- Weakest skills ---------- */

function weakest(data: Pick<ProgressData, 'skills'>, count = 3) {
  return Object.entries(data.skills)
    .flatMap(([id, p]) => {
      const acc = accuracy(p)
      const found = findSkill(id)
      return acc === null || !found ? [] : [{ id, acc, level: p.level, found }]
    })
    .sort((a, b) => a.acc - b.acc || a.level - b.level)
    .slice(0, count)
}

function WeakestSkills() {
  const skills = useProgress((s) => s.skills)
  const rows = weakest({ skills })
  return (
    <Card>
      <Eyebrow>Weakest skills</Eyebrow>
      {rows.length === 0 ? (
        <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
          Finish a few lessons and the skills with the lowest first-try accuracy show up here.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {rows.map(({ id, acc, level, found }) => (
            <li key={id} className="flex items-center gap-4 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-[15px] font-medium">{found.skill.title}</p>
                  <span className="num shrink-0 text-[14px] font-semibold">{pctText(acc)}</span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${Math.max(2, acc * 100)}%` }}
                    />
                  </div>
                  <MasteryChips level={level} size={10} />
                </div>
                <p className="mt-1.5 text-[12px] text-ink-3">{found.unit.title}</p>
              </div>
              <Button asChild size="sm" variant="secondary">
                <Link to={`/lesson/${id}`} aria-label={`Practice ${found.skill.title}`}>
                  Practice
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/* ---------- Sprint ---------- */

function SprintCard() {
  const { best, runs } = useProgress((s) => s.sprint)
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div>
          <Eyebrow>Drill</Eyebrow>
          <h2 className="mt-2 text-[20px] font-semibold tracking-tight">60-second sprint</h2>
          <p className="mt-1 text-[14px] leading-relaxed text-ink-2">
            Pot odds and required equity against the clock.
          </p>
        </div>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised text-ink-2">
          <Timer size={20} />
        </span>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-line bg-raised/50 px-4 py-3">
          <dt className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-3">Best</dt>
          <dd
            className={cn(
              'num mt-1 text-[26px] font-semibold leading-none',
              runs > 0 ? 'text-gold-text' : 'text-ink-3',
            )}
          >
            {runs > 0 ? best : '—'}
          </dd>
        </div>
        <div className="rounded-lg border border-line bg-raised/50 px-4 py-3">
          <dt className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-3">Runs</dt>
          <dd className="num mt-1 text-[26px] font-semibold leading-none">{runs}</dd>
        </div>
      </dl>
      <Button asChild block className="mt-4">
        <Link to="/practice/sprint">{runs > 0 ? 'Beat your best' : 'Start a sprint'}</Link>
      </Button>
    </Card>
  )
}

/* ---------- How the spacing works, with the real counts ---------- */

const BOX_LABELS = ['next day', '3 days', '1 week', '2 weeks', '1 month']

function BoxStrip() {
  const review = useProgress((s) => s.review)
  const today = useToday()
  const due = useProgress((s) => dueReviews(s, today).length)
  const counts = REVIEW_INTERVALS.map((_, i) => review.filter((r) => r.box === i + 1).length)
  return (
    <Card>
      <Eyebrow>Review boxes</Eyebrow>
      <ol className="mt-4 grid grid-cols-5 gap-1.5" aria-label="Questions in each review box">
        {counts.map((n, i) => (
          <li key={BOX_LABELS[i]} className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                'num grid h-12 w-full place-items-center rounded-md border text-[17px] font-semibold',
                n > 0 ? 'border-brand/40 bg-brand-soft text-ink' : 'border-line text-ink-3',
              )}
              aria-label={`${n} in the ${BOX_LABELS[i]} box`}
            >
              {n}
            </span>
            <span className="text-center text-[11px] leading-tight text-ink-3">
              {BOX_LABELS[i]}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[13px] leading-relaxed text-ink-2">
        Right on the first try moves a question one box to the right. A miss sends it back to the
        start. After the last box it’s done.
        {due ? ` ${due} due now.` : ''}
      </p>
    </Card>
  )
}
