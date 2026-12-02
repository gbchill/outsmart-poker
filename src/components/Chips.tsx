import { Check, Lock, Play } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { cn } from '../lib/cn.ts'

/** Physical chip colors (the same in both themes: they're objects, not UI). */
const CHIP = {
  green: { face: '#22a36d', side: '#16704b', inner: '#0f5a3c', insert: '#f3f0e6' },
  gold: { face: '#e2ac3f', side: '#a57718', inner: '#7a5710', insert: '#fff6df' },
  red: { face: '#cf4450', side: '#8f2730', inner: '#7a1f28', insert: '#f3f0e6' },
  blue: { face: '#3576d6', side: '#214f99', inner: '#1b427f', insert: '#f3f0e6' },
  ink: { face: '#2a303a', side: '#171b21', inner: '#1f242c', insert: '#3d4552' },
  ivory: { face: '#efeadc', side: '#bdb59f', inner: '#e1dac7', insert: '#c94a55' },
} as const
export type ChipColor = keyof typeof CHIP

/** The locked node is UI state, not a chip on the table, so it takes theme tokens. */
const LOCKED = {
  face: 'var(--c-chip-locked-face)',
  side: 'var(--c-chip-locked-side)',
  inner: 'var(--c-chip-locked-inner)',
  insert: 'var(--c-chip-locked-insert)',
}

/**
 * A chip seen from slightly above: a face with eight edge inserts and an
 * inner inlay, sitting on a darker "side" that gives it thickness.
 */
export function ChipGlyph({
  color = 'green',
  size = 24,
  depth = 0.12,
  children,
  className,
}: {
  color?: ChipColor
  size?: number
  depth?: number
  children?: ReactNode
  className?: string
}) {
  const c = CHIP[color]
  const thickness = Math.max(1, Math.round(size * depth))
  return (
    <span
      aria-hidden
      className={cn('relative inline-block shrink-0', className)}
      style={{ width: size, height: size + thickness }}
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className="absolute left-0"
        style={{ top: thickness }}
      >
        <circle cx="32" cy="32" r="31" fill={c.side} />
      </svg>
      <svg viewBox="0 0 64 64" width={size} height={size} className="absolute left-0 top-0">
        <circle cx="32" cy="32" r="31" fill={c.face} />
        <circle
          cx="32"
          cy="32"
          r="27"
          fill="none"
          stroke={c.insert}
          strokeWidth="7"
          strokeDasharray="8.6 12.6"
          transform="rotate(-11 32 32)"
        />
        <circle cx="32" cy="32" r="19" fill={c.inner} />
        <circle
          cx="32"
          cy="32"
          r="16.5"
          fill="none"
          stroke={c.insert}
          strokeOpacity=".35"
          strokeWidth="1.2"
          strokeDasharray="2 3"
        />
      </svg>
      {children ? (
        <span className="absolute inset-x-0 top-0 grid place-items-center" style={{ height: size }}>
          {children}
        </span>
      ) : null}
    </span>
  )
}

/** A small stack of chips (side view), e.g. next to a pot or a bet. */
export function ChipStack({
  count = 3,
  size = 18,
  className,
}: {
  count?: number
  size?: number
  className?: string
}) {
  const palette: ChipColor[] = ['red', 'blue', 'ivory', 'green', 'ink']
  const n = Math.max(1, Math.min(count, 6))
  const layer = Math.round(size * 0.22)
  return (
    <span
      aria-hidden
      className={cn('relative inline-block', className)}
      style={{ width: size, height: size * 0.5 + layer * (n - 1) + 2 }}
    >
      {Array.from({ length: n }, (_, i) => {
        const c = CHIP[palette[i % palette.length]!]
        return (
          <svg
            key={i}
            viewBox="0 0 40 22"
            width={size}
            height={size * 0.55}
            className="absolute left-0"
            style={{ bottom: i * layer }}
          >
            <path d="M2 8v6c0 3.9 8.1 7 18 7s18-3.1 18-7V8" fill={c.side} />
            <path
              d="M2 8v6c0 3.9 8.1 7 18 7s18-3.1 18-7V8"
              fill="none"
              stroke={c.insert}
              strokeOpacity=".8"
              strokeWidth="2.4"
              strokeDasharray="3 5"
            />
            <ellipse cx="20" cy="8" rx="18" ry="7" fill={c.face} />
            <ellipse cx="20" cy="8" rx="11" ry="4.2" fill={c.inner} />
          </svg>
        )
      })}
    </span>
  )
}

