import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Page } from '../../app/AppShell.tsx'
import { RangeGrid } from '../../components/RangeGrid.tsx'
import { Segmented } from '../../components/Segmented.tsx'
import {
  PLAYERS_BEHIND,
  RFI,
  RFI_NOTATION,
  RFI_PERCENT,
  SEAT_NAMES,
  SEATS,
  firstSeatOpening,
  type Seat,
} from '../../curriculum/data/rfi-ranges.ts'
import { rangeComboCount } from '../../engine/ranges.ts'
import { formatInt, formatPercent } from '../../lib/format.ts'
import { ToolHeader } from './parts.tsx'

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** The seat whose range this one builds on (the next tighter seat). */
const BUILDS_ON: Record<Seat, Seat | null> = { UTG: null, HJ: 'UTG', CO: 'HJ', BTN: 'CO', SB: 'CO' }

export function OpeningRangesTool() {
  const [seat, setSeat] = useState<Seat>('CO')
  const [copied, setCopied] = useState(false)
  const range = RFI[seat]
  const base = BUILDS_ON[seat]
  const added = base ? [...range].filter((c) => !RFI[base].has(c)).length : range.size
  const combos = rangeComboCount(range)

  // Hands the tighter seat already opens are full strength; hands this seat adds are lighter.
  const value = (cls: string) => (!range.has(cls) ? 0 : base && !RFI[base].has(cls) ? 0.45 : 1)

  const describe = (cls: string) => {
    const first = firstSeatOpening(cls)
    if (!range.has(cls))
      return `${cls} · fold from the ${SEAT_NAMES[seat]}${first ? ` · opened from the ${SEAT_NAMES[first]}` : ''}`
    return `${cls} · open from the ${SEAT_NAMES[seat]}${first && first !== seat ? ` · already from the ${SEAT_NAMES[first]}` : ''}`
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(RFI_NOTATION[seat])
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked: the text is selectable anyway */
    }
  }

  return (
    <Page width="lg">
      <ToolHeader
        title="Opening ranges"
        description="Which hands to raise when everyone before you folds, seat by seat, at a 6-max table with 100bb."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <section className="flex flex-col gap-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
          <Segmented
            label="Seat"
            value={seat}
            onChange={setSeat}
            options={SEATS.map((s) => ({ value: s, label: s }))}
          />
          <div>
            <p className="text-[13px] text-ink-2">{capitalize(SEAT_NAMES[seat])} opens</p>
            <p className="mt-1 text-[48px] font-semibold leading-none tracking-[-0.03em]">
              {formatPercent(RFI_PERCENT[seat])}
            </p>
            <p className="num mt-2 text-[13px] text-ink-2">
              of hands · {formatInt(combos)} of 1,326 combos · {PLAYERS_BEHIND[seat]}{' '}
              {PLAYERS_BEHIND[seat] === 1 ? 'player' : 'players'} behind
            </p>
          </div>
          {base ? (
            <p className="text-[14px] leading-relaxed text-ink-2">
              Everything the {SEAT_NAMES[base]} opens, plus{' '}
              <span className="font-semibold text-ink">{added} more hands</span>, shown lighter on
              the grid.
            </p>
          ) : (
            <p className="text-[14px] leading-relaxed text-ink-2">
              The tightest seat: five players can still wake up with a hand behind you.
            </p>
          )}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[13px] font-medium text-ink">In range notation</p>
              <button
                type="button"
                onClick={() => void copy()}
                className="inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-[12px] font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="num select-all rounded-md border border-line bg-raised px-3 py-2.5 text-[13px] leading-relaxed text-ink">
              {RFI_NOTATION[seat]}
            </p>
          </div>
          <p className="text-[12px] leading-relaxed text-ink-3">
            A simplified baseline written for Outsmart, not solver output. Real strategies mix some
            hands and adjust to the players behind you.
          </p>
        </section>

        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold">
              {capitalize(SEAT_NAMES[seat])} opening range
            </h2>
            <div className="flex items-center gap-3 text-[12px] text-ink-3" aria-hidden>
              {base ? (
                <>
                  <span className="flex items-center gap-1.5">
                    <span className="size-3 rounded-[2px] bg-seq-5" /> From the {base}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-3 rounded-[2px] bg-seq-3" /> Added here
                  </span>
                </>
              ) : (
                <span className="flex items-center gap-1.5">
                  <span className="size-3 rounded-[2px] bg-seq-5" /> Open
                </span>
              )}
            </div>
          </div>
          <RangeGrid
            value={value}
            describe={describe}
            label={`${SEAT_NAMES[seat]} opening range`}
            hint="Hover a hand, or use the arrow keys, to see which seat first opens it."
          />
        </section>
      </div>
    </Page>
  )
}
