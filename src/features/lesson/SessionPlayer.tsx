import { ListOrdered, X } from 'lucide-react'
import { AlertDialog } from 'radix-ui'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '../../components/Button.tsx'
import { ChipGlyph } from '../../components/Chips.tsx'
import { ComboMatrix } from '../../components/ComboMatrix.tsx'
import { GridCard } from '../../components/GridCard.tsx'
import { HandRankingsSheet } from '../../components/HandRankings.tsx'
import { FeedbackBar } from '../../components/FeedbackBar.tsx'
import { FeltTable } from '../../components/FeltTable.tsx'
import { SegmentedProgress } from '../../components/Progress.tsx'
import type { ConceptCard, Exercise } from '../../curriculum/types.ts'
import { ExerciseView, SolutionPanel } from './ExerciseView.tsx'
import { canSubmit, type SessionState } from './useLesson.ts'

export interface SessionIntro {
  cards: ConceptCard[]
  eyebrow: string
  onDone: () => void
}

export interface LeaveCopy {
  title: string
  body: string
  action: string
}

const LESSON_LEAVE: LeaveCopy = {
  title: 'Leave this lesson?',
  body: 'Your answers and XP from this lesson won’t be saved.',
  action: 'Leave lesson',
}

/**
 * The full-screen focus mode every exercise session runs in: progress at the
 * top, the exercise in a 720px column, the feedback bar pinned to the bottom.
 * Lessons add concept cards in front; reviews label each exercise's skill.
 */
export function SessionPlayer({
  session,
  intro,
  eyebrow,
  onLeave,
  leave = LESSON_LEAVE,
}: {
  session: SessionState
  intro?: SessionIntro
  /** A small label above each exercise, e.g. the skill it came from. */
  eyebrow?: (exercise: Exercise) => string | undefined
  onLeave: () => void
  leave?: LeaveCopy
}) {
  const [conceptIndex, setConceptIndex] = useState(0)
  const [quitOpen, setQuitOpen] = useState(false)
  // The hand-rankings chart is a reference: opening it records nothing.
  const [rankingsOpen, setRankingsOpen] = useState(false)

  const concept = intro?.cards[conceptIndex]
  const exercise = session.exercise
  const showSolution =
    session.status === 'revealed' || (session.status === 'correct' && session.whyOpen)

  const primaryAction = useCallback(() => {
    if (concept && intro) {
      if (conceptIndex + 1 < intro.cards.length) setConceptIndex((i) => i + 1)
      else intro.onDone()
      return
    }
    if (session.status === 'idle') session.check()
    else if (session.status === 'incorrect') session.retry()
    else session.next()
  }, [concept, intro, conceptIndex, session])

  // Keyboard: Enter = primary action, 1–9 = pick an answer, Esc = leave.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A dialog on top owns the keyboard: Enter and 1–9 stay with it. The Esc that
      // closes one arrives here already handled (Radix prevents its default), after
      // this listener has been re-registered with the dialog closed, so the flags
      // alone wouldn't stop it from opening "Leave?" in the same key press.
      if (e.defaultPrevented || quitOpen || rankingsOpen) return
      if (e.key === 'Escape') {
        e.preventDefault()
        setQuitOpen(true)
        return
      }
      if (e.key === 'Enter') {
        const target = e.target as HTMLElement | null
        // Answer buttons (choices, cards) hand Enter to the session; other buttons keep it.
        if (target?.tagName === 'BUTTON' && target.dataset.answer === undefined) return
        e.preventDefault()
        primaryAction()
        return
      }
      if (
        !concept &&
        exercise?.kind === 'choice' &&
        session.status === 'idle' &&
        /^[1-9]$/.test(e.key)
      ) {
        const i = Number(e.key) - 1
        if (i < exercise.options.length) session.setResponse({ ...session.response, choice: i })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [quitOpen, rankingsOpen, primaryAction, concept, exercise, session])

  const progressDone = concept
    ? 0
    : session.index + (session.status === 'correct' || session.status === 'revealed' ? 1 : 0)

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line/60 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[720px] items-center gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setQuitOpen(true)}
            aria-label={leave.action}
            className="grid size-9 shrink-0 place-items-center rounded-md text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          >
            <X size={20} />
          </button>
          <SegmentedProgress total={session.total} done={progressDone} className="flex-1" />
          <button
            type="button"
            onClick={() => setRankingsOpen(true)}
            title="Hand rankings"
            className="relative -mx-1 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-ink-2 transition-colors before:absolute before:-inset-1 hover:bg-hover hover:text-ink"
          >
            <ListOrdered size={20} aria-hidden />
            <span className="sr-only text-[13px] font-medium sm:not-sr-only">Hand rankings</span>
          </button>
          <span
            className="flex shrink-0 items-center gap-1.5"
            aria-label={`${session.xp} XP this session`}
          >
            <ChipGlyph size={16} color="gold" />
            <span className="num text-sm font-semibold">{session.xp}</span>
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[720px] flex-1 px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
        {concept && intro ? (
          <ConceptView
            key={conceptIndex}
            eyebrow={intro.eyebrow}
            card={concept}
            onReference={() => setRankingsOpen(true)}
          />
        ) : exercise ? (
          <div className="flex flex-col gap-6">
            <ExerciseView
              exercise={exercise}
              eyebrow={eyebrow?.(exercise)}
              status={session.status}
              response={session.response}
              onResponse={session.setResponse}
              showSolution={showSolution}
            />
            {showSolution ? (
              <SolutionPanel
                steps={exercise.solution}
                answer={exercise.answerLabel}
                combos={exercise.combos}
                grid={exercise.solutionGrid}
              />
            ) : null}
          </div>
        ) : null}
      </main>

      <div className="sticky bottom-0 z-20">
        {concept && intro ? (
          <div className="pb-safe border-t border-line bg-surface">
            <div className="mx-auto flex w-full max-w-[720px] justify-end px-4 py-4 sm:px-6">
              <Button size="lg" className="w-full sm:w-44" onClick={primaryAction} shortcut="Enter">
                {conceptIndex + 1 < intro.cards.length ? 'Continue' : 'Start practice'}
              </Button>
            </div>
          </div>
        ) : exercise ? (
          <FeedbackBar
            status={session.status}
            xp={session.results[session.results.length - 1]?.xp}
            canCheck={canSubmit(exercise, session.response)}
            detail={
              session.status === 'incorrect'
                ? exercise.hint
                : session.status === 'revealed'
                  ? `Answer: ${exercise.answerLabel}`
                  : session.status === 'correct'
                    ? exercise.answerLabel
                    : undefined
            }
            onCheck={session.check}
            onContinue={session.next}
            onRetry={session.retry}
            onReveal={session.reveal}
            onWhy={() => session.setWhyOpen(!session.whyOpen)}
            whyOpen={session.whyOpen}
          />
        ) : null}
      </div>

      <LeaveDialog open={quitOpen} onOpenChange={setQuitOpen} onLeave={onLeave} copy={leave} />
      <HandRankingsSheet open={rankingsOpen} onOpenChange={setRankingsOpen} />
    </div>
  )
}