/** One chip seen from the side, for stacks that animate chip by chip. */
export function ChipDisc({ color = 'green', width = 56 }: { color?: ChipColor; width?: number }) {
  const c = CHIP[color]
  return (
    <svg viewBox="0 0 40 22" width={width} height={width * 0.55} aria-hidden>
      <path d="M2 8v6c0 3.9 8.1 7 18 7s18-3.1 18-7V8" fill={c.side} />
      <path
        d="M2 8v6c0 3.9 8.1 7 18 7s18-3.1 18-7V8"
        fill="none"
        stroke={c.insert}
        strokeOpacity=".85"
        strokeWidth="2.4"
        strokeDasharray="3 5"
      />
      <ellipse cx="20" cy="8" rx="18" ry="7" fill={c.face} />
      <ellipse cx="20" cy="8" rx="11" ry="4.2" fill={c.inner} />
      <ellipse
        cx="20"
        cy="8"
        rx="15"
        ry="5.6"
        fill="none"
        stroke={c.insert}
        strokeOpacity=".9"
        strokeWidth="1.6"
        strokeDasharray="2.5 4.5"
      />
    </svg>
  )
}

/** Mastery level 0–5 as a row of chips: filled up to the level, outlines after. */
export function MasteryChips({
  level,
  size = 14,
  className,
}: {
  level: number
  size?: number
  className?: string
}) {
  return (
    <span
      className={cn('inline-flex items-center gap-1', className)}
      aria-label={`Level ${level} of 5`}
      role="img"
    >
      {Array.from({ length: 5 }, (_, i) =>
        i < level ? (
          <ChipGlyph key={i} size={size} depth={0.1} color={level === 5 ? 'gold' : 'green'} />
        ) : (
          <span
            key={i}
            aria-hidden
            className="inline-block rounded-full border border-dashed border-line-strong"
            style={{ width: size, height: size }}
          />
        ),
      )}
    </span>
  )
}

export type NodeState = 'locked' | 'available' | 'current' | 'completed' | 'mastered'

const NODE_COLOR: Record<Exclude<NodeState, 'locked'>, ChipColor> = {
  available: 'green',
  current: 'green',
  completed: 'green',
  mastered: 'gold',
}

/**
 * A lesson node on the path map: a big chip you can press. The face sinks
 * into its side when pressed, like a physical button.
 */
export function ChipNode({
  state,
  level = 0,
  size = 72,
  label,
  selected,
  ref,
  ...rest
}: {
  state: NodeState
  level?: number
  size?: number
  label: string
  selected?: boolean
  ref?: Ref<HTMLButtonElement>
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const c = state === 'locked' ? LOCKED : CHIP[NODE_COLOR[state]]
  const thickness = Math.round(size * 0.09)
  const icon =
    state === 'locked' ? (
      <Lock size={size * 0.28} strokeWidth={2.25} className="text-ink-3" />
    ) : state === 'mastered' ? (
      <Check size={size * 0.32} strokeWidth={3} color={c.insert} />
    ) : state === 'completed' ? (
      <span className="num font-semibold" style={{ color: c.insert, fontSize: size * 0.3 }}>
        {level}
      </span>
    ) : (
      <Play
        size={size * 0.28}
        strokeWidth={2.5}
        fill={c.insert}
        color={c.insert}
        className="translate-x-[6%]"
      />
    )

  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      {...rest}
      className={cn('group relative cursor-pointer rounded-full outline-offset-4', rest.className)}
      style={{ width: size, height: size + thickness }}
    >
      {state === 'current' ? (
        <span
          aria-hidden
          className="absolute rounded-full border-2 border-brand/50 motion-safe:animate-[pulse-ring_2.2s_ease-out_infinite]"
          style={{ inset: -8, height: size + 16 }}
        />
      ) : null}
      {selected ? (
        <span
          aria-hidden
          className="absolute rounded-full ring-2 ring-ink/70"
          style={{ inset: -6, height: size + 12 }}
        />
      ) : null}
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className="absolute left-0"
        style={{ top: thickness }}
      >
        <circle cx="32" cy="32" r="31" style={{ fill: c.side }} />
      </svg>
      <span
        className="absolute left-0 top-0 block transition-transform duration-100 ease-out group-active:translate-y-[var(--press)]"
        style={{ ['--press' as string]: `${thickness - 1}px`, width: size, height: size }}
      >
        <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
          <circle cx="32" cy="32" r="31" style={{ fill: c.face }} />
          <circle
            cx="32"
            cy="32"
            r="27"
            fill="none"
            style={{ stroke: c.insert }}
            strokeWidth="6.5"
            strokeDasharray="8.6 12.6"
            transform="rotate(-11 32 32)"
          />
          <circle cx="32" cy="32" r="19.5" style={{ fill: c.inner }} />
          <circle
            cx="32"
            cy="32"
            r="17"
            fill="none"
            style={{ stroke: c.insert }}
            strokeOpacity=".3"
            strokeWidth="1.2"
            strokeDasharray="2 3"
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center">{icon}</span>
      </span>
    </button>
  )
}
