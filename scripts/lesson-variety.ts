/**
 * How varied are the lessons? For every skill at every level, build 40
 * lessons and report what a learner would notice:
 *
 *   answers  how many different answers came up
 *   top      the most common answer and its share of all questions
 *   worst    the most times one answer appeared within a single lesson
 *   split    for Call/Fold-style decisions, the share of each option
 *   above $0 for dollar answers (EV), the share that are positive
 *
 *   npm run audit:lessons            every skill
 *   npm run audit:lessons -- outs    skills whose id contains "outs"
 */
import { answerKey, buildLesson } from '../src/curriculum/lesson.ts'
import { ALL_SKILLS } from '../src/curriculum/units.ts'

const LESSONS = 40
const filter = process.argv[2] ?? ''

const pad = (text: string, width: number) => text.padEnd(width).slice(0, width)

console.log(`${pad('skill', 22)} lvl  answers  worst  top answer`)
for (const skill of ALL_SKILLS.filter((s) => s.id.includes(filter))) {
  for (let tier = 0; tier <= 4; tier++) {
    const counts = new Map<string, number>()
    let questions = 0
    let worst = 0
    let positive = 0
    let money = 0
    for (let i = 1; i <= LESSONS; i++) {
      const lesson = buildLesson(skill, tier, i * 7919 + tier)
      const inLesson = new Map<string, number>()
      for (const ex of lesson) {
        const key = answerKey(ex)
        counts.set(key, (counts.get(key) ?? 0) + 1)
        inLesson.set(key, (inLesson.get(key) ?? 0) + 1)
        questions++
        if (ex.kind === 'numeric' && ex.unit === '$') {
          money++
          if (ex.answer > 0) positive++
        }
      }
      worst = Math.max(worst, ...inLesson.values())
    }
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1])
    const [topKey, topCount] = ranked[0]!
    const share = (n: number) => `${Math.round((100 * n) / questions)}%`
    const binary = ranked.length <= 3 && ranked.every(([k]) => !/^\d/.test(k))
    const extra = binary
      ? `  split ${ranked.map(([k, n]) => `${k} ${share(n)}`).join(' / ')}`
      : money > 0
        ? `  dollar answers above $0: ${Math.round((100 * positive) / money)}%`
        : ''
    console.log(
      `${pad(skill.id, 22)} ${tier + 1}    ${String(counts.size).padStart(4)}     ${String(worst).padStart(2)}    ${pad(topKey, 18)} ${share(topCount)}${extra}`,
    )
  }
}
