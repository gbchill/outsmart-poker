import { Switch as RadixSwitch } from 'radix-ui'
import { cn } from '../lib/cn.ts'

/** An on/off setting. Brand green when on; the thumb slides with the state. */
export function Switch({
  checked,
  onCheckedChange,
  label,
  id,
  className,
}: {
  checked: boolean
  onCheckedChange: (on: boolean) => void
  /** Accessible name when no visible <label htmlFor> points at it. */
  label?: string
  id?: string
  className?: string
}) {
  return (
    <RadixSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={label}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors',
        'bg-line-strong data-[state=checked]:bg-brand',
        className,
      )}
    >
      <RadixSwitch.Thumb className="block size-6 translate-x-0.5 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.3)] transition-transform duration-150 data-[state=checked]:translate-x-[22px]" />
    </RadixSwitch.Root>
  )
}
