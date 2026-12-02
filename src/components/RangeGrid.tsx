import { useRef, useState, type KeyboardEvent } from 'react'
import { classAt, comboCount, parseClass, type HandClass } from '../engine/combos.ts'
import type { Card } from '../engine/cards.ts'
import { cn } from '../lib/cn.ts'
import { rampStep } from './ramp.ts'

const FILL = [
  '',
  'bg-seq-1 text-seq-ink-1',
  'bg-seq-2 text-seq-ink-2',
  'bg-seq-3 text-seq-ink-3',
  'bg-seq-4 text-seq-ink-4',
  'bg-seq-5 text-seq-ink-5',
]

/**
 * The 13×13 starting-hand grid: pairs on the diagonal, suited above it,
 * offsuit below. Either a selection you paint by dragging, or a read-only
 * frequency per hand (how often to open, shove or call).
 *
 * Keyboard: the grid is one tab stop; arrow keys move between hands, Home
 * and End jump along the row, and Enter or Space toggles a hand when painting.
 */
export function RangeGrid({
  value,
  onPaint,
  dead = [],
  describe,
  mark,
  label = 'Starting hands',
  hint = 'Hover or use the arrow keys to see a hand.',
  labels = 'all',
  className,
}: {
  /** 0–1 per class (1 = in range). Missing = 0. */
  value: (cls: HandClass) => number
  /** Enables painting: called with the class and whether to add or remove it. */
  onPaint?: (cls: HandClass, add: boolean) => void
  dead?: readonly Card[]
  /** Text for the readout under the grid, and each cell's accessible name. */
  describe?: (cls: HandClass) => string
  /** One hand to outline (the hand an exercise is about). */
  mark?: HandClass
  label?: string
  /** Readout shown before any hand is hovered or focused. */
  hint?: string
  /** Which squares print their hand: all, or only the pairs on the diagonal. */
  labels?: 'all' | 'pairs'
  className?: string
}) {
  const painting = useRef<null | boolean>(null)
  const cells = useRef<(HTMLButtonElement | null)[]>([])
  const [hover, setHover] = useState<HandClass | null>(null)
  const [focusIndex, setFocusIndex] = useState(0)

  const paintAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null
    const cls = el?.closest<HTMLElement>('[data-cls]')?.dataset.cls
    if (cls && painting.current !== null) onPaint?.(cls, painting.current)
  }

  const readout = (cls: HandClass) => {
    if (describe) return describe(cls)
    const { kind } = parseClass(cls)
    const n = comboCount(cls, dead)
    return `${cls} · ${kind} · ${n} ${n === 1 ? 'combo' : 'combos'}`
  }

  const moveTo = (index: number) => {
    const next = Math.max(0, Math.min(168, index))
    setFocusIndex(next)
    cells.current[next]?.focus()
  }

  const onKey = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
    cls: HandClass,
    empty: boolean,
  ) => {
    const row = Math.floor(index / 13)
    const moves: Record<string, number> = {
      ArrowRight: index % 13 < 12 ? index + 1 : index,
      ArrowLeft: index % 13 > 0 ? index - 1 : index,
      ArrowDown: index + 13 <= 168 ? index + 13 : index,
      ArrowUp: index - 13 >= 0 ? index - 13 : index,
      Home: row * 13,
      End: row * 13 + 12,
    }
    if (e.key in moves) {
      e.preventDefault()
      moveTo(moves[e.key]!)
    } else if (onPaint && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      onPaint(cls, empty)
    }
  }

  return (
    <div className={className}>
      <div
        role="grid"
        aria-label={label}
        aria-readonly={!onPaint || undefined}
        className="grid touch-none select-none grid-cols-13 gap-[2px] rounded-md bg-bg p-[2px]"
        onPointerMove={(e) => {
          if (painting.current !== null) paintAt(e.clientX, e.clientY)
        }}
        onPointerUp={() => (painting.current = null)}
        onPointerLeave={() => {
          painting.current = null
          setHover(null)
        }}
      >
        {Array.from({ length: 13 }, (_, row) => (
          <div role="row" key={row} className="contents">
            {Array.from({ length: 13 }, (__, col) => {
              const index = row * 13 + col
              const cls = classAt(row, col)
              const step = rampStep(value(cls))
              const empty = step === 0
              const marked = mark === cls
              return (
                <button
                  key={cls}
                  ref={(el) => {
                    cells.current[index] = el
                  }}
                  type="button"
                  role="gridcell"
                  data-cls={cls}
                  tabIndex={index === focusIndex ? 0 : -1}
                  aria-label={describe ? describe(cls) : `${cls}${empty ? '' : ', in range'}`}
                  aria-selected={onPaint ? !empty : undefined}
                  onPointerDown={(e) => {
                    if (!onPaint) return
                    e.preventDefault()
                    painting.current = empty
                    onPaint(cls, empty)
                  }}
                  onKeyDown={(e) => onKey(e, index, cls, empty)}
                  onPointerEnter={() => setHover(cls)}
                  onFocus={() => {
                    setHover(cls)
                    setFocusIndex(index)
                  }}
                  className={cn(
                    'num aspect-square min-w-0 rounded-[3px] text-[9px] font-medium leading-none tracking-[-0.03em] outline-none sm:text-[11px]',
                    empty
                      ? row === col
                        ? 'bg-raised text-ink-2'
                        : 'bg-surface text-ink-3'
                      : FILL[step],
                    onPaint ? 'cursor-pointer hover:brightness-110' : 'cursor-default',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus',
                    hover === cls && 'outline outline-2 -outline-offset-2 outline-ink',
                    marked && 'relative z-10 ring-2 ring-ink ring-offset-1 ring-offset-bg',
                  )}
                >
                  {labels === 'pairs' && row !== col ? null : (
                    <>
                      {cls.length === 3 ? cls.slice(0, 2) : cls}
                      <span className="hidden sm:inline">{cls.length === 3 ? cls[2] : ''}</span>
                    </>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <p className="num mt-2 h-5 text-[12px] text-ink-2" aria-live="polite">
        {hover ? readout(hover) : hint}
      </p>
    </div>
  )
}

/** Legend for a frequency grid: the five ramp steps. */
export function RampLegend({ low, high }: { low: string; high: string }) {
  return (
    <div className="flex items-center gap-2 text-[12px] text-ink-3" aria-hidden>
      <span>{low}</span>
      <span className="flex gap-[2px]">
        {[1, 2, 3, 4, 5].map((s) => (
          <span key={s} className={cn('h-3 w-5 rounded-[2px]', FILL[s])} />
        ))}
      </span>
      <span>{high}</span>
    </div>
  )
}
