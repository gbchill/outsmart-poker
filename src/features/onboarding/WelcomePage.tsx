import { ArrowLeft } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button.tsx'
import { Logo } from '../../components/Logo.tsx'
import { SegmentedProgress } from '../../components/Progress.tsx'
import { UNITS } from '../../curriculum/units.ts'
import { cn } from '../../lib/cn.ts'
import { useProgress } from '../../state/progress.ts'

const LEVELS = [
  {
    id: 'new',
    title: 'New to poker',
    detail: 'Start from the hand rankings.',
    sample: 'A♠ K♠',
    skip: 0,
  },
  {
    id: 'rankings',
    title: 'I know the rankings',
    detail: 'Skip straight to counting outs.',
    sample: '9 outs',
    skip: 1,
  },
  {
    id: 'outs',
    title: 'I can count outs',
    detail: 'Start with odds and the rule of 2 and 4.',
    sample: '× 4',
    skip: 2,
  },
  {
    id: 'pot-odds',
    title: 'I know pot odds',
    detail: 'Jump to call-or-fold decisions.',
    sample: '3 : 1',
    skip: 4,
  },
] as const

const GOALS = [
  { xp: 20, title: 'Casual', detail: 'About one lesson a day' },
  { xp: 50, title: 'Regular', detail: 'Two or three lessons' },
  { xp: 100, title: 'Serious', detail: 'Five lessons or more' },
] as const

export function WelcomePage() {
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const setDailyGoal = useProgress((s) => s.setDailyGoal)
  const setOnboarded = useProgress((s) => s.setOnboarded)
  const testOut = useProgress((s) => s.testOut)
  const [step, setStep] = useState(0)
  const [level, setLevel] = useState<(typeof LEVELS)[number]['id'] | null>(null)
  const [goal, setGoal] = useState<number | null>(50)

  const finish = () => {
    const chosen = LEVELS.find((l) => l.id === level) ?? LEVELS[0]
    const skipped = UNITS.slice(0, chosen.skip).flatMap((u) => u.skills.map((s) => s.id))
    testOut(skipped)
    setDailyGoal(goal ?? 50)
    setOnboarded()
    navigate('/learn', { replace: true })
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-[720px] items-center gap-4 px-4 sm:px-6">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            aria-label="Back"
            className="grid size-9 place-items-center rounded-md text-ink-2 hover:bg-hover hover:text-ink"
          >
            <ArrowLeft size={20} />
          </button>
        ) : (
          <Logo size="sm" />
        )}
        <div className="ml-auto w-28">
          <SegmentedProgress
            total={2}
            done={step + (step === 0 ? (level ? 1 : 0) : goal ? 1 : 0)}
            label="Setup progress"
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[720px] flex-1 px-4 pb-10 pt-6 sm:px-6 sm:pt-12">
        <motion.div
          key={step}
          initial={reduce ? false : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.25 }}
        >
          {step === 0 ? (
            <>
              <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] sm:text-[52px]">
                How comfortable are you with poker math?
              </h1>
              <p className="mt-3 text-[16px] text-ink-2">
                We’ll start you in the right place. You can open any earlier lesson later.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {LEVELS.map((l) => (
                  <OptionCard
                    key={l.id}
                    selected={level === l.id}
                    onSelect={() => setLevel(l.id)}
                    title={l.title}
                    detail={l.detail}
                    sample={l.sample}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] sm:text-[52px]">
                Pick a daily goal.
              </h1>
              <p className="mt-3 text-[16px] text-ink-2">
                Short and regular beats long and rare. Change it any time.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {GOALS.map((g) => (
                  <OptionCard
                    key={g.xp}
                    selected={goal === g.xp}
                    onSelect={() => setGoal(g.xp)}
                    title={g.title}
                    detail={g.detail}
                    sample={`${g.xp} XP`}
                  />
                ))}
              </div>
            </>
          )}
        </motion.div>
      </main>

      <div className="pb-safe border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-[720px] justify-end px-4 py-4 sm:px-6">
          <Button
            size="lg"
            className="w-full sm:w-44"
            disabled={step === 0 ? !level : !goal}
            onClick={() => (step === 0 ? setStep(1) : finish())}
          >
            {step === 0 ? 'Continue' : 'Start learning'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function OptionCard({
  selected,
  onSelect,
  title,
  detail,
  sample,
}: {
  selected: boolean
  onSelect: () => void
  title: string
  detail: string
  sample: string
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'flex flex-col items-start gap-4 rounded-xl border p-5 text-left transition-[border-color,background-color,box-shadow]',
        selected
          ? 'border-brand bg-brand-soft shadow-[0_0_0_1px_var(--c-brand)]'
          : 'border-line bg-surface hover:border-line-strong hover:bg-raised',
      )}
    >
      <span className="num rounded-md border border-line bg-raised px-2.5 py-1 text-[15px] font-semibold text-ink">
        {sample}
      </span>
      <span>
        <span className="block text-[16px] font-semibold text-ink">{title}</span>
        <span className="mt-1 block text-[14px] text-ink-2">{detail}</span>
      </span>
    </button>
  )
}
