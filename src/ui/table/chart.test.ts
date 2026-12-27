import { describe, expect, it } from 'vitest'
import { aside, spread, ticks } from './chart'

describe('axis', () => {
  it('covers the scores with a few round numbers and has a zero', () => {
    for (const [low, high] of [[0, 1], [-3, 0], [-1, 1], [-37, 52], [-480, 910], [0, 24], [-7, 3]]) {
      const t = ticks(low, high)
      expect(t).toContain(0)
      expect(t[0]).toBeLessThanOrEqual(low)
      expect(t[t.length - 1]).toBeGreaterThanOrEqual(high)
      expect(t.length).toBeGreaterThanOrEqual(2)
      expect(t.length).toBeLessThanOrEqual(8)
      expect(t.every(Number.isInteger)).toBe(true)
    }
  })
})

describe('lines with the same score', () => {
  it('run side by side; the others stay exact', () => {
    expect(aside([5, 2, 5, 5], 3)).toEqual([-3, 0, 0, 3])
    expect(aside([1, 2], 3)).toEqual([0, 0])
  })
})

describe('marks at the end of the lines', () => {
  it('keep their order, their distance and the frame', () => {
    for (const ys of [[50, 50, 50, 50], [0, 1, 99, 100], [10, 60, 12, 61, 11, 59], [30], [100, 0]]) {
      const out = spread(ys, 16, 0, 100)
      const sorted = [...out].sort((a, b) => a - b)
      for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(16 - 1e-6)
      expect(sorted[0]).toBeGreaterThanOrEqual(0)
      expect(sorted[sorted.length - 1]).toBeLessThanOrEqual(100)
      ys.forEach((a, i) => ys.forEach((b, k) => a < b && expect(out[i]).toBeLessThan(out[k])))
    }
  })
  it('stay where they are when there is room', () => {
    expect(spread([10, 50, 90], 16, 0, 100)).toEqual([10, 50, 90])
  })
})
