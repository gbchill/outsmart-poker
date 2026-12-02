import { ArrowUpRight, RotateCcw, Target, Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { StatRow } from '../../components/Stat.tsx'
import { lessonXp } from '../../curriculum/lesson.ts'
import { findSkill } from '../../curriculum/units.ts'
import { useCountUp } from '../../lib/useCountUp.ts'
import { useToday } from '../../lib/useToday.ts'
import { dueReviews, localDate } from '../../state/progress-logic.ts'
import { useProgress } from '../../state/progress.ts'
import { ResultsScreen, WeekStrip } from '../lesson/Results.tsx'
import { SessionPlayer } from '../lesson/SessionPlayer.tsx'
import { useSession } from '../lesson/useLesson.ts'
import { REVIEW_SESSION, reviewQueue, usePruneUnplayableReviews } from './review.ts'
import { countEvent } from '../../lib/analytics.ts'

export function ReviewPage() {
  // A new navigation (e.g. "Review 4 more") starts a fresh session.
  const location = useLocation()
  return <ReviewSession key={location.key} />
}

function ReviewSession() {
  usePruneUnplayableReviews()
  const navigate = useNavigate()
  const finishReview = useProgress((s) => s.finishReview)
  const [exercises] = useState(() => reviewQueue(useProgress.getState(), localDate(new Date())))
  const session = useSession(exercises)
  const [summary, setSummary] = useState<{
    xp: number
    accuracy: number
    movedUp: number
    reset: number
  } | null>(null)
  const committed = useRef(false)
  const today = useToday()
  const remaining = useProgress((s) => dueReviews(s, today).length)

  useEffect(() => {
    if (!session.done || committed.current || exercises.length === 0) return
    committed.current = true
    const graded = session.results.map((r) => ({ id: r.exercise.id, correct: r.firstTry }))
    const xp = lessonXp(session.xp, session.perfect)
    finishReview(graded, xp)
    countEvent('review-completed', 'Review completed')
    setSummary({
      xp,
      accuracy: session.accuracy,
      movedUp: graded.filter((g) => g.correct).length,
      reset: graded.filter((g) => !g.correct).length,
    })
  }, [session, exercises.length, finishReview])

  if (exercises.length === 0) return <Navigate to="/practice" replace />

  if (summary) {
    return (
      <ReviewComplete
        summary={summary}
        remaining={remaining}
        onDone={() => navigate('/practice')}
        onMore={() => navigate('/practice/review', { replace: true })}
      />
    )
  }

  return (
    <SessionPlayer
      session={session}
      eyebrow={(ex) => {
        const found = findSkill(ex.skillId)
        return found ? `Review · ${found.skill.title}` : 'Review'
      }}
      onLeave={() => navigate('/practice')}
      leave={{
        title: 'Leave this review?',
        body: 'Questions you haven’t answered stay in your queue for next time.',
        action: 'Leave review',
      }}
    />
  )
}

function ReviewComplete({
  summary,
  remaining,
  onDone,
  onMore,
}: {
  summary: { xp: number; accuracy: number; movedUp: number; reset: number }
  remaining: number
  onDone: () => void
  onMore: () => void
}) {
  const xp = useCountUp(summary.xp)
  const total = summary.movedUp + summary.reset
  return (
    <ResultsScreen
      title="Review complete."
      subtitle={`${total} ${total === 1 ? 'question' : 'questions'} from your mistakes`}
      primary={
        remaining > 0
          ? { label: `Review ${Math.min(remaining, REVIEW_SESSION)} more`, onClick: onMore }
          : { label: 'Done', onClick: onDone }
      }
      secondary={remaining > 0 ? { label: 'Done for now', onClick: onDone } : undefined}
    >
      <div className="mt-8 flex flex-col gap-2">
        <StatRow icon={Trophy} label="XP earned" value={`+${xp}`} tone="gold" />
        <StatRow
          icon={Target}
          label="First-try accuracy"
          value={`${Math.round(summary.accuracy * 100)}%`}
          tone="brand"
        />
        <StatRow icon={ArrowUpRight} label="Moved up a box" value={summary.movedUp} tone="brand" />
        <StatRow icon={RotateCcw} label="Back again tomorrow" value={summary.reset} />
      </div>
      <div className="mt-4">
        <WeekStrip />
      </div>
      <p className="mt-6 text-center text-sm leading-relaxed text-ink-2">
        Questions you got right come back later and later (3, 7, 14, then 30 days) until you’ve got
        them for good.
        {remaining > 0 ? ` ${remaining} more ${remaining === 1 ? 'is' : 'are'} due now.` : ''}
      </p>
    </ResultsScreen>
  )
}
