import { Check, Gauge, Keyboard, Target, Timer, Trophy, X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button.tsx'
import { Choice, type ChoiceState } from '../../components/Choice.tsx'
import { FeltTable } from '../../components/FeltTable.tsx'
import { ProgressRing } from '../../components/Progress.tsx'
import { RichText } from '../../components/RichText.tsx'
import { StatRow } from '../../components/Stat.tsx'
import { sprintQuestion, sprintTier } from '../../curriculum/generators/sprint.ts'
import type { ChoiceExercise } from '../../curriculum/types.ts'
import { Rng, randomSeed } from '../../engine/rng.ts'
import { cn } from '../../lib/cn.ts'
import { useCountUp } from '../../lib/useCountUp.ts'
import { SPRINT_XP_PER_CORRECT } from '../../state/progress-logic.ts'
import { useProgress } from '../../state/progress.ts'
import { ResultsScreen } from '../lesson/Results.tsx'
import { LeaveDialog } from '../lesson/SessionPlayer.tsx'
import { countEvent } from '../../lib/analytics.ts'

const DURATION = 60_000
const WARN_AT = 10_000

type Question = Omit<ChoiceExercise, 'id' | 'skillId' | 'seed' | 'tier'> & { key: number }

interface Answer {
  question: Question
  picked: number
  correct: boolean
  ms: number
}

interface RunResult {
  answers: Answer[]
  correct: number
  xp: number
  bestBefore: number
  /** False when nothing was answered, so the run wasn't recorded. */
  counted: boolean
}

interface Clock {
  endsAt: number
  /** When the current question appeared, for the seconds-per-answer figure. */
  askedAt: number
  /** Set while the clock is stopped. */
  pausedAt: number | null
  hidden: boolean
  dialog: boolean
}

/**
 * Stop the clock while the tab is hidden or the leave dialog is open, and
 * restart it only when neither is true. The time spent paused moves both
 * the deadline and the current question's start, so neither counts it.
 */
function syncClock(c: Clock) {
  const paused = c.hidden || c.dialog
  const now = performance.now()
  if (paused && c.pausedAt === null) {
    c.pausedAt = now
  } else if (!paused && c.pausedAt !== null) {
    const away = now - c.pausedAt
    c.endsAt += away
    c.askedAt += away
    c.pausedAt = null
  }
}

function nextQuestion(rng: Rng, key: number, correctSoFar: number): Question {
  const draft = sprintQuestion(new Rng(rng.seed()), sprintTier(correctSoFar))
  if (draft.kind !== 'choice') throw new Error('Sprint questions are multiple choice')
  return { ...draft, key }
}

export function SprintPage() {
  const navigate = useNavigate()
  const best = useProgress((s) => s.sprint.best)
  const runs = useProgress((s) => s.sprint.runs)
  const finishSprint = useProgress((s) => s.finishSprint)
  const [run, setRun] = useState(0)
  const [result, setResult] = useState<RunResult | null>(null)

  const onFinish = useCallback(
    (answers: Answer[]) => {
      const correct = answers.filter((a) => a.correct).length
      const xp = correct * SPRINT_XP_PER_CORRECT
      const bestBefore = useProgress.getState().sprint.best
      // A run where nothing was answered doesn't count: no run, no XP, no streak day.
      const counted = answers.length > 0
      if (counted) {
        finishSprint({ correct, xp })
        countEvent('sprint-completed', 'Sprint completed')
      }
      setResult({ answers, correct, xp, bestBefore, counted })
    },
    [finishSprint],
  )

  const start = () => {
    setResult(null)
    setRun((r) => r + 1)
  }

  if (result) {
    return <SprintResults result={result} onAgain={start} onDone={() => navigate('/practice')} />
  }
  if (run === 0) {
    return (
      <SprintReady best={best} runs={runs} onStart={start} onBack={() => navigate('/practice')} />
    )
  }
  return <SprintRun key={run} onFinish={onFinish} onQuit={() => navigate('/practice')} />
}

/* ---------- Ready ---------- */

function SprintReady({
  best,
  runs,
  onStart,
  onBack,
}: {
  best: number
  runs: number
  onStart: () => void
  onBack: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (e.key === 'Enter' && target?.tagName !== 'BUTTON') onStart()
      if (e.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onStart, onBack])

  const rules = [
    { icon: Timer, text: 'Sixty seconds on the clock, starting when you press Start.' },
    { icon: Target, text: 'Required equity, pot odds, bet sizes, and call or fold.' },
    { icon: Keyboard, text: 'Press 1–4 to answer. A wrong answer costs time, not points.' },
  ]
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-[720px] items-center px-4 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to practice"
          className="grid size-9 place-items-center rounded-md text-ink-2 transition-colors hover:bg-hover hover:text-ink"
        >
          <X size={20} />
        </button>
      </header>
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center px-6 pb-12">
        <div className="flex flex-col items-center text-center">
          <ProgressRing value={1} size={112} stroke={6} label="60 seconds">
            <span className="flex flex-col items-center leading-none">
              <span className="font-display text-[44px]">60</span>
              <span className="mt-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-3">
                sec
              </span>
            </span>
          </ProgressRing>
          <h1 className="mt-6 font-display text-[44px] leading-none tracking-[-0.01em] sm:text-[52px]">
            60-second sprint
          </h1>
          <p className="mt-3 text-[15px] text-ink-2">Pot odds against the clock.</p>
        </div>
        <ul className="mt-8 flex flex-col gap-2">
          {rules.map((r) => (
            <li
              key={r.text}
              className="flex items-center gap-3 rounded-md border border-line bg-surface px-4 py-3"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-ink-2">
                <r.icon size={16} strokeWidth={2.25} />
              </span>
              <span className="text-[14px] leading-snug text-ink">{r.text}</span>
            </li>
          ))}
        </ul>
        <p className="num mt-5 text-center text-[14px] text-ink-2">
          {runs > 0 ? (
            <>
              Best <span className="font-semibold text-gold-text">{best}</span> · {runs}{' '}
              {runs === 1 ? 'run' : 'runs'}
            </>
          ) : (
            'No runs yet. Set your first score.'
          )}
        </p>
      </main>
      <div className="pb-safe border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-[480px] items-center gap-4 px-6 py-4">
          <span className="hidden text-[13px] text-ink-2 sm:block">
            {SPRINT_XP_PER_CORRECT} XP per right answer
          </span>
          <Button size="lg" className="flex-1" onClick={onStart} shortcut="Enter">
            Start
          </Button>
        </div>
      </div>
    </div>
  )
}

