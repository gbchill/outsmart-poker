import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Card } from '../../engine/cards.ts'
import { CardPicker } from '../../components/CardPicker.tsx'
import { ComboMatrix } from '../../components/ComboMatrix.tsx'
import { GridCard } from '../../components/GridCard.tsx'
import { SeatStrip } from '../../components/SeatStrip.tsx'
import { Choice, type ChoiceState } from '../../components/Choice.tsx'
import type { FeedbackStatus } from '../../components/FeedbackBar.tsx'
import { FeltTable } from '../../components/FeltTable.tsx'
import { NumberPad, type PadKey } from '../../components/NumberPad.tsx'
import { RichText } from '../../components/RichText.tsx'
import { allowedKeys } from '../../curriculum/answers.ts'
import type {
  ComboVisual,
  Exercise,
  GridVisual,
  NumericExercise,
  SolutionStep,
} from '../../curriculum/types.ts'
import { cn } from '../../lib/cn.ts'
import type { Response } from './useLesson.ts'

const coarsePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

export function ExerciseView({
  exercise,
  eyebrow,
  status,
  response,
  onResponse,
  showSolution,
}: {
  exercise: Exercise
  /** Small label above the question (reviews name the skill it came from). */
  eyebrow?: string
  status: FeedbackStatus
  response: Response
  onResponse: (r: Response) => void
  showSolution: boolean
}) {
  const locked = status !== 'idle'
  const reduce = useReducedMotion()
  const table = exercise.table
  const highlight = showSolution && exercise.kind !== 'pick-cards' ? exercise.highlight : undefined

  return (
    <motion.div
      key={exercise.id}
      initial={reduce ? false : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="flex flex-col gap-5"
    >
      <div>
        {eyebrow ? (
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-amber-text">
            {eyebrow}
          </p>
        ) : null}
        {exercise.context ? (
          <p className="mb-1.5 text-[15px] text-ink-2">{exercise.context}</p>
        ) : null}
        <h1 className="text-[20px] font-medium leading-snug tracking-[-0.01em] text-ink-2 sm:text-[22px]">
          <RichText text={exercise.prompt} />
        </h1>
      </div>

      {table?.seat ? <SeatStrip seat={table.seat} /> : null}
      {table ? (
        <FeltTable
          hero={table.hero}
          villain={table.villain}
          board={table.board}
          slots={table.slots ?? (table.board ? 5 : 0)}
          pot={table.pot}
          villainBet={table.villainBet}
          heroBet={table.heroBet}
          villainLabel={table.villainLabel}
          unit={table.unit}
          highlight={highlight}
          dealKey={exercise.id}
          compact={exercise.kind === 'pick-cards'}
        />
      ) : null}

      {exercise.grid ? <GridCard grid={exercise.grid} /> : null}

      {exercise.kind === 'choice' ? (
        <ChoiceInput
          exercise={exercise}
          status={status}
          selected={response.choice}
          locked={locked}
          onSelect={(choice) => onResponse({ ...response, choice })}
        />
      ) : exercise.kind === 'numeric' ? (
        <NumericInput
          exercise={exercise}
          value={response.text}
          locked={locked}
          status={status}
          onChange={(text) => onResponse({ ...response, text })}
        />
      ) : (
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-ink-2">Tap the cards</span>
            <span className="num text-ink-2">{response.cards.length} selected</span>
          </div>
          <CardPicker
            selected={response.cards}
            dead={exercise.dead}
            readOnly={locked}
            onToggle={(card: Card) =>
              onResponse({
                ...response,
                cards: response.cards.includes(card)
                  ? response.cards.filter((c) => c !== card)
                  : [...response.cards, card],
              })
            }
            marked={
              status === 'correct' || status === 'revealed'
                ? {
                    correct: exercise.answer.filter(
                      (c) => response.cards.includes(c) || status === 'revealed',
                    ),
                    missed:
                      status === 'revealed'
                        ? exercise.answer.filter((c) => !response.cards.includes(c))
                        : [],
                    wrong: response.cards.filter((c) => !exercise.answer.includes(c)),
                  }
                : undefined
            }
          />
        </div>
      )}
    </motion.div>
  )
}

function ChoiceInput({
  exercise,
  status,
  selected,
  locked,
  onSelect,
}: {
  exercise: Extract<Exercise, { kind: 'choice' }>
  status: FeedbackStatus
  selected: number | null
  locked: boolean
  onSelect: (i: number) => void
}) {
  const stateOf = (i: number): ChoiceState => {
    if (status === 'idle') return selected === i ? 'selected' : 'idle'
    if (status === 'incorrect') return selected === i ? 'incorrect' : 'muted'
    if (i === exercise.answer) return 'correct'
    if (i === selected) return 'incorrect'
    return 'muted'
  }
  if (exercise.layout === 'decision') {
    return (
      <div className="grid grid-cols-2 gap-3">
        {exercise.options.map((option, i) => (
          <Choice
            key={option}
            index={i + 1}
            state={stateOf(i)}
            onSelect={() => onSelect(i)}
            disabled={locked}
          >
            <span className="text-[16px] font-semibold">{option}</span>
          </Choice>
        ))}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {exercise.options.map((option, i) => (
        <Choice
          key={option}
          index={i + 1}
          state={stateOf(i)}
          onSelect={() => onSelect(i)}
          disabled={locked}
        >
          {option}
        </Choice>
      ))}
    </div>
  )
}

const UNIT_SUFFIX: Record<NumericExercise['unit'], string> = {
  '%': '%',
  ratio: ': 1',
  $: '',
  outs: 'outs',
  cards: 'cards',
  combos: 'combos',
}

function NumericInput({
  exercise,
  value,
  locked,
  status,
  onChange,
}: {
  exercise: NumericExercise
  value: string
  locked: boolean
  status: FeedbackStatus
  onChange: (v: string) => void
}) {
  const [touch] = useState(coarsePointer)
  const inputRef = useRef<HTMLInputElement>(null)
  const allow = allowedKeys(exercise.unit)

  useEffect(() => {
    if (!touch && !locked) inputRef.current?.focus()
  }, [touch, locked])

  const onKey = (key: PadKey) => {
    if (locked) return
    if (key === 'back') onChange(value.slice(0, -1))
    else if (key === '-') {
      if (value.startsWith('-')) onChange(value.slice(1))
      else if (value.length < 8) onChange(`-${value}`)
    } else if (value.length < 8) onChange(value + key)
  }
  const suffix = exercise.unit === 'ratio' && value.includes(':') ? '' : UNIT_SUFFIX[exercise.unit]

  return (
    <div className="flex flex-col gap-3">
      <label
        className={cn(
          'flex h-[72px] items-center gap-2 rounded-lg border bg-surface px-5 transition-colors',
          status === 'correct'
            ? 'border-brand'
            : status === 'incorrect'
              ? 'border-amber'
              : 'border-line focus-within:border-ink-3',
        )}
      >
        <span className="sr-only">Your answer</span>
        {exercise.unit === '$' ? <span className="num text-[28px] text-ink-3">$</span> : null}
        <input
          ref={inputRef}
          value={value}
          readOnly={touch || locked}
          inputMode={touch ? 'none' : 'decimal'}
          autoComplete="off"
          placeholder="?"
          onChange={(e) => {
            const next = e.target.value
            if ([...next].every((ch) => allow.includes(ch) || ch === ' ' || ch === '-'))
              onChange(next.slice(0, 10))
          }}
          className="num w-full min-w-0 flex-1 bg-transparent text-[32px] font-semibold text-ink outline-none placeholder:text-ink-3/60"
        />
        <span className="num shrink-0 text-[20px] text-ink-3">{suffix}</span>
      </label>
      {/* Once answered, the pad has nothing to do: its space goes to the explanation. */}
      {touch && !locked ? <NumberPad onKey={onKey} allow={allow as PadKey[]} /> : null}
    </div>
  )
}

export function SolutionPanel({
  steps,
  answer,
  combos,
  grid,
}: {
  steps: SolutionStep[]
  answer: string
  combos?: ComboVisual
  grid?: GridVisual
}) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  // The panel opens below the table and the inputs, often under the fold on a
  // phone: bring it into view, clear of the sticky header and feedback bar.
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' })
  }, [reduce])
  return (
    <motion.section
      ref={ref}
      aria-label="Worked solution"
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="scroll-mt-20 scroll-mb-[calc(11rem+env(safe-area-inset-bottom))] rounded-lg border border-line bg-surface p-5 sm:scroll-mb-32"
    >
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">
          How it works
        </h2>
        <span className="num text-sm font-semibold text-brand-text">{answer}</span>
      </div>
      {combos ? <ComboMatrix {...combos} className="mb-5" /> : null}
      {grid ? <GridCard grid={grid} className="mb-5" /> : null}
      <ol className="flex flex-col gap-4">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span className="num mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-raised text-[12px] font-semibold text-ink-2">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] leading-relaxed text-ink">{step.text}</p>
              {step.math ? (
                <p className="num mt-2 inline-block rounded-md border border-line bg-raised px-3 py-1.5 text-[14px] text-ink">
                  {step.math}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </motion.section>
  )
}
