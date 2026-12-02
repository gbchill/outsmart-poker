import { UserRound } from 'lucide-react'
import { Page } from '../../app/AppShell.tsx'
import { EmptyState } from '../../components/EmptyState.tsx'

export function ProfilePage() {
  return (
    <Page title="Profile" description="Your progress, streaks and settings.">
      <EmptyState icon={UserRound} title="Your stats">
        Accuracy by skill, XP history and settings live here. Everything is stored in this browser
        only.
      </EmptyState>
    </Page>
  )
}
