import { useEffect, useRef, useState } from 'react'
import { niceMax, type ChartDay } from '../lib/chart.ts'
import { cn } from '../lib/cn.ts'

const PLOT_H = 168
const AXIS_H = 24
const TOP = 22
const LEFT = 34
const RIGHT = 6
const MAX_BAR = 24

const shortDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })

/** Width of an element, kept up to date. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** A column with a 4px rounded data end and a square foot on the baseline. */
function columnPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h)
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`
}

/**
 * Daily XP as columns, one series (so no legend: the card title names it).
 * The daily goal is a dashed threshold line; gridlines are solid hairlines.
 * Today and the best day are labelled directly; every bar has a tooltip on
 * hover and keyboard focus, and the same numbers are in the table view.
 */
export function XpChart({ data, goal }: { data: ChartDay[]; goal: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(
    data.map((d) => d.xp),
    goal,
  )
  const plotW = Math.max(0, width - LEFT - RIGHT)
  const slot = data.length ? plotW / data.length : 0
  const barW = Math.min(MAX_BAR, Math.max(4, slot - 6))
  const y = (v: number) => TOP + PLOT_H - (v / max) * PLOT_H
  const ticks = [0, max / 2, max]
  const best = data.reduce((b, d, i) => (d.xp > (data[b]?.xp ?? 0) ? i : b), 0)
  const last = data.length - 1
  const labelled = new Set([last, ...(data[best]!.xp > 0 && best !== last ? [best] : [])])

  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setActive(null)}>
      {width > 0 ? (
        <svg
          width={width}
          height={TOP + PLOT_H + AXIS_H}
          role="img"
          aria-label={`Daily XP for the last ${data.length} days, with the daily goal of ${goal} XP`}
          className="block overflow-visible"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={LEFT}
                x2={width - RIGHT}
                y1={y(t)}
                y2={y(t)}
                className="stroke-line"
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text
                x={LEFT - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="num fill-ink-3 text-[11px]"
              >
                {Math.round(t)}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const x = LEFT + i * slot + (slot - barW) / 2
            const h = d.xp > 0 ? Math.max(2, (d.xp / max) * PLOT_H) : 0
            const isLast = i === last
            return (
              <g key={d.date}>
                {h > 0 ? (
                  <path
                    d={columnPath(x, y(0) - h, barW, h)}
                    className={cn(
                      'transition-colors',
                      active === i ? 'fill-xp-bar-hover' : 'fill-xp-bar',
                      active !== null && active !== i && 'opacity-60',
                    )}
                  />
                ) : null}
                {labelled.has(i) && d.xp > 0 ? (
                  <text
                    x={x + barW / 2}
                    y={y(0) - h - 6}
                    textAnchor="middle"
                    className="num fill-ink text-[12px] font-semibold"
                  >
                    {d.xp}
                  </text>
                ) : null}
                <text
                  x={LEFT + i * slot + slot / 2}
                  y={TOP + PLOT_H + 16}
                  textAnchor="middle"
                  className={cn(
                    'num text-[11px]',
                    isLast ? 'fill-ink font-semibold' : 'fill-ink-3',
                  )}
                >
                  {Number(d.date.slice(8))}
                </text>
                {/* The hit target is the whole slot, not just the painted bar. */}
                <rect
                  x={LEFT + i * slot}
                  y={TOP}
                  width={slot}
                  height={PLOT_H + AXIS_H}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${shortDate(d.date)}: ${d.xp} XP${d.goalMet ? ', goal met' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="cursor-default outline-none focus-visible:stroke-focus focus-visible:stroke-2"
                />
              </g>
            )
          })}

          {/* The goal is a threshold, so it's the one dashed line. */}
          <line
            x1={LEFT}
            x2={width - RIGHT}
            y1={y(goal)}
            y2={y(goal)}
            className="stroke-ink-3"
            strokeWidth={1}
            strokeDasharray="4 4"
            shapeRendering="crispEdges"
          />
          <text
            x={width - RIGHT}
            y={y(goal) - 6}
            textAnchor="end"
            className="fill-ink-2 stroke-surface text-[11px] font-medium"
            strokeWidth={4}
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            Goal {goal}
          </text>
        </svg>
      ) : (
        <div style={{ height: TOP + PLOT_H + AXIS_H }} />
      )}

      {active !== null && width > 0 ? (
        <div
          role="status"
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border border-line bg-raised px-3 py-2 shadow-pop"
          style={{
            left: Math.min(Math.max(LEFT + active * slot + slot / 2, 70), width - 70),
            top: 0,
          }}
        >
          <p className="num whitespace-nowrap text-[15px] font-semibold text-ink">
            {data[active]!.xp} XP
          </p>
          <p className="whitespace-nowrap text-[12px] text-ink-2">
            {shortDate(data[active]!.date)} ·{' '}
            {data[active]!.goalMet
              ? 'goal met'
              : data[active]!.xp
                ? `${goal - data[active]!.xp} short of goal`
                : 'no practice'}
          </p>
        </div>
      ) : null}
    </div>
  )
}

/** The chart's numbers as a table: the accessible twin, also offered as a view. */
export function XpTable({ data, goal }: { data: ChartDay[]; goal: number }) {
  return (
    <table className="w-full text-left text-[14px]">
      <caption className="sr-only">Daily XP for the last {data.length} days</caption>
      <thead>
        <tr className="border-b border-line text-[12px] uppercase tracking-[0.08em] text-ink-3">
          <th scope="col" className="py-2 font-semibold">
            Day
          </th>
          <th scope="col" className="py-2 text-right font-semibold">
            XP
          </th>
          <th scope="col" className="py-2 text-right font-semibold">
            Goal ({goal})
          </th>
        </tr>
      </thead>
      <tbody>
        {[...data].reverse().map((d) => (
          <tr key={d.date} className="border-b border-line/60 last:border-0">
            <td className="py-2 text-ink-2">{shortDate(d.date)}</td>
            <td className="num py-2 text-right font-semibold">{d.xp}</td>
            <td className="py-2 text-right text-ink-2">{d.goalMet ? 'Met' : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
