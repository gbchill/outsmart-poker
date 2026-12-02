import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { toast } from '../state/toasts.ts'

/**
 * Registers the service worker and turns its two events into toasts: the
 * app is ready to work offline (once, after the first install), and a new
 * version is waiting (reload when you're ready, never mid-lesson).
 */
export function PwaToasts() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    if (!offlineReady) return
    toast({
      tone: 'success',
      title: 'Outsmart now works offline',
      detail: 'Lessons, practice and the calculators load without a connection.',
    })
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady])

  useEffect(() => {
    if (!needRefresh) return
    toast({
      tone: 'info',
      title: 'A new version of Outsmart is ready',
      detail: 'Reload to update. Your progress is kept.',
      action: { label: 'Reload', onClick: () => void updateServiceWorker(true) },
      duration: Infinity,
    })
    setNeedRefresh(false)
  }, [needRefresh, setNeedRefresh, updateServiceWorker])

  return null
}
