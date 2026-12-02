import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemePreference = 'system' | 'dark' | 'light'

interface SettingsState {
  theme: ThemePreference
  fourColorDeck: boolean
  setTheme: (theme: ThemePreference) => void
  setFourColorDeck: (on: boolean) => void
  importSettings: (settings: { theme: ThemePreference; fourColorDeck: boolean }) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      fourColorDeck: true,
      setTheme: (theme) => set({ theme }),
      setFourColorDeck: (fourColorDeck) => set({ fourColorDeck }),
      importSettings: ({ theme, fourColorDeck }) => set({ theme, fourColorDeck }),
    }),
    { name: 'outsmart:settings', version: 1 },
  ),
)

/** Resolve the preference to the theme that is actually shown. */
export function resolveTheme(pref: ThemePreference): 'dark' | 'light' {
  if (pref !== 'system') return pref
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

/** Apply the theme to <html> and remember it for the pre-paint script in index.html. */
export function applyTheme(pref: ThemePreference): void {
  const theme = resolveTheme(pref)
  document.documentElement.dataset.theme = theme
  try {
    if (pref === 'system') localStorage.removeItem('outsmart:theme')
    else localStorage.setItem('outsmart:theme', pref)
  } catch {
    /* storage unavailable: theme still applies for this session */
  }
}
