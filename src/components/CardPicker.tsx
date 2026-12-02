import { RANK_CHARS, SUIT_NAMES, cardName, makeCard, type Card } from '../engine/cards.ts'
import { cn } from '../lib/cn.ts'
import { useSettings } from '../state/settings.ts'
import { SuitIcon } from './SuitIcon.tsx'
import { suitColorClass } from './suit-colors.ts'

const SUIT_ORDER = [3, 2, 1, 0] // spades, hearts, diamonds, clubs

/**
 * Number cards are named with the digit they show ("10 of spades"), so the name
 * contains the visible label and voice control ("click 10") finds the button.
 */
const pickerName = (card: Card, rank: number, suit: number) =>
  rank <= 8 ? `${rank + 2} of ${SUIT_NAMES[suit]}` : cardName(card)

/**
 * The whole deck as a 4×13 grid. Used to tap every out, or to choose cards
 * in the calculators. Cards already on the table are shown but disabled.
 */
export function CardPicker({
  selected,
  dead = [],
  onToggle,
  marked,
  readOnly,
  className,
}: {
  selected: readonly Card[]
  dead?: readonly Card[]
  onToggle?: (card: Card) => void
  /** After checking: which cards were right (green) or missed (amber). */
  marked?: { correct: readonly Card[]; missed: readonly Card[]; wrong: readonly Card[] }
  readOnly?: boolean
  className?: string
}) {
  const fourColor = useSettings((s) => s.fourColorDeck)
  return (
    <div className={cn('flex flex-col gap-1.5', className)} role="group" aria-label="Deck">
      {SUIT_ORDER.map((suit) => (
        <div
          key={suit}
          className="flex items-center gap-1 sm:gap-1.5"
          role="group"
          aria-label={SUIT_NAMES[suit]}
        >
          <SuitIcon
            suit={suit}
            size={14}
            className={cn('w-4 shrink-0', suitColorClass(suit, fourColor, true))}
          />
          <div className="grid flex-1 grid-cols-13 gap-1 sm:gap-1.5">
            {Array.from({ length: 13 }, (_, i) => {
              const rank = 12 - i
              const card = makeCard(rank, suit)
              const isDead = dead.includes(card)
              const isSelected = selected.includes(card)
              const isCorrect = marked?.correct.includes(card)
              const isMissed = marked?.missed.includes(card)
              const isWrong = marked?.wrong.includes(card)
              return (
                <button
                  key={card}
                  type="button"
                  disabled={isDead || readOnly}
                  aria-pressed={isSelected}
                  data-answer=""
                  aria-label={`${pickerName(card, rank, suit)}${isDead ? ', on the table' : ''}`}
                  onClick={() => onToggle?.(card)}
                  className={cn(
                    'relative flex aspect-[5/7] min-w-0 flex-col items-center justify-center rounded-[5px] border text-[13px] font-semibold leading-none sm:text-sm',
                    'transition-[transform,background-color,border-color,box-shadow] duration-150',
                    isDead
                      ? 'border-transparent bg-raised/60 text-ink-3/50'
                      : cn('bg-card', suitColorClass(suit, fourColor)),
                    !isDead && !isSelected && 'border-card-edge hover:-translate-y-0.5',
                    isSelected && !marked && '-translate-y-0.5 border-brand ring-2 ring-brand',
                    isCorrect && 'border-brand ring-2 ring-brand',
                    isMissed && 'border-amber ring-2 ring-amber ring-offset-1 ring-offset-surface',
                    isWrong && 'opacity-50 line-through',
                  )}
                >
                  <span>{RANK_CHARS[rank] === 'T' ? '10' : RANK_CHARS[rank]}</span>
                  <SuitIcon suit={suit} size={10} className="mt-0.5 hidden sm:block" />
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
