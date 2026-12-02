import { Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Page } from '../../app/AppShell.tsx'
import { Button } from '../../components/Button.tsx'
import { parseCards, type Card } from '../../engine/cards.ts'
import type { EquityResult, Hand } from '../../engine/equity.ts'
import { describeHand, evaluate } from '../../engine/evaluator.ts'
import { formatRange, parseRange, rangeCombos } from '../../engine/ranges.ts'
import { cn } from '../../lib/cn.ts'
import { formatInt, formatPercent } from '../../lib/format.ts'
import type { EquityRequest, EquityResponse } from '../../workers/equity.worker.ts'
import { CardSlotButton, Panel, Segmented, ToolHeader } from './parts.tsx'

type Mode = 'hand' | 'range'
interface PlayerInput {
  key: number
  mode: Mode
  cards: [Card | null, Card | null]
  range: string
}

const SERIES = ['bg-series-1', 'bg-series-2', 'bg-series-3', 'bg-series-4']

let nextKey = 3
const initialPlayers = (): PlayerInput[] => {
  const [a, b, c, d] = parseCards('As Ah Kd Kc')
  return [
    { key: 1, mode: 'hand', cards: [a!, b!], range: '' },
    { key: 2, mode: 'hand', cards: [c!, d!], range: 'QQ+, AKs' },
  ]
}

/** Keeps one worker alive and drops answers to requests that were superseded. */
function useEquityWorker() {
  const worker = useRef<Worker | null>(null)
  const latest = useRef(0)
  const [state, setState] = useState<{
    running: boolean
    result: EquityResult | null
    ms: number
    error: string | null
  }>({
    running: false,
    result: null,
    ms: 0,
    error: null,
  })

  useEffect(() => {
    const w = new Worker(new URL('../../workers/equity.worker.ts', import.meta.url), {
      type: 'module',
    })
    w.onmessage = (e: MessageEvent<EquityResponse>) => {
      if (e.data.id !== latest.current) return
      if (e.data.ok) setState({ running: false, result: e.data.result, ms: e.data.ms, error: null })
      else setState((s) => ({ ...s, running: false, error: (e.data as { error: string }).error }))
    }
    worker.current = w
    return () => w.terminate()
  }, [])

  const run = useCallback((req: Omit<EquityRequest, 'id'>) => {
    latest.current++
    setState((s) => ({ ...s, running: true, error: null }))
    worker.current?.postMessage({ ...req, id: latest.current })
  }, [])
  return { ...state, run }
}

type Prepared = { lists: Hand[][]; board: Card[] } | { error: string }

/** Validate the inputs and turn them into hand lists for the worker. */
function prepareInputs(players: PlayerInput[], board: (Card | null)[]): Prepared {
  const onBoard = board.filter((c): c is Card => c !== null)
  const known = players.flatMap((p) =>
    p.mode === 'hand' ? p.cards.filter((c): c is Card => c !== null) : [],
  )
  if (![0, 3, 4, 5].includes(onBoard.length))
    return { error: 'The board needs 0, 3, 4 or 5 cards.' }
  const lists: Hand[][] = []
  for (let i = 0; i < players.length; i++) {
    const p = players[i]!
    if (p.mode === 'hand') {
      if (p.cards[0] === null || p.cards[1] === null)
        return { error: `Choose both cards for player ${i + 1}.` }
      lists.push([[p.cards[0], p.cards[1]]])
      continue
    }
    let combos: Hand[]
    try {
      combos = rangeCombos(parseRange(p.range), [...known, ...onBoard])
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Invalid range' }
    }
    if (combos.length === 0) return { error: `Player ${i + 1}'s range is empty.` }
    lists.push(combos)
  }
  return { lists, board: onBoard }
}

