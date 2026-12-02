import { Delete } from 'lucide-react'
import { cn } from '../lib/cn.ts'

export type PadKey =
  '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | '%' | ':' | '-' | 'back'

// 4×4 grid: "0" spans two columns and delete spans two rows, like a numpad.
const KEYS: PadKey[] = ['1', '2', '3', '%', '4', '5', '6', ':', '7', '8', '9', 'back', '.', '0']
// For signed answers (EV in dollars) the bottom row gains a ± key.
const SIGNED_KEYS: PadKey[] = [
  '1',
  '2',
  '3',
  '%',
  '4',
  '5',
  '6',
  ':',
  '7',
  '8',
  '9',
  'back',
  '-',
  '0',
  '.',
]

/**
 * On-screen keypad for touch devices. Has % and : keys so answers like
 * "25%" and "3:1" are one tap each.
 */
export function NumberPad({ onKey, allow }: { onKey: (key: PadKey) => void; allow?: PadKey[] }) {
  const signed = allow?.includes('-') ?? false
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Number pad">
      {(signed ? SIGNED_KEYS : KEYS).map((key) => {
        const disabled = allow ? !allow.includes(key) && key !== 'back' : false
        const wide = key === '0' && !signed
        const tall = key === 'back'
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onKey(key)}
            aria-label={
              key === 'back'
                ? 'Delete'
                : key === '%'
                  ? 'Percent'
                  : key === ':'
                    ? 'Ratio'
                    : key === '-'
                      ? 'Plus or minus'
                      : key
            }
            className={cn(
              'num h-12 rounded-md border border-line bg-raised text-lg font-medium text-ink',
              'shadow-[inset_0_-2px_0_var(--c-line)] transition active:translate-y-px active:shadow-none',
              'disabled:opacity-30',
              (key === '%' || key === ':' || key === '-' || key === 'back') && 'text-ink-2',
              wide && 'col-span-2',
              tall && 'row-span-2 h-auto',
            )}
          >
            {key === 'back' ? <Delete size={18} className="mx-auto" /> : key === '-' ? '±' : key}
          </button>
        )
      })}
    </div>
  )
}
