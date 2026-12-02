import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

/** A labelled figure in a row: "Accuracy ........ 92%". */
export function StatRow({
  icon: Icon,
  label,
  value,
  tone = 'ink',
}: {
  icon?: LucideIcon
  label: string
  value: ReactNode
  tone?: 'ink' | 'gold' | 'brand'
}) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-line bg-surface px-4 py-3">
      {Icon ? (
        <span
          className={cn(
            'grid size-8 place-items-center rounded-full',
            tone === 'gold'
              ? 'bg-gold-soft text-gold-text'
              : tone === 'brand'
                ? 'bg-brand-soft text-brand-text'
                : 'bg-raised text-ink-2',
          )}
        >
          <Icon size={16} strokeWidth={2.25} />
        </span>
      ) : null}
      <span className="flex-1 text-sm text-ink-2">{label}</span>
      <span className="num text-[17px] font-semibold text-ink">{value}</span>
    </div>
  )
}

/** A compact tile with a big figure: used in profile and tools. */
export function StatTile({
  label,
  value,
  hint,
  className,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('rounded-lg border border-line bg-surface p-4', className)}>
      <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-3">{label}</p>
      <p className="num mt-1.5 text-[28px] font-semibold leading-none tracking-tight text-ink">
        {value}
      </p>
      {hint ? <p className="mt-2 text-[13px] text-ink-2">{hint}</p> : null}
    </div>
  )
}
