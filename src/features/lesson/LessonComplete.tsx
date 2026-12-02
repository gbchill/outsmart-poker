import { Flame, Target, Timer, Trophy } from 'lucide-react'
import { MasteryChips } from '../../components/Chips.tsx'
import { StatRow } from '../../components/Stat.tsx'
import type { Skill } from '../../curriculum/types.ts'
import { PASS_ACCURACY } from '../../state/progress-logic.ts'
import { useProgress, useStreak } from '../../state/progress.ts'
import { formatDuration } from '../../lib/format.ts'
import { useCountUp } from '../../lib/useCountUp.ts'
import { ResultsScreen, WeekStrip } from './Results.tsx'

export interface LessonSummary {
  xp: number
  accuracy: number
  elapsedMs: number
  perfect: boolean
  missed: number
  levelBefore: number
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
  const level = useProgress((s) => s.skills[skill.id]?.level ?? 0)
  const streak = useStreak()
  const xp = useCountUp(summary.xp)
  const leveledUp = level > summary.levelBefore

  return (
    <ResultsScreen
      title={summary.perfect ? 'Perfect lesson.' : 'Lesson complete.'}
      subtitle={skill.title}
      primary={{ label: 'Continue', onClick: onContinue }}
    >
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
        <StatRow icon={Timer} label="Time" value={formatDuration(summary.elapsedMs)} />
        <StatRow
          icon={Flame}
          label="Streak"
          value={`${streak} ${streak === 1 ? 'day' : 'days'}`}
          tone="gold"
        />
      </div>

      <div className="mt-4">
        <WeekStrip />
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
    </ResultsScreen>
  )
}