export function EquityTool() {
  const [players, setPlayers] = useState<PlayerInput[]>(initialPlayers)
  const [board, setBoard] = useState<(Card | null)[]>([null, null, null, null, null])
  const engine = useEquityWorker()

  const boardCards = board.filter((c): c is Card => c !== null)
  const handCards = players.flatMap((p) =>
    p.mode === 'hand' ? p.cards.filter((c): c is Card => c !== null) : [],
  )
  const used = [...handCards, ...boardCards]

  const prepared = useMemo(() => prepareInputs(players, board), [players, board])

  // Recalculate shortly after the inputs settle.
  const { run } = engine
  useEffect(() => {
    if ('error' in prepared) return
    const t = setTimeout(() => run({ players: prepared.lists, board: prepared.board }), 200)
    return () => clearTimeout(t)
  }, [prepared, run])

  const update = (key: number, patch: Partial<PlayerInput>) =>
    setPlayers((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)))

  const result =
    engine.result && !('error' in prepared) && engine.result.players.length === players.length
      ? engine.result
      : null

  return (
    <Page width="lg">
      <ToolHeader
        title="Equity calculator"
        description="Each hand's share of the pot over every runout: exact for known hands, sampled for ranges."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Panel
            step={1}
            title="Players"
            action={
              players.length < 4 ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setPlayers((ps) => [
                      ...ps,
                      {
                        key: nextKey++,
                        mode: 'range',
                        cards: [null, null],
                        range: '22+, A2s+, KTo+',
                      },
                    ])
                  }
                >
                  <Plus size={14} /> Add player
                </Button>
              ) : null
            }
          >
            <div className="flex flex-col gap-3">
              {players.map((p, i) => (
                <div
                  key={p.key}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-raised/50 p-3"
                >
                  <span className={cn('size-2.5 shrink-0 rounded-full', SERIES[i])} aria-hidden />
                  <span className="w-16 text-[13px] font-medium text-ink">Player {i + 1}</span>
                  <div className="w-36">
                    <Segmented
                      label={`Player ${i + 1} input type`}
                      value={p.mode}
                      onChange={(mode) => update(p.key, { mode })}
                      options={[
                        { value: 'hand', label: 'Hand' },
                        { value: 'range', label: 'Range' },
                      ]}
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    {p.mode === 'hand' ? (
                      [0, 1].map((slot) => (
                        <CardSlotButton
                          key={slot}
                          size="sm"
                          label={`Player ${i + 1}, card ${slot + 1}`}
                          card={p.cards[slot as 0 | 1]}
                          dead={used}
                          onChange={(c) => {
                            const cards: [Card | null, Card | null] = [...p.cards]
                            cards[slot as 0 | 1] = c
                            update(p.key, { cards })
                          }}
                        />
                      ))
                    ) : (
                      <input
                        aria-label={`Player ${i + 1} range`}
                        value={p.range}
                        onChange={(e) => update(p.key, { range: e.target.value })}
                        onBlur={() => {
                          try {
                            update(p.key, { range: formatRange(parseRange(p.range)) })
                          } catch {
                            /* keep what the user typed so they can fix it */
                          }
                        }}
                        placeholder="e.g. QQ+, AKs, KQo"
                        className="num h-10 w-full min-w-0 rounded-md border border-line bg-surface px-3 text-[14px] text-ink outline-none focus:border-ink-3"
                      />
                    )}
                  </div>
                  {players.length > 2 ? (
                    <button
                      type="button"
                      aria-label={`Remove player ${i + 1}`}
                      onClick={() => setPlayers((ps) => ps.filter((x) => x.key !== p.key))}
                      className="grid size-8 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"
                    >
                      <Trash2 size={16} />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </Panel>

          <Panel
            step={2}
            title="Board"
            action={
              boardCards.length ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setBoard([null, null, null, null, null])}
                >
                  Clear
                </Button>
              ) : null
            }
          >
            <div className="flex flex-wrap gap-2">
              {board.map((c, i) => (
                <CardSlotButton
                  key={i}
                  label={i < 3 ? `Flop card ${i + 1}` : i === 3 ? 'Turn' : 'River'}
                  card={c}
                  dead={used}
                  onChange={(card) => setBoard((b) => b.map((x, j) => (j === i ? card : x)))}
                />
              ))}
            </div>
          </Panel>
        </div>

        <Panel step={3} title="Equity">
          {'error' in prepared ? (
            <p className="rounded-md border border-amber/40 bg-amber-soft px-3 py-2 text-[14px] text-ink">
              {prepared.error}
            </p>
          ) : engine.error ? (
            <p className="rounded-md border border-red/30 bg-red-soft px-3 py-2 text-[14px] text-ink">
              {engine.error}
            </p>
          ) : null}
          <div
            className={cn('flex flex-col gap-5 transition-opacity', engine.running && 'opacity-60')}
            aria-live="polite"
            aria-busy={engine.running}
          >
            {players.map((p, i) => {
              const r = result?.players[i]
              const handLabel =
                p.mode === 'hand' &&
                p.cards[0] !== null &&
                p.cards[1] !== null &&
                boardCards.length >= 3
                  ? describeHand(evaluate([p.cards[0], p.cards[1], ...boardCards]))
                  : p.mode === 'range'
                    ? `Range · ${p.range || 'empty'}`
                    : null
              return (
                <div key={p.key}>
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium">Player {i + 1}</p>
                      {handLabel ? (
                        <p className="truncate text-[12px] text-ink-3">{handLabel}</p>
                      ) : null}
                    </div>
                    <p className="num text-[30px] font-semibold leading-none tracking-tight">
                      {r ? formatPercent(r.equity) : '—'}
                    </p>
                  </div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
                    <div
                      className={cn(
                        'h-full rounded-full transition-[width] duration-500',
                        SERIES[i],
                      )}
                      style={{ width: `${(r?.equity ?? 0) * 100}%` }}
                    />
                  </div>
                  {r ? (
                    <p className="num mt-1.5 text-[12px] text-ink-3">
                      win {formatPercent(r.win)} · tie {formatPercent(r.tie)}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
          {result ? (
            <p className="num mt-6 border-t border-line pt-4 text-[12px] text-ink-3">
              {result.exact
                ? `Exact · ${formatInt(result.samples)} ${result.samples === 1 ? 'board' : 'boards'} · ${(engine.ms / 1000).toFixed(2)} s`
                : `Monte Carlo · ${formatInt(result.samples)} runouts · ±${(Math.max(...result.stdError) * 196).toFixed(2)}% · ${(engine.ms / 1000).toFixed(2)} s`}
            </p>
          ) : null}
        </Panel>
      </div>
    </Page>
  )
}