/* ---------- Running ---------- */

function SprintRun({
  onFinish,
  onQuit,
}: {
  onFinish: (answers: Answer[]) => void
  onQuit: () => void
}) {
  const reduce = useReducedMotion()
  const [rng] = useState(() => new Rng(randomSeed()))
  const [question, setQuestion] = useState(() => nextQuestion(rng, 0, 0))
  const [answers, setAnswers] = useState<Answer[]>([])
  const [picked, setPicked] = useState<number | null>(null)
  const [remaining, setRemaining] = useState(DURATION)
  const [quitOpen, setQuitOpen] = useState(false)
  const clock = useRef<Clock>({
    endsAt: 0,
    askedAt: 0,
    pausedAt: null,
    hidden: false,
    dialog: false,
  })
  const pending = useRef<number | null>(null)
  const finished = useRef(false)
  const timeUp = remaining <= 0
  const correct = answers.filter((a) => a.correct).length

  // The clock: a deadline, paused while the tab is hidden or the leave dialog is open.
  useEffect(() => {
    const c = clock.current
    const now = performance.now()
    c.endsAt = now + DURATION
    c.askedAt = now
    let frame = 0
    const tick = () => {
      if (c.pausedAt === null) {
        const left = Math.max(0, c.endsAt - performance.now())
        // Tenths are enough for the display; React skips identical values.
        setRemaining(Math.ceil(left / 100) * 100)
        if (left <= 0) return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const onVisibility = () => {
      c.hidden = document.hidden
      syncClock(c)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', onVisibility)
      if (pending.current !== null) window.clearTimeout(pending.current)
    }
  }, [])

  useEffect(() => {
    clock.current.dialog = quitOpen
    syncClock(clock.current)
  }, [quitOpen])

  // Time's up: hold the bar for a moment, then hand over the answers.
  useEffect(() => {
    if (!timeUp || finished.current) return
    finished.current = true
    const id = window.setTimeout(() => onFinish(answers), 1100)
    return () => window.clearTimeout(id)
  }, [timeUp, answers, onFinish])

  const answer = useCallback(
    (i: number) => {
      if (picked !== null || timeUp || quitOpen || i >= question.options.length) return
      const right = i === question.answer
      const ms = performance.now() - clock.current.askedAt
      const nextCorrect = correct + (right ? 1 : 0)
      setAnswers((a) => [...a, { question, picked: i, correct: right, ms }])
      setPicked(i)
      pending.current = window.setTimeout(
        () => {
          pending.current = null
          setPicked(null)
          setQuestion(nextQuestion(rng, question.key + 1, nextCorrect))
          clock.current.askedAt = performance.now()
        },
        right ? 320 : 800,
      )
    },
    [picked, timeUp, quitOpen, question, correct, rng],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (quitOpen) return
      if (e.key === 'Escape') {
        e.preventDefault()
        setQuitOpen(true)
      } else if (/^[1-4]$/.test(e.key)) answer(Number(e.key) - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [answer, quitOpen])

  const warn = remaining <= WARN_AT
  const seconds = Math.ceil(remaining / 1000)
  const stateOf = (i: number): ChoiceState => {
    if (picked === null) return 'idle'
    if (i === question.answer) return 'correct'
    if (i === picked) return 'incorrect'
    return 'muted'
  }
  const t = question.table

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line/60 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[720px] items-center gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setQuitOpen(true)}
            aria-label="Leave sprint"
            className="grid size-9 shrink-0 place-items-center rounded-md text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          >
            <X size={20} />
          </button>
          <span
            className="num flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[14px] font-semibold"
            aria-label={`${correct} correct`}
          >
            <Check size={15} strokeWidth={2.75} className="text-brand-text" />
            {correct}
          </span>
          <span className="flex-1" />
          <span
            role="timer"
            aria-label={`${seconds} seconds left`}
            className={cn(
              'num flex items-center gap-1.5 text-[22px] font-semibold tabular-nums transition-colors',
              warn ? 'text-amber-text' : 'text-ink',
            )}
          >
            <Timer
              size={18}
              strokeWidth={2.25}
              className={warn ? 'text-amber-text' : 'text-ink-3'}
            />
            0:{String(seconds).padStart(2, '0')}
          </span>
        </div>
        <div className="h-1 w-full bg-line" aria-hidden>
          <div
            className={cn(
              'h-full origin-left transition-[transform,background-color] duration-100 ease-linear',
              warn ? 'bg-amber' : 'bg-brand',
            )}
            style={{ transform: `scaleX(${remaining / DURATION})` }}
          />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-5 px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
        <motion.div
          key={question.key}
          initial={reduce ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="flex flex-col gap-5"
        >
          <div>
            <p className="mb-1.5 text-[15px] text-ink-2">{question.context}</p>
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.015em] sm:text-[30px]">
              <RichText text={question.prompt} />
            </h1>
          </div>
          {t ? (
            <FeltTable
              pot={t.pot}
              villainBet={t.villainBet}
              villain="hidden"
              slots={0}
              compact
              dealKey={question.key}
            />
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            {question.options.map((option, i) => (
              <Choice
                key={option}
                index={i + 1}
                state={stateOf(i)}
                onSelect={() => answer(i)}
                disabled={picked !== null || timeUp}
                className="min-h-16"
              >
                <span className="num text-[18px] font-semibold">{option}</span>
              </Choice>
            ))}
          </div>
        </motion.div>
      </main>

      {timeUp ? (
        <div className="pb-safe sticky bottom-0 z-20 border-t border-amber/40 bg-amber-soft">
          <div
            role="status"
            className="mx-auto flex w-full max-w-[640px] items-center gap-3 px-4 py-5 sm:px-6"
          >
            <Timer size={22} className="text-amber-text" />
            <p className="text-[17px] font-semibold text-ink">
              Time’s up · <span className="num">{correct}</span> correct
            </p>
          </div>
        </div>
      ) : null}

      <LeaveDialog
        open={quitOpen}
        onOpenChange={setQuitOpen}
        onLeave={onQuit}
        copy={{
          title: 'Leave this sprint?',
          body: 'The clock is paused. If you leave, this run won’t count.',
          action: 'Leave sprint',
        }}
      />
    </div>
  )
}

/* ---------- Results ---------- */

function SprintResults({
  result,
  onAgain,
  onDone,
}: {
  result: RunResult
  onAgain: () => void
  onDone: () => void
}) {
  const { answers, correct, xp, bestBefore, counted } = result
  const shownXp = useCountUp(xp)
  const newBest = correct > bestBefore && correct > 0
  const best = Math.max(bestBefore, correct)
  const accuracy = answers.length ? correct / answers.length : 0
  const avg = answers.length ? answers.reduce((s, a) => s + a.ms, 0) / answers.length / 1000 : 0
  const missed = answers.filter((a) => !a.correct).reverse()
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? missed : missed.slice(0, 5)

  return (
    <ResultsScreen
      title={`${correct} correct.`}
      subtitle={`${answers.length} answered in 60 seconds`}
      hero={
        <div className="grid w-full grid-cols-2 gap-3">
          <ScoreTile label="This run" value={correct} />
          <ScoreTile
            label="Best"
            value={best}
            gold={newBest}
            badge={newBest ? 'New best' : undefined}
          />
        </div>
      }
      primary={{ label: 'Run again', onClick: onAgain }}
      secondary={{ label: 'Done', onClick: onDone }}
    >
      <div className="mt-6 flex flex-col gap-2">
        <StatRow
          icon={Target}
          label="Accuracy"
          value={`${Math.round(accuracy * 100)}%`}
          tone="brand"
        />
        <StatRow icon={Gauge} label="Seconds per answer" value={avg ? avg.toFixed(1) : '—'} />
        <StatRow icon={Trophy} label="XP earned" value={`+${shownXp}`} tone="gold" />
      </div>
      {missed.length ? (
        <section className="mt-6" aria-labelledby="missed-heading">
          <h2
            id="missed-heading"
            className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3"
          >
            Missed ({missed.length}){missed.length > 5 && !showAll ? ' · latest 5' : ''}
          </h2>
          <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
            {shown.map((a) => (
              <li key={a.question.key} className="flex items-start justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[14px] text-ink">{a.question.context}</p>
                  <p className="mt-0.5 text-[13px] text-ink-2">
                    {a.question.prompt.replace(/\*\*/g, '')} You said{' '}
                    <span className="num text-amber-text">{a.question.options[a.picked]}</span>
                  </p>
                </div>
                <span className="num shrink-0 text-[14px] font-semibold text-brand-text">
                  {a.question.options[a.question.answer]}
                </span>
              </li>
            ))}
          </ul>
          {missed.length > shown.length ? (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll(true)}>
              Show all {missed.length}
            </Button>
          ) : null}
        </section>
      ) : answers.length ? (
        <p className="mt-6 text-center text-sm text-ink-2">No misses. Every answer was right.</p>
      ) : null}
      {!counted ? (
        <p className="mt-6 rounded-lg border border-amber/40 bg-amber-soft px-4 py-3 text-[14px] text-ink">
          No answers this time, so the run wasn’t counted toward your runs, XP or streak.
        </p>
      ) : null}
    </ResultsScreen>
  )
}

function ScoreTile({
  label,
  value,
  gold,
  badge,
}: {
  label: string
  value: number
  gold?: boolean
  badge?: string
}) {
  return (
    <div
      className={cn(
        'relative rounded-xl border px-4 pb-4 pt-5 text-center',
        gold ? 'border-gold/50 bg-gold-soft' : 'border-line bg-surface',
      )}
    >
      {badge ? (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-amber-ink">
          {badge}
        </span>
      ) : null}
      <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">{label}</p>
      <p className={cn('mt-1 font-display text-[56px] leading-none', gold && 'text-gold-text')}>
        {value}
      </p>
    </div>
  )
}
