import { useState } from 'react'
import { Page } from '../../app/AppShell.tsx'
import { RampLegend, RangeGrid } from '../../components/RangeGrid.tsx'
import { Segmented } from '../../components/Segmented.tsx'
import { StackSlider } from '../../components/StackSlider.tsx'
import { ALL_CLASSES, comboCount } from '../../engine/combos.ts'
import {
  MAX_STACK,
  MIN_STACK,
  callFrequency,
  chartSummary,
  playedStacks,
  pushFrequency,
  stackRangesText,
} from '../../engine/pushfoldCharts.ts'
import { formatInt, formatPercent } from '../../lib/format.ts'
import { ToolHeader } from './parts.tsx'

type Side = 'push' | 'call'

const bb = (n: number) => `${n}bb`

export function PushFoldTool() {
  const [side, setSide] = useState<Side>('push')
  const [stack, setStack] = useState(10)
  const freq = side === 'push' ? pushFrequency : callFrequency
  const summary = chartSummary(stack)
  const share = side === 'push' ? summary.pushShare : summary.callShare
  const combos = Math.round(ALL_CLASSES.reduce((s, c) => s + freq(c, stack) * comboCount(c), 0))
  const verb = side === 'push' ? 'shove' : 'call'

  const describe = (cls: string) => {
    const f = freq(cls, stack)
    const now =
      f >= 0.995 ? `${verb} always` : f <= 0.005 ? 'fold' : `${verb} ${Math.round(f * 100)}%`
    return `${cls} · ${now} at ${bb(stack)} · ${side === 'push' ? 'shoved' : 'called'} at ${stackRangesText(playedStacks(cls, side))}`
  }

  return (
    <Page width="lg">
      <ToolHeader
        title="Push/fold charts"
        description="Heads-up Nash ranges for short stacks: when the small blind shoves and when the big blind calls, from 1 to 25 big blinds."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <section className="flex flex-col gap-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
          <Segmented
            label="Show"
            value={side}
            onChange={setSide}
            options={[
              { value: 'push', label: 'SB shoves' },
              { value: 'call', label: 'BB calls' },
            ]}
          />
          <div>
            <p className="text-[13px] text-ink-2">
              {side === 'push' ? 'Small blind shoves' : 'Big blind calls a shove with'}
            </p>
            <p className="mt-1 text-[48px] font-semibold leading-none tracking-[-0.03em]">
              {formatPercent(share)}
            </p>
            <p className="num mt-2 text-[13px] text-ink-2">
              of hands at {bb(stack)} · {formatInt(combos)} of 1,326 combos
            </p>
          </div>
          <div>
            <p className="text-[13px] font-medium text-ink">Effective stack</p>
            <StackSlider
              value={stack}
              onChange={setStack}
              min={MIN_STACK}
              max={MAX_STACK}
              stops={[5, 10, 15, 20, 25]}
              label="Effective stack in big blinds"
              format={bb}
            />
          </div>
          <dl className="grid grid-cols-2 gap-3 border-t border-line pt-5 text-[13px]">
            <div>
              <dt className="text-ink-3">Small blind’s average</dt>
              <dd className="num mt-0.5 text-[15px] font-semibold">
                {summary.value >= 0 ? '+' : '−'}
                {Math.abs(summary.value).toFixed(3)}bb a hand
              </dd>
            </div>
            <div>
              <dt className="text-ink-3">Distance from Nash</dt>
              <dd className="num mt-0.5 text-[15px] font-semibold">
                ≈ {summary.exploitability.toFixed(4)}bb
              </dd>
            </div>
          </dl>
          <p className="text-[12px] leading-relaxed text-ink-3">
            Small blind posts 0.5bb, big blind 1bb, no antes; it’s shove or fold. Solved on
            Outsmart’s own engine (CFR+ over a 169 × 169 equity table). At equilibrium neither
            player can gain by changing strategy, even knowing the other’s exactly. Past about 10bb,
            real play also limps and raises small, so the deeper charts answer the shove-or-fold
            game only.
          </p>
        </section>

        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold">
              {side === 'push' ? 'Shoving range' : 'Calling range'} at {bb(stack)}
            </h2>
            <RampLegend low="Never" high="Always" />
          </div>
          <RangeGrid
            value={(cls) => freq(cls, stack)}
            describe={describe}
            label={`${side === 'push' ? 'Shoving' : 'Calling'} range at ${bb(stack)}`}
            hint="Hover a hand, or use the arrow keys, to see when it’s played."
          />
        </section>
      </div>
    </Page>
  )
}
