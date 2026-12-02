import { cn } from '../lib/cn.ts'

export type Seat6 = 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB'
const ORDER: Seat6[] = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB']

/**
 * The six seats of a 6-max table in betting order, with yours highlighted:
 * everyone before you has folded, everyone after you still acts.
 */
export function SeatStrip({ seat, className }: { seat: Seat6; className?: string }) {
  const you = ORDER.indexOf(seat)
  const behind = ORDER.length - you - 1
  return (
    <ol
      aria-label={`You are in the ${seat}. ${you === 0 ? 'You act first' : 'Everyone before you folded'}; ${behind} ${behind === 1 ? 'player acts' : 'players act'} after you.`}
      className={cn('grid grid-cols-6 gap-1.5', className)}
    >
      {ORDER.map((s, i) => (
        <li
          key={s}
          aria-hidden
          className={cn(
            'flex flex-col items-center rounded-md border px-1 py-1.5 text-center',
            i < you && 'border-line bg-surface text-ink-3',
            i === you &&
              'border-brand bg-brand-soft text-brand-text shadow-[0_0_0_1px_var(--c-brand)]',
            i > you && 'border-line bg-raised text-ink-2',
          )}
        >
          <span className="num text-[13px] font-semibold leading-tight">{s}</span>
          <span className="text-[10px] leading-tight">
            {i < you ? 'Folded' : i === you ? 'You' : 'To act'}
          </span>
        </li>
      ))}
    </ol>
  )
}
