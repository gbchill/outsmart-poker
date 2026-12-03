import { BookOpen, Calculator, Flame, RotateCcw } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { Button } from '../../components/Button.tsx'
import { ChipNode, MasteryChips } from '../../components/Chips.tsx'
import { ProgressRing, SegmentedProgress } from '../../components/Progress.tsx'
import { LESSON_LENGTH, skillStatuses, type NodeStatus } from '../../curriculum/lesson.ts'
import type { Skill, Unit } from '../../curriculum/types.ts'
import { ALL_SKILLS, UNITS } from '../../curriculum/units.ts'
import { cn } from '../../lib/cn.ts'
import { useToday } from '../../lib/useToday.ts'
import {
  addDays,
  dueReviews,
  isActiveDay,
  levelProgress,
  xpToday,
} from '../../state/progress-logic.ts'
import { useProgress, useStreak } from '../../state/progress.ts'
import { usePruneUnplayableReviews } from '../practice/review.ts'

const ROW = 132
const TRAIL_WIDTH = 320
const OFFSETS = [0, 64, 92, 64, 0, -64, -92, -64]

export function LearnPage() {
  usePruneUnplayableReviews()
  const onboarded = useProgress((s) => s.onboarded)
  const skills = useProgress((s) => s.skills)
  if (!onboarded) return <Navigate to="/welcome" replace />
  const statuses = skillStatuses(skills)
  // Index of each unit's first skill in the whole course (keeps the zigzag continuous).
  const starts = UNITS.map((_, i) => UNITS.slice(0, i).reduce((n, u) => n + u.skills.length, 0))
  return (
    <div className="mx-auto flex w-full max-w-[1120px] gap-10 px-4 py-6 sm:px-6 lg:py-10">
      <div className="min-w-0 flex-1">
        <div className="mx-auto max-w-[640px]">
          <CompactStats />
          {UNITS.map((unit, u) => (
            <UnitSection
              key={unit.id}
              unit={unit}
              number={u + 1}
              startIndex={starts[u]!}
              statuses={statuses}
            />
          ))}
          <p className="mt-4 pb-8 text-center text-sm text-ink-3">
            That’s the whole course: {UNITS.length} units, {ALL_SKILLS.length} skills. Practice
            keeps them sharp.
          </p>
        </div>
      </div>
      <aside className="hidden w-[300px] shrink-0 xl:block">
        <div className="sticky top-10 flex flex-col gap-4">
          <StreakCard />
          <GoalCard />
          <ReviewCard />
          <ToolsCard />
        </div>
      </aside>
    </div>
  )
}

