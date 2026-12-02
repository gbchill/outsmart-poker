/** Small, framework-free helpers for the hand-drawn SVG charts. */

export interface ChartDay {
  date: string
  xp: number
  goalMet: boolean
}

/** A clean axis maximum above both the data and the goal line: 50, 100, 150, 200, 300… */
export function niceMax(values: readonly number[], goal: number): number {
  const top = Math.max(goal, ...values, 1) * 1.1
  const steps = [20, 40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500, 600, 800, 1000]
  return steps.find((s) => s >= top) ?? Math.ceil(top / 500) * 500
}
