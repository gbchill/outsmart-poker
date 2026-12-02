import { X } from 'lucide-react'
import { AlertDialog } from 'radix-ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { Button } from '../../components/Button.tsx'
import { ComboMatrix } from '../../components/ComboMatrix.tsx'
import { ChipGlyph } from '../../components/Chips.tsx'
import { FeedbackBar } from '../../components/FeedbackBar.tsx'
import { FeltTable } from '../../components/FeltTable.tsx'
import { SegmentedProgress } from '../../components/Progress.tsx'
import type { Skill } from '../../curriculum/types.ts'
import { findSkill } from '../../curriculum/units.ts'
import { lessonXp } from '../../curriculum/lesson.ts'
import { useProgress } from '../../state/progress.ts'
import { ExerciseView, SolutionPanel } from './ExerciseView.tsx'
import { LessonComplete, type LessonSummary } from './LessonComplete.tsx'
import { canSubmit, useLesson } from './useLesson.ts'

export function LessonPage() {
  const { skillId = '' } = useParams()
  const found = findSkill(skillId)
  const level = useProgress((s) => s.skills[skillId]?.level ?? 0)
  const attempts = useProgress((s) => s.skills[skillId]?.attempts ?? 0)
  const [params] = useSearchParams()
  const [levelAtStart] = useState(level)
  const [showConcept, setShowConcept] = useState(
    () => attempts === 0 || params.get('concept') === '1',
  )
  if (!found) return <Navigate to="/learn" replace />
  return (
    <LessonRunner
      key={skillId}
      skill={found.skill}
      unitTitle={found.unit.title}
      level={levelAtStart}
      showConcept={showConcept}
      onConceptDone={() => setShowConcept(false)}
    />
  )
}

