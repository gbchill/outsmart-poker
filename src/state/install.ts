import { create } from 'zustand'
import { countEvent } from '../lib/analytics.ts'

/** The non-standard event Chromium fires when the app can be installed. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallState =
  /** Chrome, Edge, Samsung Internet: we hold the prompt and can show it. */
  | 'available'
  /** iPhone and iPad Safari: installing is "Share → Add to Home Screen". */
  | 'ios'
  /** Running as the installed app right now. */
  | 'standalone'
  /** Just installed from this browser tab; the app opens from the home screen or dock. */
  | 'installed'
  /** Firefox desktop and others: no install, but offline still works. */
  | 'unsupported'

interface InstallStore {
  state: InstallState
  install: () => Promise<boolean>
}

let deferred: BeforeInstallPromptEvent | null = null

function initialState(): InstallState {
  if (typeof window === 'undefined') return 'unsupported'
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (standalone) return 'standalone'
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return ios ? 'ios' : 'unsupported'
}

export const useInstall = create<InstallStore>()((set) => ({
  state: initialState(),
  install: async () => {
    if (!deferred) return false
    await deferred.prompt()
    const { outcome } = await deferred.userChoice
    deferred = null
    set({ state: outcome === 'accepted' ? 'installed' : 'unsupported' })
    return outcome === 'accepted'
  },
}))

// Listen from the first moment the app loads: the event can fire long before
// anyone opens Settings.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    useInstall.setState({ state: 'available' })
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    useInstall.setState({ state: 'installed' })
    countEvent('app-installed', 'App installed')
  })
}
