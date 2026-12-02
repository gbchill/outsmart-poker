import { useToday } from '../lib/useToday.ts'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  PROGRESS_VERSION,
  addMistake,
  completeLesson,
  completeReview,
  completeSprint,
  displayedStreak,
  gradeReview,
  initialProgress,
  removeReviews,
  localDate,
  migrateProgress,
  testOut,
  type LessonOutcome,
  type ProgressData,
  type ReviewItem,
  type ReviewResult,
  type SprintOutcome,
} from './progress-logic.ts'

interface ProgressActions {
  finishLesson: (outcome: LessonOutcome) => void
  finishReview: (results: readonly ReviewResult[], xp: number) => void
  finishSprint: (outcome: SprintOutcome) => void
  recordMistake: (item: Omit<ReviewItem, 'box' | 'due'>) => void
  gradeReview: (id: string, correct: boolean) => void
  dropReviews: (ids: readonly string[]) => void
  setDailyGoal: (xp: number) => void
  setOnboarded: () => void
  testOut: (skillIds: readonly string[]) => void
  importData: (data: ProgressData) => void
  reset: () => void
}

const today = () => localDate(new Date())

/** The persisted part of the store: data only, never the action functions. */
export function progressData(s: ProgressData): ProgressData {
  return {
    version: s.version,
    xp: s.xp,
    dailyGoal: s.dailyGoal,
    streak: s.streak,
    days: s.days,
    skills: s.skills,
    review: s.review,
    sprint: s.sprint,
    onboarded: s.onboarded,
  }
}

export const useProgress = create<ProgressData & ProgressActions>()(
  persist(
    (set) => ({
      ...initialProgress(),
      finishLesson: (outcome) => set((s) => completeLesson(s, outcome, today())),
      finishReview: (results, xp) => set((s) => completeReview(s, results, xp, today())),
      finishSprint: (outcome) => set((s) => completeSprint(s, outcome, today())),
      recordMistake: (item) => set((s) => addMistake(s, item, today())),
      gradeReview: (id, correct) => set((s) => gradeReview(s, id, correct, today())),
      dropReviews: (ids) => set((s) => removeReviews(s, ids)),
      setDailyGoal: (dailyGoal) => set({ dailyGoal }),
      setOnboarded: () => set({ onboarded: true }),
      testOut: (skillIds) => set((s) => testOut(s, skillIds)),
      importData: (data) => set(migrateProgress(data)),
      reset: () => set(initialProgress()),
    }),
    {
      name: 'outsmart:progress',
      version: PROGRESS_VERSION,
      // Older saves (v1) are upgraded field by field; anything invalid falls back to the default.
      migrate: (persisted) => migrateProgress(persisted),
      partialize: (s): ProgressData => progressData(s),
    },
  ),
)

/** Streak shown in the UI: drops to 0 once a full day has been missed. */
export function useStreak(): number {
  const day = useToday()
  return useProgress((s) => displayedStreak(s, day))
}