function LessonRunner({
  skill,
  unitTitle,
  level,
  showConcept,
  onConceptDone,
}: {
  skill: Skill
  unitTitle: string
  level: number
  showConcept: boolean
  onConceptDone: () => void
}) {
  const navigate = useNavigate()
  const lesson = useLesson(skill, level)
  const finishLesson = useProgress((s) => s.finishLesson)
  const recordMistake = useProgress((s) => s.recordMistake)
  const [conceptIndex, setConceptIndex] = useState(0)
  const [quitOpen, setQuitOpen] = useState(false)
  const [summary, setSummary] = useState<LessonSummary | null>(null)
  const committed = useRef(false)

  // Commit progress once, when the last exercise is done.
  useEffect(() => {
    if (!lesson.done || committed.current) return
    committed.current = true
    const xp = lessonXp(lesson.xp, lesson.perfect)
    const correct = lesson.results.filter((r) => r.firstTry).length
    finishLesson({ skillId: skill.id, xp, correct, total: lesson.results.length })
    for (const r of lesson.results) {
      if (r.missed)
        recordMistake({
          id: r.exercise.id,
          skillId: skill.id,
          seed: r.exercise.seed,
          tier: r.exercise.tier,
        })
    }
    setSummary({
      xp,
      accuracy: lesson.accuracy,
      elapsedMs: lesson.elapsedMs(),
      perfect: lesson.perfect,
      missed: lesson.results.filter((r) => r.missed).length,
      levelBefore: level,
    })
  }, [lesson, finishLesson, recordMistake, skill.id, level])

  const concept = showConcept ? skill.concept[conceptIndex] : undefined
  const exercise = lesson.exercise
  const showSolution =
    lesson.status === 'revealed' || (lesson.status === 'correct' && lesson.whyOpen)

  const primaryAction = useCallback(() => {
    if (concept) {
      if (conceptIndex + 1 < skill.concept.length) setConceptIndex((i) => i + 1)
      else onConceptDone()
      return
    }
    if (lesson.status === 'idle') lesson.check()
    else if (lesson.status === 'incorrect') lesson.retry()
    else lesson.next()
  }, [concept, conceptIndex, skill.concept.length, onConceptDone, lesson])

  // Keyboard: Enter = primary action, 1–9 = pick an answer, Esc = leave.
  useEffect(() => {
    if (summary) return
    const onKey = (e: KeyboardEvent) => {
      if (quitOpen) return
      if (e.key === 'Escape') {
        e.preventDefault()
        setQuitOpen(true)
        return
      }
      if (e.key === 'Enter') {
        const target = e.target as HTMLElement | null
        // Answer buttons (choices, cards) hand Enter to the lesson; other buttons keep it.
        if (target?.tagName === 'BUTTON' && target.dataset.answer === undefined) return
        e.preventDefault()
        primaryAction()
        return
      }
      if (
        !concept &&
        exercise?.kind === 'choice' &&
        lesson.status === 'idle' &&
        /^[1-9]$/.test(e.key)
      ) {
        const i = Number(e.key) - 1
        if (i < exercise.options.length) lesson.setResponse({ ...lesson.response, choice: i })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [summary, quitOpen, primaryAction, concept, exercise, lesson])

  if (summary) {
    return <LessonComplete skill={skill} summary={summary} onContinue={() => navigate('/learn')} />
  }

  const progressDone = concept
    ? 0
    : lesson.index + (lesson.status === 'correct' || lesson.status === 'revealed' ? 1 : 0)

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line/60 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[720px] items-center gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setQuitOpen(true)}
            aria-label="Leave lesson"
            className="grid size-9 shrink-0 place-items-center rounded-md text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          >
            <X size={20} />
          </button>
          <SegmentedProgress total={lesson.total} done={progressDone} className="flex-1" />
          <span
            className="flex shrink-0 items-center gap-1.5"
            aria-label={`${lesson.xp} XP this lesson`}
          >
            <ChipGlyph size={16} color="gold" />
            <span className="num text-sm font-semibold">{lesson.xp}</span>
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[720px] flex-1 px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
        {concept ? (
          <ConceptView
            key={conceptIndex}
            eyebrow={`${unitTitle} · ${skill.title}`}
            title={concept.title}
            body={concept.body}
            formula={concept.formula}
            table={concept.table}
            highlight={concept.highlight}
            combos={concept.combos}
          />
        ) : exercise ? (
          <div className="flex flex-col gap-6">
            <ExerciseView
              exercise={exercise}
              status={lesson.status}
              response={lesson.response}
              onResponse={lesson.setResponse}
              showSolution={showSolution}
            />
            {showSolution ? (
              <SolutionPanel
                steps={exercise.solution}
                answer={exercise.answerLabel}
                combos={exercise.combos}
              />
            ) : null}
          </div>
        ) : null}
      </main>

      <div className="sticky bottom-0 z-20">
        {concept ? (
          <div className="pb-safe border-t border-line bg-surface">
            <div className="mx-auto flex w-full max-w-[720px] justify-end px-4 py-4 sm:px-6">
              <Button size="lg" className="w-full sm:w-44" onClick={primaryAction} shortcut="Enter">
                {conceptIndex + 1 < skill.concept.length ? 'Continue' : 'Start practice'}
              </Button>
            </div>
          </div>
        ) : exercise ? (
          <FeedbackBar
            status={lesson.status}
            xp={lesson.results[lesson.results.length - 1]?.xp}
            canCheck={canSubmit(exercise, lesson.response)}
            detail={
              lesson.status === 'incorrect'
                ? exercise.hint
                : lesson.status === 'revealed'
                  ? `Answer: ${exercise.answerLabel}`
                  : lesson.status === 'correct'
                    ? exercise.answerLabel
                    : undefined
            }
            onCheck={lesson.check}
            onContinue={lesson.next}
            onRetry={lesson.retry}
            onReveal={lesson.reveal}
            onWhy={() => lesson.setWhyOpen(!lesson.whyOpen)}
            whyOpen={lesson.whyOpen}
          />
        ) : null}
      </div>

      <QuitDialog open={quitOpen} onOpenChange={setQuitOpen} onQuit={() => navigate('/learn')} />
    </div>
  )
}

function ConceptView({
  eyebrow,
  title,
  body,
  formula,
  table,
  highlight,
  combos,
}: {
  eyebrow: string
  title: string
  body: string[]
  formula?: string
  table?: Skill['concept'][number]['table']
  highlight?: number[]
  combos?: Skill['concept'][number]['combos']
}) {
  return (
    <article className="flex flex-col gap-5">
      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-brand-text">
        {eyebrow}
      </p>
      <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] sm:text-[48px]">
        {title}
      </h1>
      <div className="flex max-w-prose flex-col gap-3 text-[16px] leading-relaxed text-ink-2">
        {body.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      {table ? (
        <FeltTable
          hero={table.hero}
          villain={table.villain}
          board={table.board}
          slots={table.slots ?? (table.board ? 5 : 0)}
          pot={table.pot}
          villainBet={table.villainBet}
          heroBet={table.heroBet}
          highlight={highlight}
        />
      ) : null}
      {combos ? <ComboMatrix {...combos} /> : null}
      {formula ? (
        <p className="num whitespace-pre-wrap rounded-lg border border-line bg-surface px-4 py-3 text-[15px] text-ink">
          {formula}
        </p>
      ) : null}
    </article>
  )
}

function QuitDialog({
  open,
  onOpenChange,
  onQuit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onQuit: () => void
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_150ms_ease-out]" />
        <AlertDialog.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-xl border border-line bg-surface p-6 shadow-pop data-[state=open]:animate-[sheet-up_220ms_cubic-bezier(.2,.9,.3,1)] sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[400px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          <AlertDialog.Title className="text-[20px] font-semibold tracking-tight">
            Leave this lesson?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-[15px] text-ink-2">
            Your answers and XP from this lesson won’t be saved.
          </AlertDialog.Description>
          <div className="mt-6 flex flex-col gap-2">
            <AlertDialog.Cancel asChild>
              <Button size="lg" block>
                Keep learning
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                size="lg"
                variant="ghost"
                block
                className="text-red-text hover:text-red-text"
                onClick={onQuit}
              >
                Leave lesson
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
