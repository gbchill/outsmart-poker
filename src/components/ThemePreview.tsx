import { Check } from 'lucide-react'
import { RadioGroup } from 'radix-ui'
import { cn } from '../lib/cn.ts'
import type { ThemePreference } from '../state/settings.ts'

/*
 * Each preview shows a theme the user isn't necessarily in, so it can't read
 * the live tokens; these mirror the bg / surface / line / brand / ink values
 * in design/tokens.css for each theme.
 */
const SWATCH = {
  dark: { bg: '#0b0d10', surface: '#12151a', line: '#262b33', ink: '#a1a9b5', brand: '#34c285' },
  light: { bg: '#f6f7f9', surface: '#ffffff', line: '#e3e6eb', ink: '#566070', brand: '#137a4e' },
}

function Mini({ theme }: { theme: 'dark' | 'light' }) {
  const c = SWATCH[theme]
  return (
    <svg viewBox="0 0 120 72" className="block h-full w-full" aria-hidden>
      <rect width="120" height="72" fill={c.bg} />
      <rect x="0" y="0" width="30" height="72" fill={c.surface} />
      <rect x="30" y="0" width="0.8" height="72" fill={c.line} />
      <rect x="6" y="8" width="16" height="4" rx="2" fill={c.brand} />
      <rect x="6" y="18" width="18" height="3" rx="1.5" fill={c.ink} opacity="0.5" />
      <rect x="6" y="25" width="14" height="3" rx="1.5" fill={c.ink} opacity="0.5" />
      <rect x="38" y="8" width="44" height="5" rx="2.5" fill={c.ink} opacity="0.8" />
      <rect
        x="38"
        y="20"
        width="74"
        height="22"
        rx="4"
        fill={c.surface}
        stroke={c.line}
        strokeWidth="0.8"
      />
      <circle cx="50" cy="31" r="5" fill={c.brand} />
      <rect x="60" y="27" width="40" height="3" rx="1.5" fill={c.ink} opacity="0.6" />
      <rect x="60" y="33" width="26" height="3" rx="1.5" fill={c.ink} opacity="0.4" />
      <rect
        x="38"
        y="50"
        width="74"
        height="14"
        rx="4"
        fill={c.surface}
        stroke={c.line}
        strokeWidth="0.8"
      />
    </svg>
  )
}

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

/** System / Light / Dark as small pictures of the app, one of which is chosen. */
export function ThemePicker({
  value,
  onChange,
}: {
  value: ThemePreference
  onChange: (theme: ThemePreference) => void
}) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(v) => onChange(v as ThemePreference)}
      aria-label="Theme"
      className="grid grid-cols-3 gap-3"
    >
      {OPTIONS.map((o) => (
        <RadioGroup.Item
          key={o.value}
          value={o.value}
          className="group flex flex-col items-center gap-2 rounded-lg text-left outline-none"
        >
          <span
            className={cn(
              'relative block aspect-[5/3] w-full overflow-hidden rounded-md border transition-[border-color,box-shadow]',
              'border-line group-hover:border-line-strong',
              'group-data-[state=checked]:border-brand group-data-[state=checked]:shadow-[0_0_0_1px_var(--c-brand)]',
              'group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-focus',
            )}
          >
            {o.value === 'system' ? (
              <>
                <span className="absolute inset-0">
                  <Mini theme="light" />
                </span>
                <span
                  className="absolute inset-0"
                  style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}
                >
                  <Mini theme="dark" />
                </span>
              </>
            ) : (
              <Mini theme={o.value} />
            )}
          </span>
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2 group-data-[state=checked]:text-ink">
            <RadioGroup.Indicator className="grid size-4 place-items-center rounded-full bg-brand text-brand-ink">
              <Check size={11} strokeWidth={3.5} />
            </RadioGroup.Indicator>
            {o.label}
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
