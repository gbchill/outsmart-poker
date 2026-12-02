import {
  ArrowUpRight,
  Armchair,
  Grid3x3,
  Layers,
  ListOrdered,
  Percent,
  Scale,
  Zap,
} from 'lucide-react'
import { PlayingCard } from '../../components/PlayingCard.tsx'
import { HAND_RANKINGS } from '../../curriculum/data/hand-rankings.ts'
import { RFI_PERCENT } from '../../curriculum/data/rfi-ranges.ts'
import type { Card } from '../../engine/cards.ts'
import { DISTINCT_HAND_RANKS } from '../../engine/evaluator.ts'
import { chartSummary } from '../../engine/pushfoldCharts.ts'
import { cn } from '../../lib/cn.ts'
import { formatInt, formatPercent } from '../../lib/format.ts'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Page } from '../../app/AppShell.tsx'

const TOOLS: {
  to: string
  title: string
  description: string
  icon: LucideIcon
  figure: string
  caption: string
  /** A full-width card with example cards beside the text (the reference, above the calculators). */
  cards?: readonly Card[]
}[] = [
  {
    to: '/tools/hand-rankings',
    title: 'Hand rankings',
    description: 'Every kind of hand from straight flush to high card, with an example of each.',
    icon: ListOrdered,
    figure: formatInt(DISTINCT_HAND_RANKS),
    caption: 'different hand strengths, in nine kinds',
    cards: HAND_RANKINGS[0]!.example,
  },
  {
    to: '/tools/pot-odds',
    title: 'Pot odds & EV',
    description: 'Required equity, MDF, bluff break-even and the EV of a call.',
    icon: Percent,
    figure: '25%',
    caption: 'needed vs a half-pot bet',
  },
  {
    to: '/tools/equity',
    title: 'Equity calculator',
    description: 'Hands or ranges against each other, exact or sampled, off the main thread.',
    icon: Scale,
    figure: '81.3%',
    caption: 'A♠A♥ vs K♦K♣ preflop',
  },
  {
    to: '/tools/outs',
    title: 'Outs calculator',
    description: 'Every out for every draw, with true outs against a known hand.',
    icon: Layers,
    figure: '15',
    caption: 'J♥10♥ on 9♥8♥2♣',
  },
  {
    to: '/tools/ranges',
    title: 'Range builder',
    description: 'Paint a range on the grid, read it in notation, count its combos.',
    icon: Grid3x3,
    figure: '1,326',
    caption: 'starting hands in all',
  },
  {
    to: '/tools/opening',
    title: 'Opening ranges',
    description: 'What to raise from each seat when it’s folded to you, 6-max at 100bb.',
    icon: Armchair,
    figure: formatPercent(RFI_PERCENT.BTN),
    caption: 'of hands opened from the button',
  },
  {
    to: '/tools/push-fold',
    title: 'Push/fold charts',
    description: 'Heads-up Nash shoving and calling ranges from 1 to 25 big blinds.',
    icon: Zap,
    figure: formatPercent(chartSummary(10).pushShare),
    caption: 'of hands shoved from the small blind at 10bb',
  },
]

export function ToolsPage() {
  return (
    <Page
      width="lg"
      title="Tools"
      description="A hand-rankings chart and calculators for working through a hand. They run on the same engine as the lessons."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className={cn(
              'group flex flex-col justify-between gap-8 rounded-xl border border-line bg-surface p-6 transition-[border-color,background-color] hover:border-line-strong hover:bg-raised',
              t.cards && 'sm:col-span-2',
            )}
          >
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-10 place-items-center rounded-lg bg-raised text-ink-2 transition-colors group-hover:bg-surface group-hover:text-ink">
                <t.icon size={20} />
              </span>
              <ArrowUpRight
                size={18}
                className="text-ink-3 transition-colors group-hover:text-ink"
              />
            </div>
            <div className="flex items-end justify-between gap-8">
              <div>
                <p className="num text-[40px] font-semibold leading-none tracking-[-0.03em]">
                  {t.figure}
                </p>
                <p className="mt-1 text-[12px] text-ink-3">{t.caption}</p>
                <h2 className="mt-5 text-[17px] font-semibold">{t.title}</h2>
                <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{t.description}</p>
              </div>
              {t.cards ? (
                <div className="hidden shrink-0 gap-2 md:flex" aria-hidden>
                  {t.cards.map((card) => (
                    <PlayingCard key={card} card={card} size="md" />
                  ))}
                </div>
              ) : null}
            </div>
          </Link>
        ))}
      </div>
    </Page>
  )
}
