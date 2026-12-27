/** Small helpers for the pictures that scripts draw. */
export const f = (n: number): number => +n.toFixed(2)
/** Random numbers that are the same every time, so a card always looks alike. */
export function rnd(seed: number): () => number {
  let s = seed >>> 0
  const next = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
  for (let i = 0; i < 9; i++) next()
  return next
}
export const seedOf = (id: string): number => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
