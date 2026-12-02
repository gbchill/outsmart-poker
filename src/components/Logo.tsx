import { cn } from '../lib/cn.ts'
import { ChipGlyph } from './Chips.tsx'

export function Logo({
  className,
  size = 'md',
}: {
  className?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const chip = size === 'lg' ? 30 : size === 'sm' ? 20 : 24
  const text = size === 'lg' ? 'text-[32px]' : size === 'sm' ? 'text-[22px]' : 'text-[26px]'
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <ChipGlyph size={chip} depth={0.1} />
      <span className={cn('font-display leading-none tracking-[-0.01em] text-ink', text)}>
        Outsmart
      </span>
    </span>
  )
}
