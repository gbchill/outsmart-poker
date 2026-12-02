import { Calculator } from 'lucide-react'
import { Page } from '../../app/AppShell.tsx'
import { EmptyState } from '../../components/EmptyState.tsx'

export function ToolsPage() {
  return (
    <Page
      title="Tools"
      description="Calculators for working through a hand: equity, pot odds, outs and ranges."
    >
      <EmptyState icon={Calculator} title="Calculators">
        The pot odds, outs and equity calculators run on the same engine as the lessons.
      </EmptyState>
    </Page>
  )
}
