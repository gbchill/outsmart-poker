import { ChevronRight, X } from 'lucide-react'
import { Popover, ToggleGroup } from 'radix-ui'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CardPicker } from '../../components/CardPicker.tsx'
import { CardSlot, PlayingCard, type CardSize } from '../../components/PlayingCard.tsx'
import { cardName, type Card } from '../../engine/cards.ts'
import { cn } from '../../lib/cn.ts'

/** Labelled form row, with optional helper text. */
export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string
  hint?: ReactNode
  htmlFor?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-ink">
        {label}
      </label>
      {hint ? <p className="-mt-1 text-[12px] text-ink-3">{hint}</p> : null}
      {children}
    </div>
  )
}

/** Number input with a prefix or suffix unit inside the box (like "$" or "%"). */
export function UnitInput({
  id,
  value,
  onChange,
  prefix,
  suffix,
  placeholder,
  min = 0,
  max,
  step,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  prefix?: string
  suffix?: string
  placeholder?: string
  min?: number
  max?: number
  step?: number
}) {
  return (
    <div className="flex h-12 items-center gap-2 rounded-md border border-line bg-raised px-3.5 transition-colors focus-within:border-ink-3">
      {prefix ? <span className="num text-[16px] text-ink-3">{prefix}</span> : null}
      <input
        id={id}
        type="number"
        inputMode="decimal"
        value={value}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="num w-full min-w-0 flex-1 bg-transparent text-[18px] font-medium text-ink outline-none placeholder:text-ink-3/70 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      {suffix ? <span className="num text-[15px] text-ink-3">{suffix}</span> : null}
    </div>
  )
}

/** Quick-pick chips, like the 25/50/75/100% row on an order form. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T | ''
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  label: string
}) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
      className="grid grid-flow-col gap-1 rounded-md border border-line bg-raised p-1"
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          className="h-8 rounded-sm text-[14px] font-medium text-ink-2 transition-colors hover:text-ink data-[state=on]:bg-surface data-[state=on]:text-ink data-[state=on]:shadow-[0_0_0_1px_var(--c-line-strong)]"
        >
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}

/**
 * A card slot you click to choose a card from the deck. Cards used
 * elsewhere in the calculator are disabled in the picker.
 */
export function CardSlotButton({
  card,
  onChange,
  dead,
  size = 'md',
  label,
}: {
  card: Card | null
  onChange: (c: Card | null) => void
  dead: readonly Card[]
  size?: CardSize
  label: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={
            card === null ? `${label}: choose a card` : `${label}: ${cardName(card)}. Change`
          }
          className="rounded-[8px] outline-offset-2 transition-transform hover:-translate-y-0.5"
        >
          {card === null ? (
            <span className="relative block">
              <CardSlot size={size} className="border-line-strong bg-raised/60" />
              <span className="absolute inset-0 grid place-items-center text-[20px] text-ink-3">
                +
              </span>
            </span>
          ) : (
            <PlayingCard card={card} size={size} />
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="z-40 w-[min(560px,calc(100vw-24px))] rounded-xl border border-line bg-surface p-4 shadow-pop outline-none data-[state=open]:animate-[fade-in_120ms_ease-out]"
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[13px] font-medium text-ink">{label}</p>
            {card !== null ? (
              <button
                type="button"
                onClick={() => {
                  onChange(null)
                  setOpen(false)
                }}
                className="flex items-center gap-1 rounded-sm px-2 py-1 text-[12px] text-ink-2 hover:bg-hover hover:text-ink"
              >
                <X size={14} /> Clear
              </button>
            ) : null}
          </div>
          <CardPicker
            selected={card === null ? [] : [card]}
            dead={dead.filter((c) => c !== card)}
            onToggle={(c) => {
              onChange(c === card ? null : c)
              setOpen(false)
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** The results panel: a quiet card with one headline figure. */
export function ResultCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-xl border border-line bg-surface p-5 sm:p-6', className)}>
      {children}
    </div>
  )
}

export function ResultRow({
  label,
  value,
  hint,
}: {
  label: string
  value: ReactNode
  hint?: string
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-3 first:border-t-0">
      <div>
        <p className="text-[14px] text-ink">{label}</p>
        {hint ? <p className="text-[12px] text-ink-3">{hint}</p> : null}
      </div>
      <p className="num shrink-0 text-[17px] font-semibold text-ink">{value}</p>
    </div>
  )
}

/** Panel with a numbered heading, for step-by-step tools. */
export function Panel({
  step,
  title,
  children,
  action,
}: {
  step?: number
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold">
          {step ? (
            <span className="num grid size-5 place-items-center rounded-full bg-raised text-[11px] text-ink-2">
              {step}
            </span>
          ) : null}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function ToolHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1 text-[13px] text-ink-3">
        <Link to="/tools" className="hover:text-ink">
          Tools
        </Link>
        <ChevronRight size={14} />
        <span className="text-ink-2">{title}</span>
      </nav>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{title}</h1>
      <p className="mt-1 max-w-prose text-[15px] text-ink-2">{description}</p>
    </div>
  )
}
