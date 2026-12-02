import { Calculator, Flame, Moon, Route as RouteIcon, Sun, Target, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { ChipGlyph } from '../components/Chips.tsx'
import { Logo } from '../components/Logo.tsx'
import { cn } from '../lib/cn.ts'
import { formatInt } from '../lib/format.ts'
import { useProgress, useStreak } from '../state/progress.ts'
import { resolveTheme, useSettings } from '../state/settings.ts'

const NAV = [
  { to: '/learn', label: 'Learn', icon: RouteIcon },
  { to: '/practice', label: 'Practice', icon: Target },
  { to: '/tools', label: 'Tools', icon: Calculator },
  { to: '/profile', label: 'Profile', icon: UserRound },
] as const

/** Layout for the main sections: side nav on desktop, bottom tabs on mobile. */
export function AppShell() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-4 py-6 lg:flex">
        <NavLink to="/learn" className="mb-8 px-3" aria-label="Outsmart home">
          <Logo />
        </NavLink>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex h-11 items-center gap-3 rounded-md px-3 text-[15px] font-medium transition-colors',
                  isActive
                    ? 'bg-brand-soft text-brand-text'
                    : 'text-ink-2 hover:bg-hover hover:text-ink',
                )
              }
            >
              <item.icon size={20} strokeWidth={2} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center justify-between px-3">
          <span className="text-[12px] text-ink-3">For learning. No real money.</span>
          <ThemeToggle />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-bg/85 px-4 backdrop-blur-md lg:hidden">
          <Logo size="sm" />
          <div className="flex items-center gap-1">
            <HeaderStats />
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 pb-24 lg:pb-0">
          <Outlet />
        </main>
        <nav
          aria-label="Main"
          className="pb-safe fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-bg/95 backdrop-blur-md lg:hidden"
        >
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium',
                  isActive ? 'text-brand-text' : 'text-ink-3',
                )
              }
            >
              <item.icon size={22} strokeWidth={2} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}

export function HeaderStats({ className }: { className?: string }) {
  const xp = useProgress((s) => s.xp)
  const streak = useStreak()
  return (
    <div className={cn('flex items-center gap-3 px-1', className)}>
      <span className="flex items-center gap-1" aria-label={`${streak} day streak`}>
        <Flame
          size={18}
          className={streak > 0 ? 'text-gold' : 'text-ink-3'}
          fill={streak > 0 ? 'currentColor' : 'none'}
        />
        <span className="num text-sm font-semibold">{streak}</span>
      </span>
      <span className="flex items-center gap-1.5" aria-label={`${xp} XP`}>
        <ChipGlyph size={16} color="gold" />
        <span className="num text-sm font-semibold">{formatInt(xp)}</span>
      </span>
    </div>
  )
}

export function ThemeToggle() {
  const pref = useSettings((s) => s.theme)
  const setTheme = useSettings((s) => s.setTheme)
  const shown = typeof window === 'undefined' ? 'dark' : resolveTheme(pref)
  const next = shown === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="grid size-9 place-items-center rounded-md text-ink-2 transition-colors hover:bg-hover hover:text-ink"
    >
      {shown === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}

/** Standard page container with an optional header. */
export function Page({
  title,
  description,
  actions,
  children,
  width = 'md',
}: {
  title?: string
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  width?: 'md' | 'lg' | 'xl'
}) {
  return (
    <div
      className={cn(
        'mx-auto w-full px-4 py-6 sm:px-6 lg:py-10',
        width === 'md' ? 'max-w-[720px]' : width === 'lg' ? 'max-w-[1040px]' : 'max-w-[1280px]',
      )}
    >
      {title ? (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{title}</h1>
            {description ? (
              <p className="mt-1 max-w-prose text-[15px] text-ink-2">{description}</p>
            ) : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </div>
  )
}
