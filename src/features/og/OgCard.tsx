import { ChipStack } from '../../components/Chips.tsx'
import { FeltTable } from '../../components/FeltTable.tsx'
import { Logo } from '../../components/Logo.tsx'
import { requiredEquity } from '../../engine/odds.ts'
import { formatPercent } from '../../lib/format.ts'
import { SITE_URL } from '../../seo/site.ts'
import { demoHand } from '../landing/demo.ts'

/**
 * The 1200 × 630 share image, drawn with the app's own components (dev only).
 * `npm run og` screenshots this route into public/og-image.png.
 */
export default function OgCard() {
  const hand = demoHand(0)
  const table = hand.table!
  const outs = hand.answer.length
  // "13 − 4 = 9 outs" → "13 − 4": the arithmetic from the hand's own worked solution.
  const math = hand.solution.at(-1)?.math?.replace(/\s*=.*$/, '')
  const pot = 120
  const bet = 60
  const site = SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, '')
  return (
    <div
      data-og-ready
      className="grid h-[630px] w-[1200px] grid-cols-[minmax(0,1fr)_470px] items-center gap-12 overflow-hidden bg-bg px-[72px]"
    >
      <div className="flex h-full flex-col justify-center py-16">
        <Logo size="lg" />
        <h1 className="mt-10 text-balance font-display text-[86px] leading-[0.92] tracking-[-0.015em] text-ink">
          The math behind every call.
        </h1>
        <p className="mt-7 max-w-[30rem] text-[25px] leading-snug text-ink-2">
          Free lessons on outs, pot odds, equity and push/fold.
        </p>
        <p className="num mt-auto pt-10 text-[17px] text-ink-3">{site}</p>
      </div>
      <div className="flex flex-col gap-4">
        <FeltTable
          hero={table.hero}
          board={table.board}
          slots={5}
          highlight={[]}
          villain="hidden"
          pot={pot}
          villainBet={bet}
        />
        <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-6 py-5">
          <div>
            <p className="text-[15px] text-ink-2">{hand.context}</p>
            <p className="num mt-1 text-[30px] font-semibold leading-none text-ink">
              {outs} outs{' '}
              {math ? <span className="text-[20px] font-normal text-ink-3">{math}</span> : null}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[15px] text-ink-2">A call needs</p>
            <p className="num mt-1 flex items-center justify-end gap-2 text-[30px] font-semibold leading-none text-brand-text">
              <ChipStack count={2} size={20} /> {formatPercent(requiredEquity(pot, bet))}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
