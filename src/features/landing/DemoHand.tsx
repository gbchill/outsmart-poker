import { ArrowRight, Check, RotateCcw, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button.tsx'
import { CardPicker } from '../../components/CardPicker.tsx'
import { FeltTable } from '../../components/FeltTable.tsx'
import { RichText } from '../../components/RichText.tsx'
import { makeExercise } from '../../curriculum/lesson.ts'
import type { Exercise } from '../../curriculum/types.ts'
import { FIRST_LESSON } from './links.ts'
import { UNITS, findSkill } from '../../curriculum/units.ts'
import type { Card } from '../../engine/cards.ts'
import { cn } from '../../lib/cn.ts'

type PickCards = Extract<Exercise, { kind: 'pick-cards' }>

const FOUND = findSkill('count-outs')!
const UNIT_NUMBER = UNITS.indexOf(FOUND.unit) + 1

/** The n-th demo hand: a real "tap your outs" exercise from lesson 2's generator. */
function demoHand(n: number): PickCards {
  for (let seed = 4049 + n * 7919; ; seed++) {
    const ex = makeExercise(FOUND.skill, seed, 0)
    if (ex.kind === 'pick-cards') return ex
  }
}

type Status = 'idle' | 'correct' | 'revealed'

const extra = (n: number) =>
  n === 0 ? '' : n === 1 ? ', plus 1 card that doesn’t help' : `, plus ${n} that don’t help`

/**
 * A playable exercise in place of a screenshot: tap every out, check, and
 * see the worked answer. Built from the same generator and components as
 * the lessons, so it is the product, not a picture of it.
 */
export function DemoHand({ className }: { className?: string }) {
  const [round, setRound] = useState(0)
  const [picked, setPicked] = useState<Card[]>([])
  const [status, setStatus] = useState<Status>('idle')
  const ex = useMemo(() => demoHand(round), [round])
  const outs = ex.answer
  const table = ex.table!

  const right = picked.filter((c) => outs.includes(c))
  const wrong = picked.filter((c) => !outs.includes(c))

  const check = () => {
    setStatus(right.length === outs.length && wrong.length === 0 ? 'correct' : 'revealed')
  }
  const next = () => {
    setRound(round + 1)
    setPicked([])
    setStatus('idle')
  }

  return (
    <section
      aria-labelledby="demo-title"
      className={cn('rounded-2xl border border-line bg-surface p-3 shadow-card sm:p-5', className)}
    >
      <div className="flex items-center justify-between gap-3 px-1">
        <h2
          id="demo-title"
          className="text-[12px] font-semibold uppercase tracking-[0.1em] text-brand-text"
        >
          Try a hand
        </h2>
        <p className="text-[12px] text-ink-3">
          Unit {UNIT_NUMBER} · {FOUND.skill.title}
        </p>
      </div>
      <div className="mt-3 px-1">
        <p className="text-[14px] text-ink-2">{ex.context}</p>
        <p className="mt-0.5 text-[17px] font-medium leading-snug text-ink">
          <RichText text={ex.prompt} />
        </p>
      </div>

      <FeltTable
        className="mt-3"
        hero={table.hero}
        board={table.board}
        slots={5}
        compact
        dealKey={ex.id}
      />

      <CardPicker
        className="mt-3"
        selected={picked}
        dead={ex.dead}
        readOnly={status !== 'idle'}
        onToggle={(card) =>
          setPicked((p) => (p.includes(card) ? p.filter((c) => c !== card) : [...p, card]))
        }
        marked={
          status === 'idle'
            ? undefined
            : { correct: right, missed: outs.filter((c) => !picked.includes(c)), wrong }
        }
      />

      <div aria-live="polite" className="mt-4">
        {status === 'idle' ? (
          <div className="flex items-center justify-between gap-3 px-1">
            <span className="num text-[13px] text-ink-3">
              {picked.length} {picked.length === 1 ? 'card' : 'cards'} picked
            </span>
            <Button onClick={check} disabled={picked.length === 0}>
              Check
            </Button>
          </div>
        ) : (
          <div
            className={cn(
              'rounded-lg border p-3 sm:p-4',
              status === 'correct'
                ? 'border-brand/40 bg-brand-soft'
                : 'border-amber/40 bg-amber-soft',
            )}
          >
            <p
              className={cn(
                'flex items-center gap-2 text-[15px] font-semibold',
                status === 'correct' ? 'text-brand-text' : 'text-amber-text',
              )}
            >
              {status === 'correct' ? <Check size={18} /> : <TriangleAlert size={18} />}
              {status === 'correct'
                ? `Right: ${outs.length} outs.`
                : `You found ${right.length} of ${outs.length} outs${extra(wrong.length)}.`}
            </p>
            <ol className="mt-2 flex flex-col gap-1 text-[14px] text-ink-2">
              {ex.solution.map((step, i) => (
                <li key={i}>
                  <RichText text={step.text} />
                  {step.math ? <span className="num block text-ink">{step.math}</span> : null}
                </li>
              ))}
            </ol>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={next}>
                <RotateCcw size={14} /> Deal another
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link to={FIRST_LESSON}>
                  Start lesson 1 <ArrowRight size={14} />
                </Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
