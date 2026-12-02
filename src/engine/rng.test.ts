import { describe, expect, it } from 'vitest'
import { Rng } from './rng.ts'

describe('Rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(42)
    const b = new Rng(42)
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next())
  })

  it('differs between seeds', () => {
    expect(new Rng(1).next()).not.toBe(new Rng(2).next())
  })

  it('keeps int() inside its bounds and hits both ends', () => {
    const rng = new Rng(7)
    const seen = new Set<number>()
    for (let i = 0; i < 5000; i++) {
      const v = rng.int(3, 8)
      expect(v).toBeGreaterThanOrEqual(3)
      expect(v).toBeLessThanOrEqual(8)
      seen.add(v)
    }
    expect([...seen].sort()).toEqual([3, 4, 5, 6, 7, 8])
  })

  it('shuffles into a permutation and samples distinct items', () => {
    const rng = new Rng(99)
    const items = Array.from({ length: 52 }, (_, i) => i)
    const shuffled = rng.shuffle(items.slice())
    expect(shuffled.slice().sort((x, y) => x - y)).toEqual(items)
    const sample = rng.sample(items, 7)
    expect(new Set(sample).size).toBe(7)
  })

  it('is roughly uniform', () => {
    const rng = new Rng(2024)
    const buckets = new Array<number>(10).fill(0)
    const n = 100_000
    for (let i = 0; i < n; i++) buckets[Math.floor(rng.next() * 10)]!++
    for (const count of buckets) expect(Math.abs(count - n / 10)).toBeLessThan(n / 100)
  })
})
