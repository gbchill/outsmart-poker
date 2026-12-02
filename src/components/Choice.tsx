import { Check, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

export type ChoiceState = 'idle' | 'selected' | 'correct' | 'incorrect' | 'muted'

/** One multiple-choice answer. Shows its keyboard number on pointer devices. */
export function Choice({
  index,
  state = 'idle',
  onSelect,
  disabled,
  children,
  className,
}: {
  index: number
  state?: ChoiceState
  onSelect?: () => void
  disabled?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={state === 'selected'}
      data-answer=""
      className={cn(
        'group flex w-full items-center gap-3 rounded-md border px-4 py-3.5 text-left text-[15px] font-medium',
        'transition-[background-color,border-color,transform,box-shadow] duration-150',
        state === 'idle' &&
          'border-line bg-surface hover:border-line-strong hover:bg-raised active:translate-y-px',
        state === 'selected' && 'border-ink-2 bg-raised shadow-[0_0_0_1px_var(--c-ink-2)]',
        state === 'correct' && 'border-brand bg-brand-soft shadow-[0_0_0_1px_var(--c-brand)]',
        state === 'incorrect' && 'border-amber bg-amber-soft shadow-[0_0_0_1px_var(--c-amber)]',
        state === 'muted' && 'border-line bg-surface opacity-55',
        'disabled:cursor-default',
        className,
      )}
    >
      <span
        className={cn(
          'num grid size-6 shrink-0 place-items-center rounded-[5px] border text-[12px] font-semibold',
          state === 'correct'
            ? 'border-brand bg-brand text-brand-ink'
            : state === 'selected'
              ? 'border-ink bg-ink text-bg'
              : state === 'incorrect'
                ? 'border-amber bg-amber text-amber-ink'
                : 'border-line-strong text-ink-3',
        )}
      >
        {state === 'correct' ? (
          <Check size={14} strokeWidth={3} />
        ) : state === 'incorrect' ? (
          <X size={14} strokeWidth={3} />
        ) : (
          index
        )}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </button>
  )
}
