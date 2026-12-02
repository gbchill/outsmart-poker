import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import type { Card } from '../engine/cards.ts'
import { cn } from '../lib/cn.ts'
import { formatMoney } from '../lib/format.ts'

/** Chip amounts in dollars (cash spots) or big blinds (tournament spots). */
export type ChipUnit = '$' | 'bb'
const amountText = (n: number, unit: ChipUnit) =>
  unit === 'bb' ? `${Number.isInteger(n) ? n : n.toFixed(1)}bb` : formatMoney(n)
import { ChipStack } from './Chips.tsx'
import { CardBack, CardSlot, PlayingCard, type CardSize, type CardState } from './PlayingCard.tsx'

export interface FeltTableProps {
  /** Community cards dealt so far (0–5). Empty slots are drawn up to `slots`. */
  board?: readonly Card[]
  /** How many board positions to draw (5 by default; 0 hides the board). */
  slots?: number
  hero?: readonly Card[]
  /** Villain's cards, `'hidden'` for face-down cards, or nothing for no villain seat. */
  villain?: readonly Card[] | 'hidden'
  pot?: number
  /** Villain's bet in front of them (what hero is facing). */
  villainBet?: number
  heroBet?: number
  villainLabel?: string
  heroLabel?: string
  /** How amounts read: dollars by default, or big blinds. */
  unit?: ChipUnit
  /** Cards to light up (e.g. outs in a worked solution). */
  highlight?: readonly Card[]
  /** Cards to fade (e.g. the ones that don't play). */
  dim?: readonly Card[]
  /** Extra content under the board (e.g. a hint chip). */
  children?: ReactNode
  /** Seed for the deal animation; change it to re-deal. */
  dealKey?: string | number
  className?: string
  compact?: boolean
}

function stateFor(card: Card, highlight?: readonly Card[], dim?: readonly Card[]): CardState {
  if (highlight?.includes(card)) return 'highlight'
  if (dim?.includes(card)) return 'dim'
  return 'default'
}

function BetChip({ amount, label, unit }: { amount: number; label: string; unit: ChipUnit }) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`${label} ${amountText(amount, unit)}`}>
      <ChipStack count={amount >= 100 ? 3 : 2} size={16} />
      <span className="num rounded-full bg-black/35 px-2 py-0.5 text-[12px] font-medium text-felt-ink">
        {amountText(amount, unit)}
      </span>
    </div>
  )
}

/**
 * The table every exercise is played on: villain at the top, pot and board
 * in the middle, hero at the bottom. Felt colors are the same in both themes.
 */
export function FeltTable({
  board = [],
  slots = 5,
  hero,
  villain,
  pot,
  villainBet,
  heroBet,
  villainLabel = 'Villain',
  heroLabel = 'You',
  unit = '$',
  highlight,
  dim,
  children,
  dealKey,
  className,
  compact,
}: FeltTableProps) {
  const reduce = useReducedMotion()
  const boardSize: CardSize = compact ? 'sm' : 'md'
  const holeSize: CardSize = compact ? 'md' : 'lg'

  const deal = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: -14, rotate: -4 },
          animate: { opacity: 1, y: 0, rotate: 0 },
          transition: { delay: 0.06 * i, type: 'spring' as const, stiffness: 420, damping: 30 },
        }

  return (
    <section
      aria-label="Poker table"
      className={cn(
        'felt-texture relative isolate overflow-hidden rounded-[28px] border border-felt-rail/80 px-4 text-felt-ink',
        'shadow-[inset_0_1px_0_rgb(255_255_255/0.06),inset_0_0_0_6px_rgb(0_0_0/0.12)]',
        compact ? 'py-4' : 'py-5 sm:px-6',
        className,
      )}
    >
      <div key={dealKey} className={cn('flex flex-col items-center', compact ? 'gap-3' : 'gap-4')}>
        {villain ? (
          <div className="flex w-full items-center justify-between gap-3">
            <SeatLabel text={villainLabel} />
            <div className="flex gap-1.5">
              {villain === 'hidden' ? (
                <>
                  <CardBack size="sm" />
                  <CardBack size="sm" />
                </>
              ) : (
                villain.map((c, i) => (
                  <motion.div key={c} {...deal(i)}>
                    <PlayingCard card={c} size="sm" state={stateFor(c, highlight, dim)} />
                  </motion.div>
                ))
              )}
            </div>
            <div className="flex min-w-14 justify-end sm:min-w-24">
              {villainBet ? <BetChip amount={villainBet} label="Villain bets" unit={unit} /> : null}
            </div>
          </div>
        ) : null}

        {pot !== undefined ? (
          <div className="flex items-center gap-2 rounded-full bg-black/30 py-1 pl-1.5 pr-3 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]">
            <ChipStack count={3} size={16} />
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-felt-ink-2">
              Pot
            </span>
            <span className="num text-[15px] font-semibold">{amountText(pot, unit)}</span>
          </div>
        ) : null}

        {slots > 0 ? (
          <div
            className="flex gap-1.5 sm:gap-2"
            aria-label={board.length ? 'Board' : 'No board yet'}
          >
            {Array.from({ length: slots }, (_, i) => {
              const card = board[i]
              return card === undefined ? (
                <CardSlot key={`slot-${i}`} size={boardSize} />
              ) : (
                <motion.div key={card} {...deal(i + 2)}>
                  <PlayingCard
                    card={card}
                    size={boardSize}
                    state={stateFor(card, highlight, dim)}
                  />
                </motion.div>
              )
            })}
          </div>
        ) : null}

        {children}

        {hero ? (
          <div className="flex w-full items-center justify-between gap-3">
            <SeatLabel text={heroLabel} you />
            <div className="flex gap-1.5">
              {hero.map((c, i) => (
                <motion.div key={c} {...deal(i)}>
                  <PlayingCard card={c} size={holeSize} state={stateFor(c, highlight, dim)} />
                </motion.div>
              ))}
            </div>
            <div className="flex min-w-14 justify-end sm:min-w-24">
              {heroBet ? <BetChip amount={heroBet} label="You bet" unit={unit} /> : null}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function SeatLabel({ text, you }: { text: string; you?: boolean }) {
  return (
    <div className="min-w-14 sm:min-w-24">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold',
          you ? 'bg-felt-ink text-felt-deep' : 'bg-black/30 text-felt-ink-2',
        )}
      >
        {text}
      </span>
    </div>
  )
}
