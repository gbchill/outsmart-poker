import type { NumericExercise, NumericUnit } from './types.ts'

/**
 * Read what the user typed into a number, the way a person would mean it:
 * "25", "25%", "0.25" → 25 (%);  "3:1", "3 to 1", "3" → 3 (ratio);  "$20", "-20" → dollars.
 * Returns null if it isn't a number at all.
 */
export function parseAnswer(input: string, unit: NumericUnit, expected?: number): number | null {
  let text = input
    .trim()
    .toLowerCase()
    .replace(/[,$\s]/g, '')
    .replace(/[−–]/g, '-')
  if (text === '' || text === '-' || text === '.') return null

  if (unit === 'ratio') {
    const parts = text.split(/:|to/)
    if (parts.length === 2) {
      const a = Number(parts[0])
      const b = Number(parts[1])
      if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null
      return a / b
    }
  }

  text = text.replace(/%$/, '')
  const value = Number(text)
  if (!Number.isFinite(value)) return null

  // "0.25" for a 25% answer: read small decimals as fractions.
  if (
    unit === '%' &&
    expected !== undefined &&
    expected >= 2 &&
    Math.abs(value) <= 1 &&
    text.includes('.')
  ) {
    return value * 100
  }
  return value
}

export function isNumericCorrect(input: string, exercise: NumericExercise): boolean {
  const value = parseAnswer(input, exercise.unit, exercise.answer)
  if (value === null) return false
  return Math.abs(value - exercise.answer) <= exercise.tolerance + 1e-9
}

/** Which characters the answer box accepts for a unit (for the on-screen keypad). */
export function allowedKeys(unit: NumericUnit): string[] {
  const base = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
  if (unit === 'outs' || unit === 'cards' || unit === 'combos') return base
  if (unit === '%') return [...base, '.', '%']
  if (unit === 'ratio') return [...base, '.', ':']
  return [...base, '.', '-']
}