function UnitSection({
  unit,
  number,
  startIndex,
  statuses,
}: {
  unit: Unit
  number: number
  startIndex: number
  statuses: Record<string, NodeStatus>
}) {
  const skills = useProgress((s) => s.skills)
  const done = unit.skills.filter((s) => (skills[s.id]?.level ?? 0) >= 1).length
  const locked = unit.skills.every((s) => statuses[s.id] === 'locked')
  const points = unit.skills.map((_, i) => ({
    x: TRAIL_WIDTH / 2 + OFFSETS[(startIndex + i) % OFFSETS.length]!,
    y: i * ROW + 44,
  }))
  const reachedUpTo = unit.skills.findLastIndex((s) => statuses[s.id] !== 'locked')

  return (
    <section className="mb-6" aria-labelledby={`unit-${unit.id}`}>
      <header
        className={cn(
          'rounded-xl border p-5',
          locked ? 'border-line bg-surface/60' : 'border-line bg-surface',
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">
              Unit {number}
            </p>
            <h2
              id={`unit-${unit.id}`}
              className="mt-1 text-[22px] font-semibold tracking-[-0.015em]"
            >
              {unit.title}
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{unit.description}</p>
          </div>
          <span className="num shrink-0 rounded-full border border-line px-2.5 py-1 text-[12px] text-ink-2">
            {done}/{unit.skills.length}
          </span>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-700"
            style={{ width: `${(done / unit.skills.length) * 100}%` }}
          />
        </div>
      </header>

      <div
        className="relative mx-auto mt-6"
        style={{ width: TRAIL_WIDTH, height: unit.skills.length * ROW }}
      >
        <svg
          className="absolute inset-0"
          width={TRAIL_WIDTH}
          height={unit.skills.length * ROW}
          aria-hidden
        >
          {points.slice(1).map((p, i) => {
            const a = points[i]!
            const d = `M ${a.x} ${a.y + 46} C ${a.x} ${a.y + ROW / 2 + 10}, ${p.x} ${p.y - ROW / 2 - 10}, ${p.x} ${p.y - 46}`
            return (
              <path
                key={i}
                d={d}
                fill="none"
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray="1 9"
                className={i + 1 <= reachedUpTo ? 'stroke-brand/70' : 'stroke-line-strong'}
              />
            )
          })}
        </svg>
        {unit.skills.map((skill, i) => (
          <SkillNode
            key={skill.id}
            skill={skill}
            status={statuses[skill.id]!}
            x={points[i]!.x}
            y={points[i]!.y}
          />
        ))}
      </div>
    </section>
  )
}

function SkillNode({
  skill,
  status,
  x,
  y,
}: {
  skill: Skill
  status: NodeStatus
  x: number
  y: number
}) {
  const [open, setOpen] = useState(false)
  const level = useProgress((s) => s.skills[skill.id]?.level ?? 0)
  const progress = levelProgress(useProgress((s) => s.skills[skill.id]))
  const navigate = useNavigate()
  const index = ALL_SKILLS.findIndex((s) => s.id === skill.id)
  const previous = index > 0 ? ALL_SKILLS[index - 1] : undefined

  // Labels sit beside the chip, on the side with more room, and only as wide
  // as that side allows, so a centred node's label never runs off a phone.
  const labelLeft = x > TRAIL_WIDTH / 2
  const labelWidth = Math.min(168, (labelLeft ? x : TRAIL_WIDTH - x) - 52 + 8)
  return (
    <div className="absolute" style={{ left: x - 36, top: y - 40 }}>
      {status === 'current' ? (
        <span className="absolute -top-7 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-brand-ink shadow-card">
          Up next
        </span>
      ) : null}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <ChipNode
            state={status}
            level={level}
            label={`${skill.title}, ${statusLabel(status, level)}`}
            selected={open}
          />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            side="bottom"
            sideOffset={14}
            collisionPadding={16}
            className="z-30 w-[300px] rounded-xl border border-line bg-surface p-5 shadow-pop outline-none data-[state=open]:animate-[fade-in_120ms_ease-out]"
          >
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">
              {status === 'locked' ? 'Locked' : level >= 5 ? 'Mastered' : `Level ${level} of 5`}
            </p>
            <h3 className="mt-1 text-[18px] font-semibold tracking-tight">{skill.title}</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{skill.summary}</p>
            {status === 'locked' ? (
              <p className="mt-4 rounded-md bg-raised px-3 py-2 text-[13px] text-ink-2">
                Finish a lesson of <span className="font-medium text-ink">{previous?.title}</span>{' '}
                to unlock this.
              </p>
            ) : (
              <>
                <div className="mt-4 flex items-center justify-between text-[13px] text-ink-2">
                  <MasteryChips level={level} size={14} />
                  <span className="num">{LESSON_LENGTH} questions · ~3 min</span>
                </div>
                {progress && level > 0 ? (
                  <div className="mt-3 flex items-center justify-between gap-3 text-[13px] text-ink-2">
                    <span className="num whitespace-nowrap">
                      {progress.done} of {progress.needed} lessons to level {progress.level + 1}
                    </span>
                    <div className="w-12 shrink-0">
                      <SegmentedProgress
                        total={progress.needed}
                        done={progress.done}
                        thin
                        label={`Lessons toward level ${progress.level + 1}`}
                      />
                    </div>
                  </div>
                ) : null}
                <div className="mt-4 flex flex-col gap-2">
                  <Button block onClick={() => navigate(`/lesson/${skill.id}`)}>
                    {level === 0 ? 'Start lesson' : level >= 5 ? 'Practice' : 'Next lesson'}
                  </Button>
                  {level > 0 ? (
                    <Button
                      block
                      variant="ghost"
                      onClick={() => navigate(`/lesson/${skill.id}?concept=1`)}
                    >
                      <BookOpen size={16} />
                      Review the concept
                    </Button>
                  ) : null}
                </div>
              </>
            )}
            <Popover.Arrow className="fill-surface" width={14} height={7} />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <div
        className={cn('absolute top-[22px]', labelLeft ? 'right-[88px] text-right' : 'left-[88px]')}
        style={{ width: labelWidth }}
      >
        <p
          className={cn(
            'text-[15px] font-medium leading-tight',
            status === 'locked' ? 'text-ink-3' : 'text-ink',
          )}
        >
          {skill.title}
        </p>
        {level > 0 ? (
          <MasteryChips
            level={level}
            size={10}
            className={cn('mt-1.5', labelLeft && 'justify-end')}
          />
        ) : (
          <p className="mt-1 text-[12px] text-ink-3">
            {status === 'locked' ? 'Locked' : 'Not started'}
          </p>
        )}
      </div>
    </div>
  )
}

function statusLabel(status: NodeStatus, level: number): string {
  if (status === 'locked') return 'locked'
  if (status === 'mastered') return 'mastered'
  if (level > 0) return `level ${level} of 5`
  return status === 'current' ? 'up next' : 'not started'
}

/* ---------- Right rail ---------- */

function RailCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-xl border border-line bg-surface p-5', className)}>{children}</div>
  )
}

