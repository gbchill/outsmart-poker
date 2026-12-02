import { Slider } from 'radix-ui'
import { cn } from '../lib/cn.ts'

/**
 * A slider for a whole-number value with the current value in a bubble
 * above the thumb, and quick-pick stops underneath (5 · 10 · 15 · 20).
 * Arrow keys step by one; Page Up/Down by five.
 */
export function StackSlider({
  value,
  onChange,
  min,
  max,
  stops = [],
  label,
  format = (v) => String(v),
  className,
}: {
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  stops?: number[]
  label: string
  format?: (v: number) => string
  className?: string
}) {
  return (
    <div className={className}>
      <Slider.Root
        value={[value]}
        onValueChange={([v]) => v !== undefined && onChange(v)}
        min={min}
        max={max}
        step={1}
        aria-label={label}
        className="relative mt-9 flex h-6 w-full touch-none select-none items-center"
      >
        <Slider.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-line">
          <Slider.Range className="absolute h-full rounded-full bg-brand" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={label}
          aria-valuetext={format(value)}
          className="relative block size-6 rounded-full border-2 border-brand bg-surface shadow-card outline-none transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <span className="num pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[12px] font-semibold text-bg">
            {format(value)}
          </span>
        </Slider.Thumb>
      </Slider.Root>
      <div className="mt-2 flex justify-between text-[12px] text-ink-3">
        <span className="num">{format(min)}</span>
        <span className="num">{format(max)}</span>
      </div>
      {stops.length ? (
        <div
          className="mt-3 grid gap-1.5"
          role="group"
          aria-label={`${label}: quick picks`}
          style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}
        >
          {stops.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(s)}
              aria-pressed={value === s}
              className={cn(
                'num h-8 rounded-sm border px-1 text-[13px] font-medium transition-colors',
                value === s
                  ? 'border-ink-2 bg-raised text-ink'
                  : 'border-line text-ink-2 hover:border-line-strong hover:text-ink',
              )}
            >
              {format(s)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
