import type { Card, Rank } from '../engine/cards.ts'
import type { Rng } from '../engine/rng.ts'

/** What the felt table shows for an exercise. */
export interface TableSpec {
  hero?: Card[]
  villain?: Card[] | 'hidden'
  board?: Card[]
  /** Board positions to draw (default 5; 0 hides the board). */
  slots?: number
  pot?: number
  villainBet?: number
  /** Hero's own bet (bluffs, semi-bluffs, bet-sizing spots). */
  heroBet?: number
  villainLabel?: string
}

/**
 * The combos of one starting hand on a 4×4 suit grid, with the dead cards
 * that block some of them. `kind` undefined means suited and offsuit together.
 */
export interface ComboVisual {
  high: Rank
  low: Rank
  kind?: 'suited' | 'offsuit'
  dead: Card[]
}

/** One line of a worked solution: a sentence, optionally with the arithmetic. */
export interface SolutionStep {
  text: string
  math?: string
}

export type NumericUnit = '%' | 'ratio' | '$' | 'outs' | 'cards' | 'combos'

interface ExerciseBase {
  /** Stable id: skill, seed and tier. Used for the mistakes queue. */
  id: string
  skillId: string
  seed: number
  tier: number
  /** Short line of context above the question ("Flop. You have a flush draw."). */
  context?: string
  /** The question. `**bold**` is rendered as emphasis. */
  prompt: string
  table?: TableSpec
  /** Shown after a first wrong answer: a nudge, not the answer. */
  hint: string
  solution: SolutionStep[]
  /** One-line answer summary for the feedback bar ("9 outs"). */
  answerLabel: string
  /** Cards to light up on the table when the solution is shown. */
  highlight?: Card[]
  /** A combo grid shown with the worked solution. */
  combos?: ComboVisual
}

export interface ChoiceExercise extends ExerciseBase {
  kind: 'choice'
  options: string[]
  answer: number
  /** Present the options as big side-by-side action buttons (Fold / Call). */
  layout?: 'list' | 'decision'
}

export interface NumericExercise extends ExerciseBase {
  kind: 'numeric'
  answer: number
  /** Accepted distance from the answer, in the answer's unit. */
  tolerance: number
  unit: NumericUnit
}

export interface PickCardsExercise extends ExerciseBase {
  kind: 'pick-cards'
  answer: Card[]
  /** Cards that can't be picked (already on the table). */
  dead: Card[]
}

export type Exercise = ChoiceExercise | NumericExercise | PickCardsExercise

/** What a generator returns; ids are filled in by the lesson builder. */
export type ExerciseDraft =
  | Omit<ChoiceExercise, 'id' | 'skillId' | 'seed' | 'tier'>
  | Omit<NumericExercise, 'id' | 'skillId' | 'seed' | 'tier'>
  | Omit<PickCardsExercise, 'id' | 'skillId' | 'seed' | 'tier'>

/** Builds one exercise. `tier` (0–4) grows with the skill's level. */
export type Generator = (rng: Rng, tier: number) => ExerciseDraft

/** A short teaching card shown before a skill's first lesson. */
export interface ConceptCard {
  title: string
  body: string[]
  table?: TableSpec
  highlight?: Card[]
  combos?: ComboVisual
  formula?: string
}

export interface Skill {
  id: string
  title: string
  summary: string
  concept: ConceptCard[]
  generate: Generator
}

export interface Unit {
  id: string
  title: string
  description: string
  skills: Skill[]
}
