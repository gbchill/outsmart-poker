import { Slot } from 'radix-ui'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'amber' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-brand-ink hover:bg-brand-hover shadow-[inset_0_-2px_0_rgb(0_0_0/0.18)] active:shadow-none active:translate-y-px',
  secondary:
    'bg-raised text-ink border border-line hover:bg-hover hover:border-line-strong active:translate-y-px',
  ghost: 'text-ink-2 hover:text-ink hover:bg-hover',
  amber:
    'bg-amber text-amber-ink hover:brightness-105 shadow-[inset_0_-2px_0_rgb(0_0_0/0.18)] active:shadow-none active:translate-y-px',
  danger: 'bg-red-soft text-red-text hover:brightness-110 border border-red/30',
}

const SIZE: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-sm',
  md: 'h-10 px-4 text-sm gap-2 rounded-md',
  lg: 'h-12 px-5 text-[15px] gap-2 rounded-md',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
  asChild?: boolean
  /** Keyboard shortcut shown inside the button on pointer devices. */
  shortcut?: string
  children?: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  block,
  asChild,
  shortcut,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      type={asChild ? undefined : type}
      className={cn(
        'inline-flex select-none items-center justify-center whitespace-nowrap font-semibold tracking-[-0.005em]',
        'transition-[background-color,border-color,color,transform,filter] duration-150',
        'disabled:pointer-events-none disabled:opacity-40',
        VARIANT[variant],
        SIZE[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {asChild ? (
        children
      ) : (
        <>
          {children}
          {shortcut ? (
            <Kbd className="ml-1 hidden opacity-70 [@media(pointer:fine)]:inline-flex">
              {shortcut}
            </Kbd>
          ) : null}
        </>
      )}
    </Comp>
  )
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'num inline-flex h-5 min-w-5 items-center justify-center rounded-xs border border-current/25 px-1 text-[11px] font-medium leading-none',
        className,
      )}
    >
      {children}
    </kbd>
  )
}

export function IconButton({
  label,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-grid size-9 place-items-center rounded-md text-ink-2 transition-colors hover:bg-hover hover:text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
