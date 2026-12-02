import type React from 'react'
import type { Suit } from '../engine/cards.ts'

/*
 * Suit glyphs drawn as SVG (not text): Unicode suits render as color emoji on
 * some platforms, which would break the card design. 24×24 grid.
 */
const HEART =
  'M12 21.2C12 21.2 2.8 14.9 2.8 8.9 2.8 5.9 5.1 3.6 7.9 3.6c1.8 0 3.3 1 4.1 2.5.8-1.5 2.3-2.5 4.1-2.5 2.8 0 5.1 2.3 5.1 5.3 0 6-9.2 12.3-9.2 12.3Z'
const DIAMOND =
  'M12 2.4c2.2 3.4 4.6 6.6 7.4 9.6-2.8 3-5.2 6.2-7.4 9.6-2.2-3.4-4.6-6.6-7.4-9.6 2.8-3 5.2-6.2 7.4-9.6Z'
const SPADE =
  'M12 2.6s-8.6 6.4-8.6 11.6c0 2.7 2.1 4.6 4.5 4.6 1.6 0 3-.8 3.7-2.1-.2 2.2-1.1 3.8-2.7 5.1h6.2c-1.6-1.3-2.5-2.9-2.7-5.1.7 1.3 2.1 2.1 3.7 2.1 2.4 0 4.5-1.9 4.5-4.6C20.6 9 12 2.6 12 2.6Z'
const CLUB_STEM = 'M11.2 13.2c-.1 3.7-1 6.3-2.7 8.2h7c-1.7-1.9-2.6-4.5-2.7-8.2Z'

export function SuitIcon({
  suit,
  size = 16,
  className,
  style,
  title,
}: {
  suit: Suit
  size?: number
  className?: string
  style?: React.CSSProperties
  title?: string
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      style={style}
      fill="currentColor"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      {suit === 0 ? (
        <g>
          <circle cx="12" cy="7.3" r="4.1" />
          <circle cx="7.1" cy="13.4" r="4.1" />
          <circle cx="16.9" cy="13.4" r="4.1" />
          <path d={CLUB_STEM} />
        </g>
      ) : suit === 1 ? (
        <path d={DIAMOND} />
      ) : suit === 2 ? (
        <path d={HEART} />
      ) : (
        <path d={SPADE} />
      )}
    </svg>
  )
}
