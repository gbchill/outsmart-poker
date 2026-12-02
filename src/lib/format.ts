/** Shared number formatting so every figure in the app reads the same way. */

export function formatPercent(value: number, digits = 1): string {
  const pct = value * 100
  const rounded = Number(pct.toFixed(digits))
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(digits)}%`
}

export function formatMoney(value: number): string {
  const sign = value < 0 ? '−' : ''
  const abs = Math.abs(value)
  const text = Number.isInteger(abs) ? abs.toLocaleString('en-US') : abs.toFixed(2)
  return `${sign}$${text}`
}

export function formatSigned(value: number, unit = ''): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${Math.abs(value).toLocaleString('en-US', { maximumFractionDigits: 2 })}${unit}`
}

export function formatRatio(x: number): string {
  const rounded = Math.round(x * 10) / 10
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)} : 1`
}

export function formatInt(value: number): string {
  return value.toLocaleString('en-US')
}

/** Milliseconds as m:ss, e.g. 223000 → "3:43". */
export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
