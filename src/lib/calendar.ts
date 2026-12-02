/** Calendar arithmetic on YYYY-MM-DD dates, done in UTC so DST never shifts a day. */

/** Day of the week of a YYYY-MM-DD date, 0 = Sunday. */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay()

/**
 * `count` full weeks (Sunday first) ending with the week that contains
 * `end`. Unlike a month grid, a streak that crosses into a new month stays
 * one continuous run.
 */
export function weeksEnding(end: string, count: number): string[][] {
  const lastSunday = addUtcDays(end, -weekday(end))
  const firstSunday = addUtcDays(lastSunday, -7 * (count - 1))
  return Array.from({ length: count }, (_, w) =>
    Array.from({ length: 7 }, (__, d) => addUtcDays(firstSunday, w * 7 + d)),
  )
}

function addUtcDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
