import type { GridVisual } from '../curriculum/types.ts'
import { RANK_NAMES } from '../engine/cards.ts'
import { gridPosition } from '../engine/combos.ts'
import { RampLegend, RangeGrid } from './RangeGrid.tsx'

/**
 * A square described by where it is, not what it is: "Ace row, King column".
 * Pairs keep their names; they're the anchors the question is read from.
 */
function positionOf(cls: string, marked: boolean): string {
  const { row, col } = gridPosition(cls)
  const name = (i: number) => RANK_NAMES[12 - i]!
  const where = row === col ? cls : `${name(row)} row, ${name(col)} column`
  return marked ? `${where}, outlined` : where
}

/** A range grid in a card, for lessons: the hand in question outlined, a caption, and a legend when cells are partial. */
export function GridCard({ grid, className }: { grid: GridVisual; className?: string }) {
  const value = (cls: string) => grid.cells[cls] ?? 0
  const mixed = Object.values(grid.cells).some((v) => v !== undefined && v > 0 && v < 1)
  return (
    <figure className={className ?? 'rounded-lg border border-line bg-surface p-3 sm:p-4'}>
      <RangeGrid
        value={value}
        mark={grid.mark}
        label={grid.caption ?? 'Starting hands'}
        labels={grid.hideNames ? 'pairs' : 'all'}
        hint={
          grid.hideNames
            ? 'Hover a square, or use the arrow keys, to see its row and column.'
            : undefined
        }
        describe={(cls) => {
          if (grid.hideNames) return positionOf(cls, cls === grid.mark)
          const v = value(cls)
          return `${cls} · ${v === 0 ? 'not played' : v >= 1 ? 'played' : `played ${Math.round(v * 100)}% of the time`}`
        }}
      />
      {grid.caption || mixed ? (
        <figcaption className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-2">
          <span>{grid.caption}</span>
          {mixed ? <RampLegend low="Rarely" high="Always" /> : null}
        </figcaption>
      ) : null}
    </figure>
  )
}
