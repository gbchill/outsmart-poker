import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { weeksEnding } from '../lib/calendar.ts'
import { cn } from '../lib/cn.ts'

const WEEKS = 6
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const fmt = (date: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' })

function addDaysUtc(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/**
 * The last six weeks of practice. Days with a finished lesson, review or
 * sprint are gold, and consecutive days join into one band, so a streak
 * reads as a line even across the end of a month. Today has a ring; the
 * first of each month carries a small month label.
 */
export function ActivityCalendar({
  active,
  today,
  pagesBack = 4,
  className,
}: {
  active: ReadonlySet<string>
  today: string
  /** How many six-week pages back the previous button can go. */
  pagesBack?: number
  className?: string
}) {
  const [page, setPage] = useState(0)
  const end = addDaysUtc(today, page * WEEKS * 7)
  const weeks = weeksEnding(end, WEEKS)
  const first = weeks[0]![0]!
  const last = weeks[WEEKS - 1]![6]!
  const range = `${fmt(first, { month: 'short', day: 'numeric' })} – ${fmt(last, { month: 'short', day: 'numeric' })}`
  const count = weeks.flat().filter((d) => active.has(d) && d <= today).length

  return (
    <div className={className}>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setPage((p) => p - 1)}
          disabled={page <= -pagesBack}
          aria-label="Earlier weeks"
          className="grid size-8 place-items-center rounded-md text-ink-2 transition-colors hover:bg-hover hover:text-ink disabled:opacity-30"
        >
          <ChevronLeft size={18} />
        </button>
        <p className="text-[14px] font-semibold" aria-live="polite">
          {page === 0 ? 'Last 6 weeks' : range}
        </p>
        <button
          type="button"
          onClick={() => setPage((p) => p + 1)}
          disabled={page >= 0}
          aria-label="Later weeks"
          className="grid size-8 place-items-center rounded-md text-ink-2 transition-colors hover:bg-hover hover:text-ink disabled:opacity-30"
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">
          {range}: practised on {count} {count === 1 ? 'day' : 'days'}
        </caption>
        <thead>
          <tr>
            {WEEKDAYS.map((d, i) => (
              <th
                key={WEEKDAY_NAMES[i]}
                scope="col"
                abbr={WEEKDAY_NAMES[i]}
                className="pb-1.5 text-[11px] font-semibold text-ink-3"
              >
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date, col) => {
                const future = date > today
                const on = active.has(date) && !future
                const prevOn = col > 0 && active.has(week[col - 1]!)
                const nextOn = col < 6 && active.has(week[col + 1]!) && week[col + 1]! <= today
                const isToday = date === today
                const firstOfMonth = date.endsWith('-01')
                return (
                  <td key={date} className="relative h-11 p-0 text-center align-middle">
                    {on ? (
                      <span
                        aria-hidden
                        className={cn(
                          'absolute inset-y-1.5 bg-gold-soft',
                          prevOn ? 'left-0' : 'left-1 rounded-l-full',
                          nextOn ? 'right-0' : 'right-1 rounded-r-full',
                        )}
                      />
                    ) : null}
                    {firstOfMonth ? (
                      <span
                        aria-hidden
                        className="absolute left-1/2 top-0 -translate-x-1/2 text-[9px] font-semibold uppercase leading-none tracking-[0.06em] text-ink-3"
                      >
                        {fmt(date, { month: 'short' })}
                      </span>
                    ) : null}
                    <span
                      aria-label={`${fmt(date, { weekday: 'long', month: 'long', day: 'numeric' })}${on ? ', practised' : ''}${isToday ? ', today' : ''}`}
                      className={cn(
                        'num relative mx-auto grid size-8 place-items-center rounded-full text-[13px]',
                        on
                          ? 'font-semibold text-gold-text'
                          : future
                            ? 'text-ink-3/40'
                            : 'text-ink-2',
                        isToday && 'ring-2 ring-inset ring-brand',
                      )}
                    >
                      {Number(date.slice(8))}
                    </span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 flex items-center gap-2 text-[12px] text-ink-2">
        <span
          aria-hidden
          className="h-2.5 w-5 rounded-full bg-gold-soft ring-1 ring-inset ring-gold/40"
        />
        Practised on <span className="num text-ink">{count}</span> of these{' '}
        {count === 1 ? 'day' : 'days'}
      </p>
    </div>
  )
}
