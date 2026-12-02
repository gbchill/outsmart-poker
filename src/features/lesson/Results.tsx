import { motion, useReducedMotion } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { Button } from '../../components/Button.tsx'
import { ChipDisc } from '../../components/Chips.tsx'
import { cn } from '../../lib/cn.ts'
import { useToday } from '../../lib/useToday.ts'
import { addDays, isActiveDay } from '../../state/progress-logic.ts'
import { useProgress } from '../../state/progress.ts'

/** Five chips dropping onto a stack, instead of confetti. */
export function ChipTower() {
  const reduce = useReducedMotion()
  const colors = ['ink', 'red', 'blue', 'gold', 'green'] as const
  return (
    <div className="relative h-[92px] w-[72px]" aria-hidden>
      {colors.map((color, i) => (
        <motion.div
          key={color}
          className="absolute left-0"
          style={{ bottom: i * 13 }}
          initial={reduce ? false : { y: -90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 + i * 0.09, type: 'spring', stiffness: 520, damping: 28 }}
        >
          <ChipDisc color={color} width={72} />
        </motion.div>
      ))}
    </div>
  )
}

/** The last seven days as streak dots, oldest first. */
export function WeekStrip() {
  const days = useProgress((s) => s.days)
  const today = useToday()
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const active = new Set(days.filter(isActiveDay).map((d) => d.date))
  return (
    <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-4 py-3">
      <span className="text-sm text-ink-2">This week</span>
      <div className="flex gap-1.5">
        {week.map((date) => (
          <span
            key={date}
            title={date}
            className={cn(
              'grid size-7 place-items-center rounded-full text-[11px] font-semibold',
              active.has(date) ? 'bg-gold text-amber-ink' : 'border border-line text-ink-3',
              date === today && !active.has(date) && 'border-ink-3',
            )}
          >
            {new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'narrow' })}
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * The end-of-session screen shared by lessons, reviews and sprints: a chip
 * stack, a serif headline, the stats, and one primary action pinned below.
 */
export function ResultsScreen({
  title,
  subtitle,
  hero,
  children,
  primary,
  secondary,
}: {
  title: string
  subtitle?: ReactNode
  /** Replaces the chip stack (e.g. a big score). */
  hero?: ReactNode
  children: ReactNode
  primary: { label: string; onClick: () => void }
  secondary?: { label: string; onClick: () => void }
}) {
  const reduce = useReducedMotion()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (e.key === 'Enter' && target?.tagName !== 'BUTTON') primary.onClick()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [primary])

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center px-6 py-12">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex flex-col items-center text-center"
        >
          {hero ?? <ChipTower />}
          <h1 className="mt-6 font-display text-[52px] leading-none tracking-[-0.01em]">{title}</h1>
          {subtitle ? <p className="mt-3 text-[15px] text-ink-2">{subtitle}</p> : null}
        </motion.div>
        {children}
      </main>
      <div className="pb-safe border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-[480px] flex-col gap-2 px-6 py-4 sm:flex-row-reverse">
          <Button size="lg" block onClick={primary.onClick} shortcut="Enter">
            {primary.label}
          </Button>
          {secondary ? (
            <Button size="lg" variant="ghost" block onClick={secondary.onClick}>
              {secondary.label}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