function StreakCard() {
  const streak = useStreak()
  const best = useProgress((s) => s.streak.best)
  const days = useProgress((s) => s.days)
  const today = useToday()
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const active = new Set(days.filter(isActiveDay).map((d) => d.date))
  return (
    <RailCard>
      <div className="flex items-center justify-between">
        <div>
          <p className="font-display text-[44px] leading-none">{streak}</p>
          <p className="mt-1 text-[14px] text-ink-2">
            day streak{best > streak ? ` · best ${best}` : ''}
          </p>
        </div>
        <Flame
          size={36}
          className={streak > 0 ? 'text-gold' : 'text-ink-3'}
          fill={streak > 0 ? 'currentColor' : 'none'}
          strokeWidth={1.5}
        />
      </div>
      <div className="mt-4 flex justify-between">
        {week.map((date) => (
          <span
            key={date}
            className={cn(
              'grid size-8 place-items-center rounded-full text-[11px] font-semibold',
              active.has(date) ? 'bg-gold text-amber-ink' : 'border border-line text-ink-3',
            )}
          >
            {new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'narrow' })}
          </span>
        ))}
      </div>
    </RailCard>
  )
}

function GoalCard() {
  const goal = useProgress((s) => s.dailyGoal)
  const today = useToday()
  const xp = useProgress((s) => xpToday(s, today))
  const met = xp >= goal
  return (
    <RailCard className="flex items-center gap-4">
      <ProgressRing
        value={xp / goal}
        size={60}
        tone={met ? 'gold' : 'brand'}
        label={`${xp} of ${goal} XP today`}
      >
        <span className="num text-[13px] font-semibold">
          {Math.min(100, Math.round((xp / goal) * 100))}%
        </span>
      </ProgressRing>
      <div>
        <p className="text-[15px] font-semibold">{met ? 'Daily goal met' : 'Daily goal'}</p>
        <p className="num mt-0.5 text-[14px] text-ink-2">
          {xp} / {goal} XP today
        </p>
      </div>
    </RailCard>
  )
}

function ReviewCard() {
  const today = useToday()
  const due = useProgress((s) => dueReviews(s, today).length)
  const queued = useProgress((s) => s.review.length)
  return (
    <RailCard>
      <div className="flex items-center gap-2">
        <RotateCcw size={16} className="text-amber-text" />
        <p className="text-[15px] font-semibold">Mistakes to review</p>
      </div>
      <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
        {queued === 0
          ? 'Questions you miss come back here, spaced out over the next few days.'
          : due > 0
            ? `${due} ${due === 1 ? 'question is' : 'questions are'} ready for review.`
            : `${queued} queued. The first ones come back tomorrow.`}
      </p>
      {due > 0 ? (
        <Button asChild variant="secondary" size="sm" className="mt-3">
          <Link to="/practice/review">Review now</Link>
        </Button>
      ) : null}
    </RailCard>
  )
}

function ToolsCard() {
  return (
    <Link
      to="/tools"
      className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-5 transition-colors hover:border-line-strong hover:bg-raised"
    >
      <span className="grid size-10 place-items-center rounded-lg bg-raised text-ink-2 group-hover:text-ink">
        <Calculator size={20} />
      </span>
      <div>
        <p className="text-[15px] font-semibold">Odds calculators</p>
        <p className="text-[13px] text-ink-2">Equity, pot odds and outs for any hand.</p>
      </div>
    </Link>
  )
}

/** Mobile and tablet: the rail's key numbers above the path. */
function CompactStats() {
  const goal = useProgress((s) => s.dailyGoal)
  const today = useToday()
  const xp = useProgress((s) => xpToday(s, today))
  const streak = useStreak()
  return (
    <div className="mb-6 flex items-center gap-4 rounded-xl border border-line bg-surface p-4 xl:hidden">
      <ProgressRing
        value={xp / goal}
        size={48}
        stroke={5}
        tone={xp >= goal ? 'gold' : 'brand'}
        label={`${xp} of ${goal} XP today`}
      >
        <span className="num text-[11px] font-semibold">
          {Math.min(100, Math.round((xp / goal) * 100))}%
        </span>
      </ProgressRing>
      <div className="flex-1">
        <p className="text-[15px] font-semibold">Daily goal</p>
        <p className="num text-[13px] text-ink-2">
          {xp} / {goal} XP
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        <Flame
          size={20}
          className={streak > 0 ? 'text-gold' : 'text-ink-3'}
          fill={streak > 0 ? 'currentColor' : 'none'}
        />
        <span className="num text-[15px] font-semibold">{streak}</span>
      </div>
    </div>
  )
}
