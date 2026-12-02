import { ArrowRight, Flame, Settings } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Page } from '../../app/AppShell.tsx'
import { Button } from '../../components/Button.tsx'
import { MasteryChips } from '../../components/Chips.tsx'
import { ActivityCalendar } from '../../components/ActivityCalendar.tsx'
import { Segmented } from '../../components/Segmented.tsx'
import { StatTile } from '../../components/Stat.tsx'
import { XpChart, XpTable } from '../../components/XpChart.tsx'
import { UNITS } from '../../curriculum/units.ts'
import { cn } from '../../lib/cn.ts'
import { formatInt } from '../../lib/format.ts'
import { useToday } from '../../lib/useToday.ts'
import { accuracy, isActiveDay } from '../../state/progress-logic.ts'
import { useProgress, useStreak } from '../../state/progress.ts'
import { profileTotals, recentDays } from './stats.ts'

const pctText = (v: number) => `${Math.round(v * 100)}%`

export function ProfilePage() {
  const data = useProgress((s) => s)
  const totals = profileTotals(data)
  const isNew = totals.xp === 0 && totals.started === 0

  return (
    <Page width="lg">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Profile</h1>
          <p className="mt-1 text-[15px] text-ink-2">
            Your streak, XP and accuracy. Stored only in this browser.
          </p>
        </div>
        <Button asChild variant="secondary" className="shrink-0">
          <Link to="/profile/settings" aria-label="Settings">
            <Settings size={16} />
            <span className="hidden sm:inline">Settings</span>
          </Link>
        </Button>
      </div>
      <div className="flex flex-col gap-6">
        {isNew ? <NewUserCard /> : null}

        <div className="order-2 grid grid-cols-2 gap-3 lg:order-1 lg:grid-cols-4">
          <StatTile
            label="Total XP"
            value={formatInt(totals.xp)}
            hint={`${totals.activeDays} active ${totals.activeDays === 1 ? 'day' : 'days'}`}
          />
          <StatTile label="Lessons" value={formatInt(totals.lessons)} hint="completed" />
          <StatTile
            label="First-try accuracy"
            value={totals.accuracy === null ? '—' : pctText(totals.accuracy)}
            hint="across every lesson"
          />
          <StatTile
            label="Skills mastered"
            value={`${totals.mastered}/${totals.skills}`}
            hint={`${totals.started} started`}
          />
        </div>

        <div className="order-1 grid gap-6 lg:order-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <StreakCard />
          <XpCard />
        </div>

        <div className="order-3">
          <SkillsCard />
        </div>
      </div>
    </Page>
  )
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border border-line bg-surface p-5 sm:p-6', className)}>
      {children}
    </section>
  )
}

function NewUserCard() {
  return (
    <Card className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-display text-[30px] leading-tight">Your profile starts here.</h2>
        <p className="mt-1 text-[15px] text-ink-2">
          Finish a lesson and your XP, streak and accuracy show up below.
        </p>
      </div>
      <Button asChild size="lg">
        <Link to="/learn">
          Start your first lesson
          <ArrowRight size={16} />
        </Link>
      </Button>
    </Card>
  )
}

function StreakCard() {
  const streak = useStreak()
  const best = useProgress((s) => s.streak.best)
  const days = useProgress((s) => s.days)
  const today = useToday()
  const active = new Set(days.filter(isActiveDay).map((d) => d.date))
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-display text-[56px] leading-none">{streak}</p>
          <p className="mt-1.5 text-[15px] text-ink-2">
            day streak
            {best > 0 ? (
              <>
                {' · '}best <span className="num text-ink">{best}</span>
              </>
            ) : null}
          </p>
        </div>
        <Flame
          size={40}
          strokeWidth={1.5}
          className={streak > 0 ? 'text-gold' : 'text-ink-3'}
          fill={streak > 0 ? 'currentColor' : 'none'}
          aria-hidden
        />
      </div>
      <ActivityCalendar active={active} today={today} className="mt-5" />
    </Card>
  )
}

function XpCard() {
  const days = useProgress((s) => s.days)
  const goal = useProgress((s) => s.dailyGoal)
  const today = useToday()
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const data = recentDays(days, goal, today)
  const total = data.reduce((s, d) => s + d.xp, 0)
  const met = data.filter((d) => d.goalMet).length
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">XP, last 14 days</h2>
          <p className="mt-1 text-[14px] text-ink-2">
            <span className="num text-[22px] font-semibold text-ink">{formatInt(total)}</span> XP
            {' · '}goal met on <span className="num text-ink">{met}</span> of 14 days
          </p>
        </div>
        <Segmented
          label="Show as"
          value={view}
          onChange={setView}
          options={[
            { value: 'chart', label: 'Chart' },
            { value: 'table', label: 'Table' },
          ]}
        />
      </div>
      <div className="mt-5">
        {view === 'chart' ? (
          total > 0 ? (
            <XpChart data={data} goal={goal} />
          ) : (
            <div className="grid h-[214px] place-items-center rounded-lg border border-dashed border-line-strong px-6 text-center text-[14px] text-ink-2">
              No XP in the last two weeks yet. Each lesson, review or sprint adds a bar here.
            </div>
          )
        ) : (
          <XpTable data={data} goal={goal} />
        )}
      </div>
    </Card>
  )
}

function SkillsCard() {
  const skills = useProgress((s) => s.skills)
  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Skills</h2>
        <p className="text-[13px] text-ink-2">First-try accuracy in lessons</p>
      </div>
      <div className="mt-4 grid gap-x-10 gap-y-6 lg:grid-cols-2">
        {UNITS.map((unit, u) => {
          const done = unit.skills.filter((s) => (skills[s.id]?.level ?? 0) >= 1).length
          return (
            <section key={unit.id} aria-labelledby={`skills-${unit.id}`}>
              <div className="flex items-baseline justify-between border-b border-line pb-2">
                <h3
                  id={`skills-${unit.id}`}
                  className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3"
                >
                  {u + 1} · {unit.title}
                </h3>
                <span className="num text-[12px] text-ink-3">
                  {done}/{unit.skills.length}
                </span>
              </div>
              <ul>
                {unit.skills.map((skill) => {
                  const p = skills[skill.id]
                  const acc = accuracy(p)
                  return (
                    <li key={skill.id} className="py-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={cn(
                            'min-w-0 truncate text-[14px]',
                            acc === null ? 'text-ink-2' : 'text-ink',
                          )}
                        >
                          {skill.title}
                        </span>
                        {acc === null ? (
                          <span className="shrink-0 text-[12px] text-ink-3">Not started</span>
                        ) : (
                          <span className="num shrink-0 text-[13px] font-semibold">
                            {pctText(acc)}
                          </span>
                        )}
                      </div>
                      {acc !== null ? (
                        <div className="mt-1.5 flex items-center gap-3">
                          <div
                            className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand-soft"
                            role="meter"
                            aria-label={`${skill.title} accuracy`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(acc * 100)}
                          >
                            <div
                              className="h-full rounded-full bg-brand"
                              style={{ width: `${Math.max(2, acc * 100)}%` }}
                            />
                          </div>
                          <MasteryChips level={p?.level ?? 0} size={10} />
                          <span className="num w-14 shrink-0 text-right text-[11px] text-ink-3">
                            {p!.attempts} ans.
                          </span>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </Card>
  )
}
