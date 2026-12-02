import { RANK_CHARS, cardName, rankOf, suitOf, type Card } from '../engine/cards.ts'
import { cn } from '../lib/cn.ts'
import { useSettings } from '../state/settings.ts'
import { SuitIcon } from './SuitIcon.tsx'
import { suitColorClass } from './suit-colors.ts'

export type CardSize = 'xs' | 'sm' | 'md' | 'lg'
export type CardState = 'default' | 'highlight' | 'selected' | 'dim' | 'win'

const WIDTH: Record<CardSize, number> = { xs: 30, sm: 44, md: 58, lg: 76 }

const rankLabel = (card: Card) => (rankOf(card) === 8 ? '10' : RANK_CHARS[rankOf(card)]!)

interface PlayingCardProps {
  card: Card
  size?: CardSize
  state?: CardState
  className?: string
}

/**
 * An ivory playing card: big corner rank, small suit under it, and a large
 * suit in the opposite corner. Readable at 30px, which matters on the board.
 */
export function PlayingCard({ card, size = 'md', state = 'default', className }: PlayingCardProps) {
  const fourColor = useSettings((s) => s.fourColorDeck)
  const w = WIDTH[size]
  const suit = suitOf(card)
  const color = suitColorClass(suit, fourColor)
  const compact = size === 'xs'

  return (
    <div
      role="img"
      aria-label={cardName(card)}
      className={cn(
        'relative shrink-0 select-none overflow-hidden border border-card-edge bg-card',
        state !== 'highlight' && 'shadow-card',
        'transition-[transform,opacity,box-shadow] duration-200 ease-out',
        color,
        state === 'highlight' &&
          '-translate-y-1 shadow-[0_0_0_2px_var(--c-felt-ink),0_0_18px_2px_rgb(243_240_230/0.45)]',
        state === 'selected' && '-translate-y-0.5 ring-2 ring-brand',
        state === 'win' && 'ring-2 ring-gold',
        state === 'dim' && 'opacity-35 saturate-50',
        className,
      )}
      style={{ width: w, height: Math.round(w * 1.4), borderRadius: Math.round(w * 0.12) }}
    >
      {compact ? (
        <div className="flex h-full flex-col items-center justify-center gap-0.5">
          <span className="font-semibold leading-none" style={{ fontSize: w * 0.46 }}>
            {rankLabel(card)}
          </span>
          <SuitIcon suit={suit} size={w * 0.36} />
        </div>
      ) : (
        <>
          <div
            className="absolute flex flex-col items-center"
            style={{ left: w * 0.1, top: w * 0.07, gap: w * 0.02 }}
          >
            <span
              className="font-semibold leading-none tracking-tight"
              style={{ fontSize: w * (rankOf(card) === 8 ? 0.36 : 0.42) }}
            >
              {rankLabel(card)}
            </span>
            <SuitIcon suit={suit} size={w * 0.27} />
          </div>
          <SuitIcon
            suit={suit}
            size={w * 0.5}
            className="absolute"
            style={{ right: w * 0.09, bottom: w * 0.1 }}
          />
        </>
      )}
    </div>
  )
}

/** Where a card will go: dashed outline on the felt. */
export function CardSlot({ size = 'md', className }: { size?: CardSize; className?: string }) {
  const w = WIDTH[size]
  return (
    <div
      aria-hidden
      className={cn('shrink-0 border border-dashed border-felt-ink-2/35', className)}
      style={{ width: w, height: Math.round(w * 1.4), borderRadius: Math.round(w * 0.12) }}
    />
  )
}

/** The back of a card: an original lattice pattern in the felt colors. */
export function CardBack({ size = 'md', className }: { size?: CardSize; className?: string }) {
  const w = WIDTH[size]
  const h = Math.round(w * 1.4)
  return (
    <div
      aria-label="Face-down card"
      role="img"
      className={cn(
        'relative shrink-0 overflow-hidden border border-black/30 shadow-card',
        className,
      )}
      style={{ width: w, height: h, borderRadius: Math.round(w * 0.12) }}
    >
      <svg
        viewBox="0 0 50 70"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id="lattice"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" fill="#0e3b2b" />
            <path d="M0 0H6M0 0V6" stroke="#1f6b4f" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="50" height="70" fill="url(#lattice)" />
        <rect
          x="3.5"
          y="3.5"
          width="43"
          height="63"
          rx="4"
          fill="none"
          stroke="#f3f0e6"
          strokeOpacity=".55"
          strokeWidth="1"
        />
        <circle
          cx="25"
          cy="35"
          r="8"
          fill="#0b3326"
          stroke="#f3f0e6"
          strokeOpacity=".7"
          strokeWidth="1.2"
          strokeDasharray="2.6 2.6"
        />
      </svg>
    </div>
  )
}
