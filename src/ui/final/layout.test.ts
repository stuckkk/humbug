import { describe, expect, it } from 'vitest'
import { fit, shorten, wrap } from './layout'

const letters = (s: string) => s.length

describe('lines', () => {
  it('fill the width without going over it, and keep every word', () => {
    const text = 'Drei Füchse gefangen. Die Besitzer ermitteln noch.'
    for (const width of [12, 17, 25, 80]) {
      const lines = wrap(text, width, letters)
      expect(Math.max(...lines.map(letters))).toBeLessThanOrEqual(width)
      expect(lines.join(' ')).toBe(text)
    }
    expect(wrap('', 10, letters)).toEqual([])
  })
  it('divide a word only if it is longer than a line', () => {
    expect(wrap('Der Donaudampfer kommt', 8, letters)).toEqual(['Der', 'Donauda-', 'mpfer', 'kommt'])
    expect(wrap('Karl-Heinz', 6, letters)).toEqual(['Karl-', 'Heinz'])
  })
  it('take the largest type that fits', () => {
    const measure = (s: string, size: number) => s.length * size
    expect(fit('Anna gewinnt', 80, [20, 10, 8], 2, measure)).toEqual({ size: 10, lines: ['Anna', 'gewinnt'] })
    expect(fit('Anna gewinnt', 80, [20, 10, 6], 1, measure)).toEqual({ size: 6, lines: ['Anna gewinnt'] })
    // Nothing fits: the smallest, with the word divided.
    expect(fit('Donaudampfer', 60, [20, 10], 1, measure)).toEqual({ size: 10, lines: ['Donau-', 'dampf-', 'er'] })
  })
  it('cut off what has to stay in one line', () => {
    expect(shorten('Anna', 6, letters)).toBe('Anna')
    expect(shorten('Maximiliane', 6, letters)).toBe('Maxim…')
  })
})
