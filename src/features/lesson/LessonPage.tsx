import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { lessonXp, skillStatuses } from '../../curriculum/lesson.ts'
import type { Skill } from '../../curriculum/types.ts'
import { findSkill } from '../../curriculum/units.ts'
import { useProgress } from '../../state/progress.ts'
import { LessonComplete, type LessonSummary } from './LessonComplete.tsx'
import { SessionPlayer } from './SessionPlayer.tsx'
import { useLesson } from './useLesson.ts'
import { countEvent } from '../../lib/analytics.ts'

export function LessonPage() {
  const { skillId = '' } = useParams()
  const found = findSkill(skillId)
  const skills = useProgress((s) => s.skills)
  const level = skills[skillId]?.level ?? 0
  const attempts = skills[skillId]?.attempts ?? 0
  const [params] = useSearchParams()
  const [levelAtStart] = useState(level)
  // Read the lock once, so finishing a lesson never redirects mid-results.
  const [locked] = useState(() => skillStatuses(skills)[skillId] === 'locked')
  const [showConcept, setShowConcept] = useState(
    () => attempts === 0 || params.get('concept') === '1',
  )
  // The path map gates skills; a typed-in URL for a locked one goes back there too.
  if (!found || locked) return <Navigate to="/learn" replace />
  return (
    <LessonRunner
      key={skillId}
      skill={found.skill}
      unitTitle={found.unit.title}
      level={levelAtStart}
      showConcept={showConcept}
      onConceptDone={() => setShowConcept(false)}
    />
  )
}

function LessonRunner({
  skill,
  unitTitle,
  level,
  showConcept,
  onConceptDone,
}: {
  skill: Skill
  unitTitle: string
  level: number
  showConcept: boolean
  onConceptDone: () => void
}) {
  const navigate = useNavigate()
  const lesson = useLesson(skill, level)
  const finishLesson = useProgress((s) => s.finishLesson)
  const recordMistake = useProgress((s) => s.recordMistake)
  const [summary, setSummary] = useState<LessonSummary | null>(null)
  const committed = useRef(false)

  // Commit progress once, when the last exercise is done.
  useEffect(() => {
    if (!lesson.done || committed.current) return
    committed.current = true
    const xp = lessonXp(lesson.xp, lesson.perfect)
    const correct = lesson.results.filter((r) => r.firstTry).length
    finishLesson({ skillId: skill.id, xp, correct, total: lesson.results.length })
    countEvent(`lesson-completed/${skill.id}`, `Lesson completed: ${skill.title}`)
    for (const r of lesson.results) {
      if (r.missed)
        recordMistake({
          id: r.exercise.id,
          skillId: skill.id,
          seed: r.exercise.seed,
          tier: r.exercise.tier,
        })
    }
    setSummary({
      xp,
      accuracy: lesson.accuracy,
      elapsedMs: lesson.elapsedMs(),
      perfect: lesson.perfect,
      missed: lesson.results.filter((r) => r.missed).length,
      levelBefore: level,
    })
  }, [lesson, finishLesson, recordMistake, skill.id, skill.title, level])

  if (summary) {
    return <LessonComplete skill={skill} summary={summary} onContinue={() => navigate('/learn')} />
  }

  return (
    <SessionPlayer
      session={lesson}
      intro={
        showConcept
          ? {
              cards: skill.concept,
              eyebrow: `${unitTitle} · ${skill.title}`,
              onDone: onConceptDone,
            }
          : undefined
      }
      onLeave={() => navigate('/learn')}
    />
  )
}
