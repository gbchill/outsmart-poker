import { useState } from 'react'
import { Page } from '../../app/AppShell.tsx'
import {
  breakEvenFoldFrequency,
  evCall,
  impliedOddsNeeded,
  minimumDefenseFrequency,
  optimalBluffShare,
} from '../../engine/ev.ts'
import { potOddsRatio, requiredEquity } from '../../engine/odds.ts'
import { cn } from '../../lib/cn.ts'
import { formatMoney, formatPercent, formatRatio } from '../../lib/format.ts'
import { Field, ResultCard, ResultRow, Segmented, ToolHeader, UnitInput } from './parts.tsx'

// Exact fractions: a third of $100 is $33.33, which needs 20% like the lessons teach.
const SIZES = [
  { value: String(1 / 3), label: '⅓' },
  { value: '0.5', label: '½' },
  { value: String(2 / 3), label: '⅔' },
  { value: '0.75', label: '¾' },
  { value: '1', label: 'Pot' },
  { value: '2', label: '2×' },
]

const num = (s: string) => {
  const v = Number(s)
  return Number.isFinite(v) && v >= 0 ? v : 0
}

export function PotOddsTool() {
  const [pot, setPot] = useState('100')
  const [bet, setBet] = useState('50')
  const [equity, setEquity] = useState('')
  const potN = num(pot)
  const betN = num(bet)
  const size =
    SIZES.find((s) => potN > 0 && Math.abs(betN - potN * Number(s.value)) < 0.5)?.value ?? ''
  const valid = potN > 0 && betN > 0
  const req = valid ? requiredEquity(potN, betN) : 0
  const eqN = equity === '' ? null : Math.min(100, num(equity)) / 100
  const ev = eqN !== null && valid ? evCall(potN, betN, eqN) : null
  const implied = eqN !== null && eqN > 0 && valid ? impliedOddsNeeded(potN, betN, eqN) : null

  return (
    <Page width="lg">
      <ToolHeader
        title="Pot odds & EV"
        description="How much equity a call needs, what a bet asks you to defend, and what a call is worth."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-5 rounded-xl border border-line bg-surface p-5 sm:p-6">
          <Field label="Pot before the bet" htmlFor="pot">
            <UnitInput id="pot" value={pot} onChange={setPot} prefix="$" />
          </Field>
          <Field label="Villain’s bet" htmlFor="bet">
            <UnitInput id="bet" value={bet} onChange={setBet} prefix="$" />
            <Segmented
              label="Bet as a fraction of the pot"
              value={size}
              options={SIZES}
              onChange={(v) => setBet(String(Math.round(potN * Number(v) * 100) / 100))}
            />
          </Field>
          <Field label="Your equity" hint="Optional. Your chance to win if you call." htmlFor="eq">
            <UnitInput
              id="eq"
              value={equity}
              onChange={setEquity}
              suffix="%"
              placeholder="e.g. 35"
              max={100}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-4">
          <ResultCard
            className={cn(
              ev !== null &&
                (ev >= 0 ? 'border-brand/40 bg-brand-soft' : 'border-red/30 bg-red-soft'),
            )}
          >
            <p className="text-[13px] font-medium text-ink-2">Equity needed to call</p>
            <p className="num mt-1 text-[56px] font-semibold leading-none tracking-[-0.03em]">
              {valid ? formatPercent(req) : '—'}
            </p>
            {valid ? (
              <p className="mt-2 text-[14px] text-ink-2">
                Call {formatMoney(betN)} to win {formatMoney(potN + betN)}.
              </p>
            ) : (
              <p className="mt-2 text-[14px] text-ink-2">Enter a pot and a bet.</p>
            )}
            {valid ? <EquityBar required={req} equity={eqN} /> : null}
            {ev !== null ? (
              <p
                className={cn(
                  'mt-4 text-[15px] font-semibold',
                  ev >= 0 ? 'text-brand-text' : 'text-red-text',
                )}
              >
                {ev >= 0 ? 'Calling is profitable' : 'Calling loses money'}: {ev >= 0 ? '+' : ''}
                {formatMoney(Math.round(ev * 100) / 100)} per call on average.
              </p>
            ) : null}
          </ResultCard>

          <ResultCard>
            <ResultRow
              label="Pot odds"
              value={valid ? formatRatio(potOddsRatio(potN, betN)) : '—'}
              hint="What you can win : what it costs"
            />
            <ResultRow
              label="Minimum defense frequency"
              value={valid ? formatPercent(minimumDefenseFrequency(potN, betN)) : '—'}
              hint="Defend at least this often or any bluff profits"
            />
            <ResultRow
              label="Bluff break-even"
              value={valid ? formatPercent(breakEvenFoldFrequency(potN, betN)) : '—'}
              hint="How often a pure bluff of this size must work"
            />
            <ResultRow
              label="Balanced bluff share (river)"
              value={valid ? formatPercent(optimalBluffShare(potN, betN)) : '—'}
              hint="Bluffs in a polarized betting range"
            />
            {implied !== null ? (
              <ResultRow
                label="Implied odds needed"
                value={implied === 0 ? 'None' : formatMoney(Math.round(implied))}
                hint="Extra you must win later when you hit"
              />
            ) : null}
          </ResultCard>

          {valid ? (
            <details className="group rounded-xl border border-line bg-surface p-5 text-[14px]">
              <summary className="cursor-pointer list-none font-medium text-ink marker:hidden">
                How it’s calculated
              </summary>
              <div className="num mt-4 flex flex-col gap-2 text-[13px] text-ink-2">
                <p>
                  Required equity = call ÷ final pot = {betN} ÷ ({potN} + {betN} + {betN}) ={' '}
                  {formatPercent(req)}
                </p>
                <p>
                  MDF = pot ÷ (pot + bet) = {potN} ÷ {potN + betN} ={' '}
                  {formatPercent(minimumDefenseFrequency(potN, betN))}
                </p>
                {eqN !== null ? (
                  <p>
                    EV(call) = equity × final pot − call = {formatPercent(eqN)} × {potN + 2 * betN}{' '}
                    − {betN} = {formatMoney(Math.round((ev ?? 0) * 100) / 100)}
                  </p>
                ) : null}
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </Page>
  )
}

/** Required equity as a marker on a 0–100% track; your equity fills up to it. */
function EquityBar({ required, equity }: { required: number; equity: number | null }) {
  const good = equity !== null && equity >= required
  return (
    <div className="mt-5" aria-hidden>
      <div className="relative h-2.5 rounded-full bg-line">
        {equity !== null ? (
          <div
            className={cn(
              'absolute inset-y-0 left-0 rounded-full transition-[width] duration-500',
              good ? 'bg-brand' : 'bg-red',
            )}
            style={{ width: `${Math.min(100, equity * 100)}%` }}
          />
        ) : null}
        <div
          className="absolute -top-1.5 h-5.5 w-0.5 rounded-full bg-ink"
          style={{ left: `${required * 100}%` }}
        />
      </div>
      <div className="num mt-2 flex justify-between text-[11px] text-ink-3">
        <span>0%</span>
        <span>needed {formatPercent(required)}</span>
        <span>100%</span>
      </div>
    </div>
  )
}
