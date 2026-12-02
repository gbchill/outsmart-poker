import { useEffect, useState } from 'react'
import { localDate } from '../state/progress-logic.ts'

/**
 * Today's local date (YYYY-MM-DD), read once on mount and refreshed when the
 * tab becomes visible again, so a page left open overnight rolls over.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => localDate(new Date()))
  useEffect(() => {
    const refresh = () => setToday(localDate(new Date()))
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])
  return today
}
