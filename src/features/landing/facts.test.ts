import { describe, expect, it } from 'vitest'
import { ENGINE_FACTS } from './facts.ts'

describe('landing page facts', () => {
  it('match the numbers the engine tests prove', () => {
    expect(ENGINE_FACTS.map((f) => f.value)).toEqual([2_598_960, 1_712_304, 28_561, 25])
    expect(ENGINE_FACTS[3].label).toContain('within 0.0005bb')
  })
})
