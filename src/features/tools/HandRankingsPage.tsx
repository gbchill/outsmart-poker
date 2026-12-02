import { Link } from 'react-router'
import { Page } from '../../app/AppShell.tsx'
import { Button } from '../../components/Button.tsx'
import { HandRankingsList } from '../../components/HandRankings.tsx'
import { TIE_RULE, oneInFive } from '../../curriculum/data/hand-rankings.ts'
import { Category, FIVE_CARD_COUNTS, FIVE_CARD_HANDS } from '../../engine/evaluator.ts'
import { formatInt, formatPercent } from '../../lib/format.ts'
import { ToolHeader } from './parts.tsx'

export function HandRankingsPage() {
  const pairShare = FIVE_CARD_COUNTS[Category.Pair] / FIVE_CARD_HANDS
  return (
    <Page width="md">
      <ToolHeader
        title="Hand rankings"
        description="Every kind of poker hand, strongest first, with an example of each and how often five cards make it."
      />
      <section
        aria-label="Hand rankings, strongest first"
        className="rounded-xl border border-line bg-surface px-4 sm:px-6"
      >
        <HandRankingsList density="detailed" />
      </section>
      <div className="mt-6 flex max-w-prose flex-col gap-3 text-pretty text-[15px] leading-relaxed text-ink-2">
        <p>{TIE_RULE}</p>
        <p>
          The order isn’t arbitrary: the rarer a hand is in five cards, the higher it ranks. Of the{' '}
          {formatInt(FIVE_CARD_HANDS)} possible five-card hands, {formatPercent(pairShare, 0)} are a
          pair and only {oneInFive(Category.StraightFlush)} is a straight flush. Faded cards in the
          examples only break ties.
        </p>
      </div>
      <Button asChild variant="secondary" className="mt-6">
        <Link to="/lesson/hand-rankings">Practice hand rankings</Link>
      </Button>
    </Page>
  )
}
