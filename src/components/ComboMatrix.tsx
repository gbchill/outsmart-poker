import type { ReactNode } from 'react'
import { makeCard, RANK_CHARS, type Card, type Rank, type Suit } from '../engine/cards.ts'
import { cn } from '../lib/cn.ts'
import { useSettings } from '../state/settings.ts'
import { SuitIcon } from './SuitIcon.tsx'
import { suitColorClass } from './suit-colors.ts'

/** Spades, hearts, diamonds, clubs: the order players read suits in. */
const SUITS: Suit[] = [3, 2, 1, 0]
const SUIT_WORDS = ['clubs', 'diamonds', 'hearts', 'spades']

export interface ComboMatrixProps {
  high: Rank
  low: Rank
  /** Only suited or only offsuit combos; leave out for both. */
  kind?: 'suited' | 'offsuit'
  /** Cards that can't be in villain's hand (the board, your cards). */
  dead: readonly Card[]
  className?: string
}

type CellState = 'out' | 'live' | 'blocked'

const rankLabel = (r: Rank) => RANK_CHARS[r]!

function CardLabel({ rank, suit, fourColor }: { rank: Rank; suit: Suit; fourColor: boolean }) {
  return (
    <span className="flex items-center justify-center gap-0.5 text-[13px] font-semibold text-ink-2">
      <span className="num">{rankLabel(rank)}</span>
      <SuitIcon suit={suit} size={12} className={suitColorClass(suit, fourColor, true)} />
    </span>
  )
}

/**
 * Every combo of one starting hand on a 4×4 suit grid: rows are the suits of
 * the first card, columns the suits of the second. Combos that use a visible
 * card are crossed out, so the count you're asked for is the cells left.
 */
export function ComboMatrix({ high, low, kind, dead, className }: ComboMatrixProps) {
  const fourColor = useSettings((s) => s.fourColorDeck)
  const pair = high === low
  const deadSet = new Set(dead)

  const cells = SUITS.map((rowSuit, i) =>
    SUITS.map((colSuit, j) => {
      const a = makeCard(high, rowSuit)
      const b = makeCard(low, colSuit)
      let inClass: boolean
      if (pair) inClass = j > i
      else if (kind === 'suited') inClass = i === j
      else if (kind === 'offsuit') inClass = i !== j
      else inClass = true
      const blockers = [a, b].filter((c) => deadSet.has(c))
      const state: CellState = !inClass ? 'out' : blockers.length ? 'blocked' : 'live'
      return { a, b, rowSuit, colSuit, state, blockers }
    }),
  )
  const flat = cells.flat()
  const total = flat.filter((c) => c.state !== 'out').length
  const blocked = flat.filter((c) => c.state === 'blocked').length
  const label =
    rankLabel(high) +
    rankLabel(low) +
    (pair ? '' : kind === 'suited' ? 's' : kind === 'offsuit' ? 'o' : '')
  const summary = `${label}: ${total} combos, ${blocked} blocked, ${total - blocked} left`

  return (
    <figure
      className={cn('rounded-lg border border-line bg-surface p-4', className)}
      aria-label={summary}
    >
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="num text-[15px] font-semibold text-ink">{label}</span>
        <span className="num text-[13px] text-ink-2">
          {total} combos
          {blocked ? (
            <>
              {' · '}
              <span className="text-ink-3">{blocked} blocked</span>
              {' · '}
              <span className="font-semibold text-brand-text">{total - blocked} left</span>
            </>
          ) : null}
        </span>
      </figcaption>
      <div className="grid w-fit grid-cols-[auto_repeat(4,minmax(0,1fr))] gap-1.5" aria-hidden>
        <span />
        {SUITS.map((s) => (
          <span key={`col-${s}`} className="grid h-7 place-items-center">
            <CardLabel rank={low} suit={s} fourColor={fourColor} />
          </span>
        ))}
        {cells.map((row, i) => (
          <Row key={SUITS[i]} rank={high} suit={SUITS[i]!} fourColor={fourColor}>
            {row.map((cell) => (
              <span
                key={`${cell.a}-${cell.b}`}
                title={
                  cell.state === 'blocked'
                    ? `Blocked: the ${RANK_CHARS[high]} of ${SUIT_WORDS[cell.rowSuit]} or ${RANK_CHARS[low]} of ${SUIT_WORDS[cell.colSuit]} is visible`
                    : undefined
                }
                className={cn(
                  'relative grid size-10 place-items-center rounded-md border sm:size-11',
                  cell.state === 'live' && 'border-brand/50 bg-brand-soft',
                  cell.state === 'blocked' && 'border-line bg-raised',
                  cell.state === 'out' && 'border-dashed border-line/70',
                )}
              >
                {cell.state === 'out' ? null : (
                  <span
                    className={cn(
                      'flex items-center gap-0.5',
                      cell.state === 'blocked' && 'opacity-35',
                    )}
                  >
                    <SuitIcon
                      suit={cell.rowSuit}
                      size={12}
                      className={suitColorClass(cell.rowSuit, fourColor, true)}
                    />
                    <SuitIcon
                      suit={cell.colSuit}
                      size={12}
                      className={suitColorClass(cell.colSuit, fourColor, true)}
                    />
                  </span>
                )}
                {cell.state === 'blocked' ? (
                  <svg className="pointer-events-none absolute inset-1.5" viewBox="0 0 10 10">
                    <line
                      x1="1"
                      y1="9"
                      x2="9"
                      y2="1"
                      className="stroke-ink-3"
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                ) : null}
              </span>
            ))}
          </Row>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-[12px] text-ink-2">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-brand/50 bg-brand-soft" /> Possible
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-line bg-raised" /> Blocked by a visible
          card
        </span>
        {!pair && !kind ? <span className="text-ink-3">Diagonal = suited</span> : null}
      </div>
    </figure>
  )
}

function Row({
  rank,
  suit,
  fourColor,
  children,
}: {
  rank: Rank
  suit: Suit
  fourColor: boolean
  children: ReactNode
}) {
  return (
    <>
      <span className="grid w-8 place-items-center">
        <CardLabel rank={rank} suit={suit} fourColor={fourColor} />
      </span>
      {children}
    </>
  )
}
