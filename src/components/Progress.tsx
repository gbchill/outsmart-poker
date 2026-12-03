import type React from 'react'
import { cn } from '../lib/cn.ts'

/** Lesson progress: one segment per exercise, filled as you go. */
export function SegmentedProgress({
  total,
  done,
  className,
  label = 'Lesson progress',
  thin = false,
}: {
  total: number
  done: number
  className?: string
  label?: string
  /** A slimmer bar for use inside cards and popovers. */
  thin?: boolean
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className={cn('flex w-full gap-1', thin ? 'h-1.5' : 'h-2.5', className)}
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="relative flex-1 overflow-hidden rounded-full bg-line">
          <span
            className="absolute inset-0 origin-left rounded-full bg-brand transition-transform duration-500 ease-[cubic-bezier(.2,.9,.3,1.2)]"
            style={{ transform: `scaleX(${i < done ? 1 : 0})` }}
          />
        </span>
      ))}
    </div>
  )
}

/** A ring that fills toward a goal (daily XP). */
export function ProgressRing({
  value,
  size = 56,
  stroke = 6,
  tone = 'brand',
  children,
  label,
}: {
  value: number
  size?: number
  stroke?: number
  tone?: 'brand' | 'gold'
  children?: React.ReactNode
  label: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const clamped = Math.max(0, Math.min(1, value))
  return (
    <div
      className="relative grid place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-line"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped)}
          className={cn(
            'transition-[stroke-dashoffset] duration-700 ease-out',
            tone === 'gold' ? 'stroke-gold' : 'stroke-brand',
          )}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}
