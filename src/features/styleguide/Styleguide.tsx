import { Flame, Target, Timer, Trophy } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ThemeToggle } from '../../app/AppShell.tsx'
import { Button, Kbd } from '../../components/Button.tsx'
import { CardPicker } from '../../components/CardPicker.tsx'
import {
  ChipGlyph,
  ChipNode,
  ChipStack,
  MasteryChips,
  type NodeState,
} from '../../components/Chips.tsx'
import { Choice } from '../../components/Choice.tsx'
import { ActivityCalendar } from '../../components/ActivityCalendar.tsx'
import { ComboMatrix } from '../../components/ComboMatrix.tsx'
import { GridCard } from '../../components/GridCard.tsx'
import { HandRankingsList } from '../../components/HandRankings.tsx'
import { SeatStrip } from '../../components/SeatStrip.tsx'
import { StackSlider } from '../../components/StackSlider.tsx'
import { chartGrid } from '../../curriculum/generators/pushfold.ts'
import { Switch } from '../../components/Switch.tsx'
import { ThemePicker } from '../../components/ThemePreview.tsx'
import { XpChart, XpTable } from '../../components/XpChart.tsx'
import { toast } from '../../state/toasts.ts'
import { FeedbackBar, type FeedbackStatus } from '../../components/FeedbackBar.tsx'
import { FeltTable } from '../../components/FeltTable.tsx'
import { Logo } from '../../components/Logo.tsx'
import { NumberPad } from '../../components/NumberPad.tsx'
import { CardBack, CardSlot, PlayingCard } from '../../components/PlayingCard.tsx'
import { ProgressRing, SegmentedProgress } from '../../components/Progress.tsx'
import { StatRow, StatTile } from '../../components/Stat.tsx'
import { parseCard, parseCards, type Card } from '../../engine/cards.ts'
import { formatRatio } from '../../lib/format.ts'
import { useSettings } from '../../state/settings.ts'

const TOKENS: [string, string][] = [
  ['bg', 'bg-bg'],
  ['surface', 'bg-surface'],
  ['raised', 'bg-raised'],
  ['line', 'bg-line'],
  ['ink', 'bg-ink'],
  ['ink-2', 'bg-ink-2'],
  ['ink-3', 'bg-ink-3'],
  ['brand', 'bg-brand'],
  ['brand-soft', 'bg-brand-soft'],
  ['amber', 'bg-amber'],
  ['amber-soft', 'bg-amber-soft'],
  ['gold', 'bg-gold'],
  ['red', 'bg-red'],
  ['felt', 'bg-felt'],
  ['card', 'bg-card'],
]
const SERIES = [
  'bg-series-1',
  'bg-series-2',
  'bg-series-3',
  'bg-series-4',
  'bg-series-5',
  'bg-series-6',
]
const SEQ = ['bg-seq-1', 'bg-seq-2', 'bg-seq-3', 'bg-seq-4', 'bg-seq-5']

// Two weeks of made-up activity, only for showing the chart states here.
const SAMPLE_XP = [40, 65, 0, 90, 55, 25, 0, 0, 70, 45, 60, 35, 80, 20]
const SAMPLE_DAYS = SAMPLE_XP.map((xp, i) => {
  const d = new Date(Date.UTC(2026, 10, 18 + i))
  return { date: d.toISOString().slice(0, 10), xp, goalMet: xp >= 50 }
})
const SAMPLE_ACTIVE = new Set(SAMPLE_DAYS.filter((d) => d.xp > 0).map((d) => d.date))

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-10">
      <h2 className="mb-6 text-[13px] font-semibold uppercase tracking-[0.1em] text-ink-3">
        {title}
      </h2>
      {children}
    </section>
  )
}

