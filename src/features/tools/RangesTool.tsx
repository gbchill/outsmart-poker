import { useState } from 'react'
import { Page } from '../../app/AppShell.tsx'
import { Button } from '../../components/Button.tsx'
import { RangeGrid } from '../../components/RangeGrid.tsx'
import type { Card } from '../../engine/cards.ts'
import { ALL_CLASSES, TOTAL_COMBOS, type HandClass } from '../../engine/combos.ts'
import { formatRange, parseRange, rangeComboCount } from '../../engine/ranges.ts'
import { formatInt, formatPercent } from '../../lib/format.ts'
import { CardSlotButton, Panel, ToolHeader } from './parts.tsx'

const PRESETS: { label: string; range: string }[] = [
  { label: 'Pairs', range: '22+' },
  { label: 'Broadway', range: 'TT+, ATs+, KTs+, QTs+, JTs, ATo+, KTo+, QTo+, JTo' },
  { label: 'Suited aces', range: 'A2s+' },
  { label: 'Suited connectors', range: 'T9s-54s' },
  { label: 'Any two', range: formatRange(new Set(ALL_CLASSES)) },
]

export function RangesTool() {
  const [range, setRange] = useState<Set<HandClass>>(() =>
    parseRange('22+, A2s+, KTs+, QTs+, JTs, T9s, ATo+, KJo+'),
  )
  const [text, setText] = useState(() => formatRange(range))
  const [error, setError] = useState<string | null>(null)
  const [board, setBoard] = useState<(Card | null)[]>([null, null, null, null, null])
  const dead = board.filter((c): c is Card => c !== null)

  const apply = (next: Set<HandClass>) => {
    setRange(next)
    setText(formatRange(next))
    setError(null)
  }
  const combos = rangeComboCount(range, dead)
  const available = rangeComboCount(new Set(ALL_CLASSES), dead)

  return (
    <Page width="lg">
      <ToolHeader
        title="Range builder"
        description="Paint a range on the grid or type it in standard notation, and see how many combos it holds."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Panel
          title="Grid"
          action={<span className="text-[12px] text-ink-3">Click or drag to paint</span>}
        >
          <RangeGrid
            value={(cls) => (range.has(cls) ? 0.8 : 0)}
            dead={dead}
            onPaint={(cls, add) => {
              const next = new Set(range)
              if (add) next.add(cls)
              else next.delete(cls)
              apply(next)
            }}
          />
        </Panel>

        <div className="flex flex-col gap-4">
          <Panel title="Notation">
            <textarea
              aria-label="Range notation"
              value={text}
              rows={3}
              onChange={(e) => {
                setText(e.target.value)
                try {
                  setRange(parseRange(e.target.value))
                  setError(null)
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Invalid range')
                }
              }}
              className="num w-full resize-none rounded-md border border-line bg-raised px-3 py-2.5 text-[14px] leading-relaxed text-ink outline-none focus:border-ink-3"
            />
            {error ? <p className="mt-2 text-[13px] text-amber-text">{error}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <Button
                  key={p.label}
                  size="sm"
                  variant="secondary"
                  onClick={() => apply(parseRange(p.range))}
                >
                  {p.label}
                </Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => apply(new Set())}>
                Clear
              </Button>
            </div>
          </Panel>

          <Panel title="Size">
            <p className="num text-[44px] font-semibold leading-none tracking-[-0.03em]">
              {formatPercent(combos / (dead.length ? available : TOTAL_COMBOS))}
            </p>
            <p className="num mt-2 text-[14px] text-ink-2">
              {formatInt(combos)} of {formatInt(dead.length ? available : TOTAL_COMBOS)} combos ·{' '}
              {range.size} hand classes
            </p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-line" aria-hidden>
              <div
                className="h-full rounded-full bg-seq-4 transition-[width] duration-300"
                style={{ width: `${(combos / (dead.length ? available : TOTAL_COMBOS)) * 100}%` }}
              />
            </div>
          </Panel>

          <Panel
            title="Card removal"
            action={<span className="text-[12px] text-ink-3">Optional board</span>}
          >
            <div className="flex flex-wrap gap-2">
              {board.map((c, i) => (
                <CardSlotButton
                  key={i}
                  size="sm"
                  label={`Board card ${i + 1}`}
                  card={c}
                  dead={dead}
                  onChange={(card) => setBoard((b) => b.map((x, j) => (j === i ? card : x)))}
                />
              ))}
            </div>
            <p className="mt-3 text-[13px] text-ink-2">
              Cards on the board can’t be in anyone’s hand, so they remove combos. An ace on board
              leaves 12 combos of AK instead of 16.
            </p>
          </Panel>
        </div>
      </div>
    </Page>
  )
}
