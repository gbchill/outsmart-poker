import { Flame, Target, Timer, Trophy } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Button } from '../../components/Button.tsx'
import { ChipDisc, MasteryChips } from '../../components/Chips.tsx'
import { StatRow } from '../../components/Stat.tsx'
import type { Skill } from '../../curriculum/types.ts'
import { useToday } from '../../lib/useToday.ts'
import { PASS_ACCURACY, addDays } from '../../state/progress-logic.ts'
import { useProgress, useStreak } from '../../state/progress.ts'
import { cn } from '../../lib/cn.ts'

export interface LessonSummary {
  xp: number
  accuracy: number
  elapsedMs: number
  perfect: boolean
  missed: number
  levelBefore: number
}

const formatTime = (ms: number) => {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** XP figure that counts up once, for a little moment of reward. */
function useCountUp(target: number, ms = 700) {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(reduce ? target : 0)
  useEffect(() => {
    if (reduce) return
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, ms, reduce])
  return value
}

export function LessonComplete({
  skill,
  summary,
  onContinue,
}: {
  skill: Skill
  summary: LessonSummary
  onContinue: () => void
}) {
  const reduce = useReducedMotion()
  const level = useProgress((s) => s.skills[skill.id]?.level ?? 0)
  const days = useProgress((s) => s.days)
  const streak = useStreak()
  const xp = useCountUp(summary.xp)
  const leveledUp = level > summary.levelBefore

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') onContinue()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onContinue])

  // The last seven days, oldest first, for the streak dots.
  const today = useToday()
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const active = new Set(days.filter((d) => d.lessons > 0).map((d) => d.date))

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center px-6 py-12">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex flex-col items-center text-center"
        >
          <ChipTower />
          <h1 className="mt-6 font-display text-[52px] leading-none tracking-[-0.01em]">
            {summary.perfect ? 'Perfect lesson.' : 'Lesson complete.'}
          </h1>
          <p className="mt-3 text-[15px] text-ink-2">{skill.title}</p>
        </motion.div>

        {leveledUp ? (
          <div className="mt-8 flex items-center justify-between gap-4 rounded-lg border border-gold/40 bg-gold-soft px-4 py-3">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-gold-text">
                Level up
              </p>
              <p className="mt-0.5 text-[15px] font-medium text-ink">
                {skill.title} · level {level}
              </p>
            </div>
            <MasteryChips level={level} size={16} />
          </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-2">
          <StatRow icon={Trophy} label="XP earned" value={`+${xp}`} tone="gold" />
          <StatRow
            icon={Target}
            label="First-try accuracy"
            value={`${Math.round(summary.accuracy * 100)}%`}
            tone="brand"
          />
          <StatRow icon={Timer} label="Time" value={formatTime(summary.elapsedMs)} />
          <StatRow
            icon={Flame}
            label="Streak"
            value={`${streak} ${streak === 1 ? 'day' : 'days'}`}
            tone="gold"
          />
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg border border-line bg-surface px-4 py-3">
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

        {!leveledUp && summary.accuracy < PASS_ACCURACY && level < 5 ? (
          <p className="mt-6 rounded-lg border border-amber/40 bg-amber-soft px-4 py-3 text-[14px] text-ink">
            Get {Math.round(PASS_ACCURACY * 100)}% right on the first try to move toward level{' '}
            {level + 1}. Your XP and streak still count.
          </p>
        ) : null}

        {summary.missed > 0 ? (
          <p className="mt-4 text-center text-sm text-ink-2">
            {summary.missed === 1
              ? '1 missed question was'
              : `${summary.missed} missed questions were`}{' '}
            added to your review queue.
          </p>
        ) : null}
      </main>
      <div className="pb-safe border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-[480px] px-6 py-4">
          <Button size="lg" block onClick={onContinue} shortcut="Enter">
            Continue
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Five chips dropping onto a stack, instead of confetti. */
function ChipTower() {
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
