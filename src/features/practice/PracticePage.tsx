import { RotateCcw } from 'lucide-react'
import { Page } from '../../app/AppShell.tsx'
import { EmptyState } from '../../components/EmptyState.tsx'
import { useProgress } from '../../state/progress.ts'

export function PracticePage() {
  const queued = useProgress((s) => s.review.length)
  return (
    <Page title="Practice" description="Review the questions you missed and sharpen your speed.">
      <EmptyState
        icon={RotateCcw}
        title={queued ? `${queued} questions in your review queue` : 'Nothing to review yet'}
      >
        Missed questions are saved here and brought back on a spaced schedule: after one day, then
        three, then a week.
      </EmptyState>
    </Page>
  )
}