export default function Styleguide() {
  const fourColor = useSettings((s) => s.fourColorDeck)
  const setFourColor = useSettings((s) => s.setFourColorDeck)
  const [stack, setStack] = useState(10)
  const theme = useSettings((s) => s.theme)
  const setTheme = useSettings((s) => s.setTheme)
  const [picked, setPicked] = useState<Card[]>(parseCards('Ah 9h 3h'))
  const [status, setStatus] = useState<FeedbackStatus>('idle')
  const [pad, setPad] = useState('')
  const toggle = (c: Card) =>
    setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]))
  const outs = parseCards('2h 3h 4h 5h 6h 8h 9h Th Jh')

  return (
    <div className="mx-auto max-w-[1100px] px-6 pb-40 pt-10">
      <header className="flex items-center justify-between">
        <div>
          <Logo size="lg" />
          <p className="mt-3 text-ink-2">
            Design system: every component, every state, both themes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-ink-2">
            <input
              type="checkbox"
              checked={fourColor}
              onChange={(e) => setFourColor(e.target.checked)}
            />
            Four-color deck
          </label>
          <ThemeToggle />
        </div>
      </header>

      <Section title="Color">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {TOKENS.map(([name, cls]) => (
            <div key={name} className="overflow-hidden rounded-md border border-line">
              <div className={`h-14 ${cls}`} />
              <p className="num px-2 py-1.5 text-[12px] text-ink-2">{name}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-8">
          <div>
            <p className="mb-2 text-sm text-ink-2">Chart series (validated)</p>
            <div className="flex gap-1">
              {SERIES.map((c) => (
                <span key={c} className={`h-8 w-10 rounded-xs ${c}`} />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm text-ink-2">Magnitude ramp (validated)</p>
            <div className="flex gap-1">
              {SEQ.map((c) => (
                <span key={c} className={`h-8 w-10 rounded-xs ${c}`} />
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section title="Type">
        <p className="font-display text-[56px] leading-none tracking-[-0.01em]">
          The math behind every call.
        </p>
        <p className="font-display mt-2 text-[40px] italic leading-none text-brand-text">
          Lesson complete.
        </p>
        <h1 className="mt-6 text-[28px] font-semibold tracking-[-0.02em]">
          Page title · Geist 600
        </h1>
        <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-2">
          Body copy in Geist. You have a flush draw on the flop: nine hearts are still in the deck,
          so you hit on the turn about one time in five.
        </p>
        <p className="num mt-4 text-[40px] font-semibold tracking-tight">25.0% · 3 : 1 · $1,250</p>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" shortcut="Enter">
            Check
          </Button>
          <Button size="lg" variant="secondary">
            See solution
          </Button>
          <Button size="lg" variant="amber">
            Try again
          </Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Reset progress</Button>
          <Button disabled>Disabled</Button>
          <Kbd>1</Kbd>
        </div>
      </Section>

      <Section title="Cards">
        <div className="flex flex-wrap items-end gap-3">
          {parseCards('As Kh Qd Jc Th 9s').map((c) => (
            <PlayingCard key={c} card={c} size="lg" />
          ))}
          <CardBack size="lg" />
        </div>
        <div className="mt-6 flex flex-wrap items-end gap-3 rounded-lg bg-felt p-4">
          <PlayingCard card={parseCard('Ah')} size="md" state="highlight" />
          <PlayingCard card={parseCard('Kd')} size="md" state="dim" />
          <PlayingCard card={parseCard('7c')} size="md" state="win" />
          <PlayingCard card={parseCard('2s')} size="sm" />
          <PlayingCard card={parseCard('Ts')} size="xs" />
          <CardSlot size="md" />
          <CardBack size="sm" />
        </div>
      </Section>

      <Section title="Hand rankings">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,390px)_minmax(0,1fr)]">
          <div className="rounded-xl border border-line bg-surface px-5">
            <HandRankingsList />
          </div>
          <div className="rounded-xl border border-line bg-surface px-6">
            <HandRankingsList density="detailed" />
          </div>
        </div>
      </Section>

      <Section title="Chips">
        <div className="flex flex-wrap items-end gap-8">
          {(['locked', 'available', 'current', 'completed', 'mastered'] as NodeState[]).map((s) => (
            <div key={s} className="flex flex-col items-center gap-3">
              <ChipNode state={s} level={3} label={s} />
              <span className="text-[12px] text-ink-3">{s}</span>
            </div>
          ))}
          <div className="flex items-end gap-4">
            <ChipStack count={1} size={24} />
            <ChipStack count={3} size={24} />
            <ChipStack count={5} size={24} />
            <ChipGlyph size={28} color="gold" />
            <ChipGlyph size={28} color="red" />
            <ChipGlyph size={28} color="blue" />
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-6">
          {[0, 2, 4, 5].map((l) => (
            <MasteryChips key={l} level={l} />
          ))}
        </div>
      </Section>

      <Section title="Felt table">
        <div className="grid gap-6 lg:grid-cols-2">
          <FeltTable
            hero={parseCards('Ah Kh')}
            board={parseCards('Qh 7h 2c')}
            villain="hidden"
            pot={100}
            villainBet={50}
          />
          <FeltTable
            hero={parseCards('Ah Kh')}
            board={parseCards('7h 2h 9c')}
            villain={parseCards('7s 7d')}
            villainLabel="Villain · set"
            highlight={parseCards('Ah Kh 7h 2h')}
            compact
          />
        </div>
      </Section>

      <Section title="Progress">
        <div className="flex flex-wrap items-center gap-10">
          <div className="w-80">
            <SegmentedProgress total={10} done={4} />
          </div>
          <div className="w-48">
            <SegmentedProgress total={2} done={1} thin label="Lessons toward level 2" />
          </div>
          <ProgressRing value={0.62} label="31 of 50 XP">
            <span className="num text-[13px] font-semibold">31</span>
          </ProgressRing>
          <ProgressRing value={1} tone="gold" label="Goal met">
            <Flame size={20} className="text-gold" fill="currentColor" />
          </ProgressRing>
        </div>
      </Section>

      <Section title="Answers">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Choice index={1}>Call: you have the odds</Choice>
            <Choice index={2} state="selected">
              Fold: the price is too high
            </Choice>
            <Choice index={3} state="correct">
              25%
            </Choice>
            <Choice index={4} state="incorrect">
              33%
            </Choice>
            <Choice index={5} state="muted">
              40%
            </Choice>
          </div>
          <div>
            <div className="mb-3 flex h-16 items-center justify-end rounded-md border border-line bg-surface px-4">
              <span className="num text-[32px] font-semibold">
                {pad || <span className="text-ink-3">0</span>}
              </span>
            </div>
            <NumberPad
              onKey={(k) => setPad((p) => (k === 'back' ? p.slice(0, -1) : (p + k).slice(0, 8)))}
            />
            <p className="mb-2 mt-4 text-sm text-ink-2">Signed answers (EV in dollars):</p>
            <NumberPad
              allow={['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '-']}
              onKey={(k) =>
                setPad((p) =>
                  k === 'back'
                    ? p.slice(0, -1)
                    : k === '-'
                      ? p.startsWith('-')
                        ? p.slice(1)
                        : `-${p}`
                      : (p + k).slice(0, 8),
                )
              }
            />
          </div>
        </div>
      </Section>

      <Section title="Charts">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-5">
            <XpChart data={SAMPLE_DAYS} goal={50} />
          </div>
          <div className="rounded-xl border border-line bg-surface p-5">
            <ActivityCalendar active={SAMPLE_ACTIVE} today="2026-12-01" />
          </div>
          <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-2">
            <XpTable data={SAMPLE_DAYS.slice(-5)} goal={50} />
          </div>
        </div>
      </Section>

      <Section title="Settings controls">
        <div className="grid gap-6 lg:grid-cols-2">
          <ThemePicker value={theme} onChange={setTheme} />
          <div className="flex flex-wrap items-center gap-4">
            <Switch checked={fourColor} onCheckedChange={setFourColor} label="Four-colour deck" />
            <Switch checked={false} onCheckedChange={() => {}} label="Off example" />
            <Button
              variant="secondary"
              onClick={() =>
                toast({
                  tone: 'success',
                  title: 'Progress exported',
                  detail: 'outsmart-progress-2026-12-01.json',
                })
              }
            >
              Success toast
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                toast({
                  tone: 'info',
                  title: 'A new version of Outsmart is ready',
                  action: { label: 'Reload', onClick: () => {} },
                  duration: Infinity,
                })
              }
            >
              Update toast
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Preflop">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <SeatStrip seat="UTG" />
            <SeatStrip seat="CO" />
            <SeatStrip seat="BTN" />
            <StackSlider
              value={stack}
              onChange={setStack}
              min={1}
              max={25}
              stops={[5, 10, 15, 20, 25]}
              label="Stack"
              format={(v) => `${v}bb`}
            />
          </div>
          <GridCard grid={chartGrid('push', stack, 'K7o')} />
        </div>
      </Section>

      <Section title="Combo grid">
        <div className="grid gap-4 lg:grid-cols-3">
          <ComboMatrix high={12} low={11} dead={[]} />
          <ComboMatrix high={12} low={11} dead={parseCards('As 7d 2c Kh')} />
          <ComboMatrix high={12} low={12} dead={parseCards('Ad Qc')} />
          <ComboMatrix high={9} low={8} kind="suited" dead={parseCards('Jh 4c 8d')} />
          <ComboMatrix high={9} low={8} kind="offsuit" dead={parseCards('Jh 4c 8d')} />
        </div>
      </Section>

      <Section title="Card picker">
        <CardPicker selected={picked} dead={parseCards('Ah Kh Qh 7h 2c')} onToggle={toggle} />
        <p className="mt-4 text-sm text-ink-2">After checking:</p>
        <CardPicker
          className="mt-2"
          selected={picked}
          dead={parseCards('Ah Kh Qh 7h 2c')}
          readOnly
          marked={{
            correct: outs.filter((c) => picked.includes(c)),
            missed: outs.filter((c) => !picked.includes(c)),
            wrong: picked.filter((c) => !outs.includes(c)),
          }}
        />
      </Section>

      <Section title="Stats">
        <div className="grid gap-3 sm:grid-cols-2">
          <StatRow icon={Trophy} label="XP earned" value="+120" tone="gold" />
          <StatRow icon={Target} label="Accuracy" value="92%" tone="brand" />
          <StatRow icon={Timer} label="Time" value="3:41" />
          <StatRow icon={Flame} label="Streak" value="6 days" tone="gold" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label="Required equity" value="25.0%" hint="Call $50 to win $150" />
          <StatTile label="Pot odds" value={formatRatio(3)} />
          <StatTile label="MDF" value="66.7%" />
          <StatTile label="EV of call" value="+$20" />
        </div>
      </Section>

      <Section title="Feedback bar">
        <div className="mb-4 flex gap-2">
          {(['idle', 'correct', 'incorrect', 'revealed'] as FeedbackStatus[]).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={status === s ? 'primary' : 'secondary'}
              onClick={() => setStatus(s)}
            >
              {s}
            </Button>
          ))}
        </div>
        <div className="overflow-hidden rounded-lg border border-line">
          <FeedbackBar
            status={status}
            xp={10}
            canCheck
            detail={
              status === 'incorrect'
                ? 'Count the hearts left in the deck.'
                : status === 'revealed'
                  ? '9 outs: 13 hearts − 4 you can see.'
                  : undefined
            }
            onWhy={() => undefined}
          />
        </div>
      </Section>
    </div>
  )
}
