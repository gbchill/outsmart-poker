import { useToday } from '../lib/useToday.ts'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  addMistake,
  completeLesson,
  displayedStreak,
  gradeReview,
  initialProgress,
  localDate,
  testOut,
  type LessonOutcome,
  type ProgressData,
  type ReviewItem,
} from './progress-logic.ts'

interface ProgressActions {
  finishLesson: (outcome: LessonOutcome) => void
  recordMistake: (item: Omit<ReviewItem, 'box' | 'due'>) => void
  gradeReview: (id: string, correct: boolean) => void
  setDailyGoal: (xp: number) => void
  setOnboarded: () => void
  testOut: (skillIds: readonly string[]) => void
  importData: (data: ProgressData) => void
  reset: () => void
}

const today = () => localDate(new Date())

export const useProgress = create<ProgressData & ProgressActions>()(
  persist(
    (set) => ({
      ...initialProgress(),
      finishLesson: (outcome) => set((s) => completeLesson(s, outcome, today())),
      recordMistake: (item) => set((s) => addMistake(s, item, today())),
      gradeReview: (id, correct) => set((s) => gradeReview(s, id, correct, today())),
      setDailyGoal: (dailyGoal) => set({ dailyGoal }),
      setOnboarded: () => set({ onboarded: true }),
      testOut: (skillIds) => set((s) => testOut(s, skillIds)),
      importData: (data) => set({ ...initialProgress(), ...data }),
      reset: () => set(initialProgress()),
    }),
    {
      name: 'outsmart:progress',
      version: 1,
      // Persist the data only, never the action functions.
      partialize: (s): ProgressData => ({
        version: s.version,
        xp: s.xp,
        dailyGoal: s.dailyGoal,
        streak: s.streak,
        days: s.days,
        skills: s.skills,
        review: s.review,
        onboarded: s.onboarded,
      }),
    },
  ),
)

/** Streak shown in the UI: drops to 0 once a full day has been missed. */
export function useStreak(): number {
  const day = useToday()
  return useProgress((s) => displayedStreak(s, day))
}
