import { useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'

/** A figure that counts up once, for a little moment of reward. Instant with reduced motion. */
export function useCountUp(target: number, ms = 700) {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(reduce ? target : 0)
  useEffect(() => {
    if (reduce) return
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, ms, reduce])
  // With reduced motion there's no animation, so always show the current figure.
  return reduce ? target : value
}
