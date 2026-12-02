import { useMemo, useState } from 'react'
import { Page } from '../../app/AppShell.tsx'
import { CardPicker } from '../../components/CardPicker.tsx'
import { parseCards, type Card } from '../../engine/cards.ts'
import {
  CATEGORY_NAMES,
  Category,
  categoryOf,
  describeHand,
  evaluate,
} from '../../engine/evaluator.ts'
import { hitProbability, ruleOf2And4 } from '../../engine/odds.ts'
import { drawOuts, trueOuts } from '../../engine/outs.ts'
import { cn } from '../../lib/cn.ts'
import { formatPercent } from '../../lib/format.ts'
import { CardSlotButton, Panel, ToolHeader } from './parts.tsx'

const TARGETS = [
  Category.Pair,
  Category.TwoPair,
  Category.Trips,
  Category.Straight,
  Category.Flush,
  Category.FullHouse,
]

const initial = () => {
  const [a, b, c, d, e] = parseCards('Jh Th 9h 8h 2c')
  return { hero: [a!, b!] as (Card | null)[], board: [c!, d!, e!, null, null] as (Card | null)[] }
}

export function OutsTool() {
  const [hero, setHero] = useState<(Card | null)[]>(() => initial().hero)
  const [board, setBoard] = useState<(Card | null)[]>(() => initial().board)
  const [villain, setVillain] = useState<(Card | null)[]>([null, null])
  const [selected, setSelected] = useState<Category | 'true'>(Category.Straight)

  const known = <T,>(xs: (T | null)[]) => xs.filter((x): x is T => x !== null)
  const heroCards = known(hero)
  const boardCards = known(board)
  const villainCards = known(villain)
  const used = [...heroCards, ...boardCards, ...villainCards]
  const withVillain = villainCards.length === 2
  const cardsToCome = boardCards.length === 3 ? 2 : 1

  const analysis = useMemo(() => {
    const h = hero.filter((x): x is Card => x !== null)
    const b = board.filter((x): x is Card => x !== null)
    const v = villain.filter((x): x is Card => x !== null)
    if (h.length !== 2 || (b.length !== 3 && b.length !== 4)) return null
    const current = categoryOf(evaluate([...h, ...b]))
    const rows = TARGETS.filter((t) => t > current)
      .map((target) => ({ target, outs: drawOuts(h, b, target).outs }))
      .filter((r) => r.outs.length > 0)
    const truth = v.length === 2 ? trueOuts(h, v, b) : null
    return { current, rows, truth, unseen: 52 - 2 - b.length }
  }, [hero, board, villain])

  const shown =
    analysis &&
    (selected === 'true'
      ? analysis.truth?.winning
      : analysis.rows.find((r) => r.target === selected)?.outs)

  return (
    <Page width="lg">
      <ToolHeader
        title="Outs calculator"
        description="Every card that improves your hand, with the rule-of-thumb and exact odds side by side."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-4">
          <Panel step={1} title="Your hand">
            <div className="flex gap-2">
              {hero.map((c, i) => (
                <CardSlotButton
                  key={i}
                  label={`Your card ${i + 1}`}
                  card={c}
                  dead={used}
                  onChange={(x) => setHero((h) => h.map((y, j) => (j === i ? x : y)))}
                />
              ))}
            </div>
          </Panel>
          <Panel
            step={2}
            title="Board"
            action={<span className="text-[12px] text-ink-3">Flop or turn</span>}
          >
            <div className="flex flex-wrap gap-2">
              {board.slice(0, 4).map((c, i) => (
                <CardSlotButton
                  key={i}
                  label={i < 3 ? `Flop card ${i + 1}` : 'Turn'}
                  card={c}
                  dead={used}
                  onChange={(x) => setBoard((b) => b.map((y, j) => (j === i ? x : y)))}
                />
              ))}
            </div>
          </Panel>
          <Panel
            step={3}
            title="Villain’s hand"
            action={<span className="text-[12px] text-ink-3">Optional</span>}
          >
            <div className="flex gap-2">
              {villain.map((c, i) => (
                <CardSlotButton
                  key={i}
                  size="sm"
                  label={`Villain card ${i + 1}`}
                  card={c}
                  dead={used}
                  onChange={(x) => {
                    setVillain((v) => v.map((y, j) => (j === i ? x : y)))
                    setSelected('true')
                  }}
                />
              ))}
            </div>
            <p className="mt-3 text-[13px] text-ink-2">
              Add it to see which outs actually win, and which are dirty.
            </p>
          </Panel>
        </div>

        <Panel title="Outs">
          {!analysis ? (
            <p className="rounded-md bg-raised px-3 py-2.5 text-[14px] text-ink-2">
              Choose your two cards and a flop (or flop and turn).
            </p>
          ) : (
            <>
              <p className="text-[14px] text-ink-2">
                You have{' '}
                <span className="font-medium text-ink">
                  {describeHand(evaluate([...heroCards, ...boardCards])).toLowerCase()}
                </span>
                . {cardsToCome === 2 ? 'Two cards to come.' : 'One card to come.'}
              </p>
              <table className="mt-4 w-full text-left text-[14px]">
                <thead>
                  <tr className="text-[12px] text-ink-3">
                    <th className="pb-2 font-medium">Improve to</th>
                    <th className="pb-2 text-right font-medium">Outs</th>
                    <th className="pb-2 text-right font-medium">Next card</th>
                    {cardsToCome === 2 ? (
                      <th className="pb-2 text-right font-medium">By river</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="num">
                  {analysis.truth ? (
                    <OutsRow
                      label="Win vs villain"
                      outs={analysis.truth.winning.length}
                      unseen={analysis.unseen - 2}
                      cards={cardsToCome}
                      active={selected === 'true'}
                      onSelect={() => setSelected('true')}
                    />
                  ) : null}
                  {analysis.rows.map((r) => (
                    <OutsRow
                      key={r.target}
                      label={`${CATEGORY_NAMES[r.target]} or better`}
                      outs={r.outs.length}
                      unseen={analysis.unseen - (withVillain ? 2 : 0)}
                      cards={cardsToCome}
                      active={selected === r.target}
                      onSelect={() => setSelected(r.target)}
                    />
                  ))}
                </tbody>
              </table>
              {analysis.rows.length === 0 && !analysis.truth ? (
                <p className="mt-3 text-[14px] text-ink-2">
                  No card improves this hand to a better category.
                </p>
              ) : null}
              <div className="mt-5">
                <p className="mb-2 text-[12px] text-ink-3">
                  {shown ? `${shown.length} highlighted` : 'Select a row to highlight its outs'}
                </p>
                <CardPicker
                  selected={[]}
                  dead={used}
                  readOnly
                  marked={shown ? { correct: shown, missed: [], wrong: [] } : undefined}
                />
              </div>
            </>
          )}
        </Panel>
      </div>
    </Page>
  )
}

function OutsRow({
  label,
  outs,
  unseen,
  cards,
  active,
  onSelect,
}: {
  label: string
  outs: number
  unseen: number
  cards: 1 | 2
  active: boolean
  onSelect: () => void
}) {
  return (
    <tr
      onClick={onSelect}
      className={cn(
        'cursor-pointer border-t border-line transition-colors hover:bg-hover',
        active && 'bg-brand-soft hover:bg-brand-soft',
      )}
    >
      <td className="py-2.5 pl-2 font-sans">
        <button type="button" onClick={onSelect} aria-pressed={active} className="text-left">
          {label}
        </button>
      </td>
      <td className="py-2.5 text-right font-semibold">{outs}</td>
      <td className="py-2.5 text-right">
        {formatPercent(hitProbability(outs, unseen, 1))}
        <span className="block text-[11px] text-ink-3">
          ≈ {formatPercent(ruleOf2And4(outs, 1), 0)}
        </span>
      </td>
      {cards === 2 ? (
        <td className="py-2.5 pr-2 text-right">
          {formatPercent(hitProbability(outs, unseen, 2))}
          <span className="block text-[11px] text-ink-3">
            ≈ {formatPercent(ruleOf2And4(outs, 2), 0)}
          </span>
        </td>
      ) : null}
    </tr>
  )
}
