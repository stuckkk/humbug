import type { Suit } from '../../../core/cards'

/** A point of a stroke; 1 marks a corner. */
export type P = [number, number] | [number, number, 1]
/** One stroke of the brush: width, how dry it runs, how thin it starts and ends. */
export interface Stroke {
  p: P[]
  w: number
  dry?: number
  tail?: number
  head?: number
  c?: string
  o?: number
}
/** Every card gets its own seed, so it always looks the same. */
export const rnd = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
/** Points along a smooth curve through `ps`. */
export function sample(ps: P[], step: number): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < ps.length - 1; i++) {
    const b = ps[i], c = ps[i + 1], a = i && !b[2] ? ps[i - 1] : b, e = i + 2 < ps.length && !c[2] ? ps[i + 2] : c
    const n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step))
    for (let k = 0; k < n; k++) {
      const t = k / n, h = (q: 0 | 1) => { const m = (c[q] - a[q]) / 2, m2 = (e[q] - b[q]) / 2, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[q] + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * c[q] + (t3 - t2) * m2 }
      out.push([h(0), h(1)])
    }
  }
  const z = ps[ps.length - 1]; out.push([z[0], z[1]])
  return out
}

export const BRUSH_PAPER = '#f7f2e6'

export const SIGNS: Record<Suit, Stroke[]> = {
  hearts: [{ p: [[-1, -4], [-5, -7.5], [-7.5, -3], [-4, 3], [0.5, 9.5]], w: 6.4, tail: 0.2 }, { p: [[1.5, -4], [5.5, -7.5], [7.5, -3], [4.5, 3], [0, 9.5]], w: 6.4, tail: 0.2, dry: 0.4 }, { p: [[-3, -1.5], [3, -1]], w: 6.5, tail: 0.8 }, { p: [[0, -1], [0, 5]], w: 6, tail: 0.5 }],
  diamonds: [{ p: [[0, -12], [-3, -6], [-6.5, 0], [-3, 6], [0.5, 12]], w: 5, tail: 0.1, head: 0.1 }, { p: [[0, -12], [3, -6], [6.5, 0], [3.5, 6], [0, 12]], w: 5, tail: 0.1, head: 0.1, dry: 0.4 }, { p: [[0, -7], [0, 7]], w: 7, tail: 0.6, head: 0.4 }],
  spades: [{ p: [[0, -12], [-2.5, -6], [-7, 0], [-7.5, 4.5], [-2, 4]], w: 5.4, tail: 0.7, head: 0.08 }, { p: [[0, -12], [2.5, -6], [7, 0], [7.5, 4.5], [2, 4]], w: 5.4, tail: 0.6, head: 0.08, dry: 0.4 }, { p: [[0, -9], [0, 4]], w: 8.5, tail: 0.8, head: 0.12 }, { p: [[0, 3], [0.3, 7], [-1, 11.5]], w: 2.8, tail: 0.8 }],
  clubs: [{ p: [[-0.6, -7.8], [0.6, -7]], w: 8.4, tail: 0.95 }, { p: [[-6.8, 1], [-5.4, 2]], w: 8.2, tail: 0.95 }, { p: [[6.8, 1], [5.4, 2]], w: 8.2, tail: 0.95, dry: 0.4 }, { p: [[0, -4], [0, 4]], w: 3, tail: 0.8 }, { p: [[-3, 1.5], [3, 1.5]], w: 2.6, tail: 0.8 }, { p: [[0, 3], [0.3, 7], [-1, 11.5]], w: 2.8, tail: 0.8 }],
}
/** Letters and figures in a 14 × 20 box. */
const O: P[] = [[8, 1], [2, 4], [1, 12], [6, 19], [12, 15], [13, 7], [7, 1]]
export const SCRIPT: Record<string, P[][]> = {
  '0': [O], '1': [[[3, 5], [7, 1, 1], [7, 19]]], '2': [[[1, 5], [6, 1], [11, 4], [8, 11], [1, 18, 1], [13, 18]]], '3': [[[2, 2], [9, 1], [10, 6], [5, 9, 1], [12, 12], [9, 19], [1, 17]]],
  '4': [[[8, 1], [1, 13, 1], [13, 12]], [[9, 6], [9, 20]]], '5': [[[3, 1], [2, 9, 1], [9, 8], [12, 14], [7, 19], [1, 17]], [[3, 2], [12, 1]]], '6': [[[10, 1], [3, 7], [1, 14], [6, 19], [12, 15], [8, 10], [2, 13]]],
  '7': [[[1, 2], [13, 2, 1], [6, 19]]], '8': [[[11, 4], [6, 1], [3, 5], [11, 12], [8, 19], [2, 16], [5, 10], [11, 4]]], '9': [[[11, 6], [6, 1], [2, 6], [6, 11], [11, 6], [11, 12], [8, 19]]],
  A: [[[7, 1], [4, 10], [0, 19]], [[7, 1], [10, 9], [14, 19]], [[3, 13], [11, 12]]], K: [[[2, 1], [2, 19]], [[12, 1], [3, 11, 1], [13, 19]]], Q: [O, [[8, 14], [14, 20]]], J: [[[10, 1], [10, 13], [6, 19], [1, 15]]],
  B: [[[2, 1], [2, 19]], [[2, 2], [10, 3], [9, 8], [3, 10, 1], [12, 12], [10, 18], [2, 19]]], D: [[[2, 1], [2, 19]], [[2, 2], [11, 4], [13, 11], [9, 18], [2, 19]]],
}