function ConceptView({
  eyebrow,
  card,
  onReference,
}: {
  eyebrow: string
  card: ConceptCard
  /** Opens the reference a card points to (the hand-rankings chart). */
  onReference: () => void
}) {
  const { title, body, formula, table, highlight, combos, grid, reference } = card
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
          unit={table.unit}
          highlight={highlight}
        />
      ) : null}
      {combos ? <ComboMatrix {...combos} /> : null}
      {grid ? <GridCard grid={grid} /> : null}
      {formula ? (
        <p className="num whitespace-pre-wrap rounded-lg border border-line bg-surface px-4 py-3 text-[15px] text-ink">
          {formula}
        </p>
      ) : null}
      {reference === 'hand-rankings' ? (
        <div className="flex flex-col items-start gap-2">
          <Button variant="secondary" onClick={onReference}>
            <ListOrdered size={16} aria-hidden />
            See all nine hands
          </Button>
          <p className="text-[13px] text-ink-2">
            The same chart is at the top of every lesson, whenever you need it.
          </p>
        </div>
      ) : null}
    </article>
  )
}

export function LeaveDialog({
  open,
  onOpenChange,
  onLeave,
  copy,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onLeave: () => void
  copy: LeaveCopy
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_150ms_ease-out]" />
        <AlertDialog.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-xl border border-line bg-surface p-6 shadow-pop data-[state=open]:animate-[sheet-up_220ms_cubic-bezier(.2,.9,.3,1)] sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[400px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          <AlertDialog.Title className="text-[20px] font-semibold tracking-tight">
            {copy.title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-[15px] text-ink-2">
            {copy.body}
          </AlertDialog.Description>
          <div className="mt-6 flex flex-col gap-2">
            <AlertDialog.Cancel asChild>
              <Button size="lg" block>
                Keep going
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                size="lg"
                variant="ghost"
                block
                className="text-red-text hover:text-red-text"
                onClick={onLeave}
              >
                {copy.action}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
