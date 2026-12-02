import { useCallback, useMemo, useRef, useState } from 'react'
import type { Card } from '../../engine/cards.ts'
import { randomSeed } from '../../engine/rng.ts'
import type { FeedbackStatus } from '../../components/FeedbackBar.tsx'
import { isNumericCorrect } from '../../curriculum/answers.ts'
import {
  MAX_RETRY_EXERCISES,
  XP,
  buildLesson,
  makeExercise,
  tierFor,
} from '../../curriculum/lesson.ts'
import type { Exercise, Skill } from '../../curriculum/types.ts'

export interface Response {
  choice: number | null
  text: string
  cards: Card[]
}

const emptyResponse = (): Response => ({ choice: null, text: '', cards: [] })

export interface ExerciseResult {
  exercise: Exercise
  firstTry: boolean
  missed: boolean
  xp: number
}

export function isCorrect(ex: Exercise, r: Response): boolean {
  if (ex.kind === 'choice') return r.choice === ex.answer
  if (ex.kind === 'numeric') return isNumericCorrect(r.text, ex)
  if (r.cards.length !== ex.answer.length) return false
  return ex.answer.every((c) => r.cards.includes(c))
}

export function canSubmit(ex: Exercise, r: Response): boolean {
  if (ex.kind === 'choice') return r.choice !== null
  if (ex.kind === 'numeric') return r.text.trim() !== ''
  return r.cards.length > 0
}

export interface SessionOptions {
  /**
   * Builds a fresh variant for a missed exercise, which comes back once at
   * the end (up to MAX_RETRY_EXERCISES). Leave it out for no retries.
   */
  makeRetry?: (missed: Exercise) => Exercise
}

/**
 * The exercise-session state machine, shared by lessons and reviews:
 *   idle → check → correct            → continue
 *                → incorrect (1st)    → try again → idle
 *                                     → see solution → revealed → continue
 *                → incorrect (2nd)    → revealed → continue
 */
export function useSession(initial: readonly Exercise[], options: SessionOptions = {}) {
  const { makeRetry } = options
  const [queue, setQueue] = useState<Exercise[]>(() => [...initial])
  const [index, setIndex] = useState(0)
  const [status, setStatus] = useState<FeedbackStatus>('idle')
  const [attempts, setAttempts] = useState(0)
  const [response, setResponse] = useState<Response>(emptyResponse)
  const [results, setResults] = useState<ExerciseResult[]>([])
  const [whyOpen, setWhyOpen] = useState(false)
  const retriesAdded = useRef(0)
  const [startedAt] = useState(() => Date.now())

  const exercise = queue[index]
  const done = index >= queue.length

  const record = useCallback(
    (result: ExerciseResult) => {
      setResults((rs) => [...rs, result])
      if (makeRetry && result.missed && retriesAdded.current < MAX_RETRY_EXERCISES) {
        retriesAdded.current++
        setQueue((q) => [...q, makeRetry(result.exercise)])
      }
    },
    [makeRetry],
  )

  const check = useCallback(() => {
    if (!exercise || status !== 'idle' || !canSubmit(exercise, response)) return
    if (isCorrect(exercise, response)) {
      const xp = attempts === 0 ? XP.firstTry : XP.secondTry
      setStatus('correct')
      record({ exercise, firstTry: attempts === 0, missed: false, xp })
      return
    }
    if (attempts === 0) {
      setAttempts(1)
      setStatus('incorrect')
    } else {
      setStatus('revealed')
      record({ exercise, firstTry: false, missed: true, xp: 0 })
    }
  }, [exercise, status, response, attempts, record])

  const retry = useCallback(() => {
    setStatus('idle')
    setResponse(emptyResponse())
  }, [])

  const reveal = useCallback(() => {
    if (!exercise) return
    setStatus('revealed')
    record({ exercise, firstTry: false, missed: true, xp: 0 })
  }, [exercise, record])

  const next = useCallback(() => {
    setIndex((i) => i + 1)
    setStatus('idle')
    setAttempts(0)
    setResponse(emptyResponse())
    setWhyOpen(false)
  }, [])

  const elapsedMs = useCallback(() => Date.now() - startedAt, [startedAt])

  return useMemo(
    () => ({
      exercise,
      index,
      total: queue.length,
      done,
      status,
      response,
      setResponse,
      whyOpen,
      setWhyOpen,
      check,
      retry,
      reveal,
      next,
      xp: results.reduce((s, r) => s + r.xp, 0),
      results,
      accuracy: results.length ? results.filter((r) => r.firstTry).length / results.length : 0,
      perfect: results.length > 0 && results.every((r) => r.firstTry),
      elapsedMs,
    }),
    [
      exercise,
      index,
      queue.length,
      done,
      status,
      response,
      whyOpen,
      check,
      retry,
      reveal,
      next,
      results,
      elapsedMs,
    ],
  )
}

export type SessionState = ReturnType<typeof useSession>

/** A skill lesson: 8 exercises at the skill's tier, with missed ones coming back at the end. */
export function useLesson(skill: Skill, level: number) {
  const tier = tierFor(level)
  const [initial] = useState(() => buildLesson(skill, level, randomSeed()))
  const makeRetry = useCallback(() => makeExercise(skill, randomSeed(), tier), [skill, tier])
  return useSession(initial, { makeRetry })
}
