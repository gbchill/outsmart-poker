import { useRef, useState } from 'react'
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
 * offsuit below. Either shows a selection you can paint by dragging, or a
 * read-only frequency per hand (e.g. how often to push).
 */
export function RangeGrid({
  value,
  onPaint,
  dead = [],
  describe,
  className,
}: {
  /** 0–1 per class (1 = in range). Missing = 0. */
  value: (cls: HandClass) => number
  /** Enables painting: called with the class and whether to add or remove it. */
  onPaint?: (cls: HandClass, add: boolean) => void
  dead?: readonly Card[]
  /** Text for the readout under the grid when hovering a hand. */
  describe?: (cls: HandClass) => string
  className?: string
}) {
  const painting = useRef<null | boolean>(null)
  const [hover, setHover] = useState<HandClass | null>(null)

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

  return (
    <div className={className}>
      <div
        role="grid"
        aria-label="Starting hands"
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
              const cls = classAt(row, col)
              const step = rampStep(value(cls))
              const empty = step === 0
              return (
                <button
                  key={cls}
                  type="button"
                  role="gridcell"
                  data-cls={cls}
                  aria-label={`${cls}${empty ? '' : ', in range'}`}
                  aria-selected={!empty}
                  disabled={!onPaint}
                  onPointerDown={(e) => {
                    if (!onPaint) return
                    e.preventDefault()
                    painting.current = empty
                    onPaint(cls, empty)
                  }}
                  onKeyDown={(e) => {
                    if (onPaint && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault()
                      onPaint(cls, empty)
                    }
                  }}
                  onPointerEnter={() => setHover(cls)}
                  onFocus={() => setHover(cls)}
                  className={cn(
                    'num aspect-square min-w-0 rounded-[3px] text-[9px] font-medium leading-none tracking-[-0.03em] sm:text-[11px]',
                    'disabled:cursor-default',
                    empty
                      ? row === col
                        ? 'bg-raised text-ink-2'
                        : 'bg-surface text-ink-3'
                      : FILL[step],
                    onPaint && 'cursor-pointer hover:brightness-110',
                    hover === cls && 'outline outline-2 -outline-offset-2 outline-ink',
                  )}
                >
                  {cls.length === 3 ? cls.slice(0, 2) : cls}
                  <span className="hidden sm:inline">{cls.length === 3 ? cls[2] : ''}</span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <p className="num mt-2 h-5 text-[12px] text-ink-2" aria-live="polite">
        {hover ? readout(hover) : 'Hover a hand to see its combos.'}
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
