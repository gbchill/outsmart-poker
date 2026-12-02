import { CircleCheck, Lightbulb, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'
import { Button } from './Button.tsx'

export type FeedbackStatus = 'idle' | 'correct' | 'incorrect' | 'revealed'

export interface FeedbackBarProps {
  status: FeedbackStatus
  xp?: number
  /** Short line under the title, e.g. the right answer. */
  detail?: ReactNode
  canCheck?: boolean
  onCheck?: () => void
  onContinue?: () => void
  onRetry?: () => void
  onReveal?: () => void
  onWhy?: () => void
  whyOpen?: boolean
}

/**
 * The sticky action bar at the bottom of a lesson. Idle it holds "Check";
 * after an answer it becomes the feedback: green for correct, amber for
 * "not quite" (gentler than red), neutral once the solution is shown.
 */
export function FeedbackBar({
  status,
  xp,
  detail,
  canCheck,
  onCheck,
  onContinue,
  onRetry,
  onReveal,
  onWhy,
  whyOpen,
}: FeedbackBarProps) {
  const reduce = useReducedMotion()
  const tone =
    status === 'correct'
      ? 'border-brand/40 bg-brand-soft'
      : status === 'incorrect'
        ? 'border-amber/40 bg-amber-soft'
        : 'border-line bg-surface'

  return (
    <div className={cn('pb-safe border-t transition-colors duration-200', tone)}>
      <div className="mx-auto flex min-h-24 w-full max-w-[720px] flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <AnimatePresence mode="wait" initial={false}>
          {status === 'idle' ? (
            <motion.div key="idle" className="hidden sm:block" />
          ) : (
            <motion.div
              key={status}
              role="status"
              aria-live="polite"
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? {} : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="flex items-start gap-3"
            >
              <StatusIcon status={status} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p
                    className={cn(
                      'text-[17px] font-semibold tracking-tight',
                      status === 'correct' && 'text-brand-text',
                      status === 'incorrect' && 'text-amber-text',
                    )}
                  >
                    {status === 'correct'
                      ? 'Correct'
                      : status === 'incorrect'
                        ? 'Not quite'
                        : 'Solution'}
                  </p>
                  {status === 'correct' && xp ? (
                    <span className="num rounded-full bg-gold-soft px-2 py-0.5 text-[12px] font-semibold text-gold-text">
                      +{xp} XP
                    </span>
                  ) : null}
                </div>
                {detail ? <div className="mt-0.5 text-sm text-ink-2">{detail}</div> : null}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex shrink-0 gap-2 sm:justify-end">
          {status === 'idle' ? (
            <Button
              size="lg"
              className="flex-1 sm:w-40 sm:flex-none"
              disabled={!canCheck}
              onClick={onCheck}
              shortcut="Enter"
            >
              Check
            </Button>
          ) : status === 'incorrect' ? (
            <>
              <Button
                size="lg"
                variant="secondary"
                className="flex-1 sm:flex-none"
                onClick={onReveal}
              >
                See solution
              </Button>
              <Button
                size="lg"
                variant="amber"
                className="flex-1 sm:w-36 sm:flex-none"
                onClick={onRetry}
                shortcut="Enter"
              >
                Try again
              </Button>
            </>
          ) : (
            <>
              {status === 'correct' && onWhy ? (
                <Button
                  size="lg"
                  variant="secondary"
                  className="flex-1 sm:flex-none"
                  onClick={onWhy}
                  aria-expanded={whyOpen}
                >
                  {whyOpen ? 'Hide' : 'Why?'}
                </Button>
              ) : null}
              <Button
                size="lg"
                className="flex-1 sm:w-40 sm:flex-none"
                onClick={onContinue}
                shortcut="Enter"
              >
                Continue
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function StatusIcon({ status }: { status: FeedbackStatus }) {
  const base = 'mt-0.5 grid size-8 shrink-0 place-items-center rounded-full'
  if (status === 'correct')
    return (
      <span className={cn(base, 'bg-brand text-brand-ink')}>
        <CircleCheck size={18} strokeWidth={2.5} />
      </span>
    )
  if (status === 'incorrect')
    return (
      <span className={cn(base, 'bg-amber text-amber-ink')}>
        <RotateCcw size={16} strokeWidth={2.75} />
      </span>
    )
  return (
    <span className={cn(base, 'bg-raised text-ink-2')}>
      <Lightbulb size={16} strokeWidth={2.5} />
    </span>
  )
}
