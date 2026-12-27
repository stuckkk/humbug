import type { TrickRules } from '../../core/trick'
import { isCharlie, isFox } from './rules'
import type { DokoState } from './types'

/** What each seat did in a finished round, for the final sheet. */
export function tallyOf(state: DokoState, rules: TrickRules): Record<string, number[]> {
  const { tricks, parties, wedding, poverty } = state
  const solo = state.soloist !== null
  const zero = () => parties.map(() => 0)
  const is = (seat: number | null | undefined) => parties.map((_, i) => Number(i === seat))
  const t = { points: zero(), tricks: zero(), trumps: zero(), foxCaught: zero(), foxLost: zero(), charlie: zero(), charlieCaught: zero(), fat: zero() }
  tricks.forEach((trick, i) => {
    const w = trick.winner
    t.points[w] += trick.points
    t.tricks[w] += 1
    // A solo has its own trumps and no special points.
    if (solo) return
    if (trick.points >= 40) t.fat[w] += 1
    for (const p of trick.plays) {
      const taken = parties[p.seat] !== parties[w]
      if (rules.group(p.card) === 'trump') t.trumps[p.seat] += 1
      if (state.pigs === null && isFox(p.card) && taken) {
        t.foxCaught[w] += 1
        t.foxLost[p.seat] += 1
      }
      if (i === tricks.length - 1 && isCharlie(p.card)) {
        if (p.seat === w) t.charlie[w] += 1
        else if (taken) t.charlieCaught[w] += 1
      }
    }
  })
  return { ...t, said: parties.map((_, s) => state.announcements.filter(a => a.seat === s).length), wedding: is(wedding?.seat), poor: is(poverty?.poor), rich: is(poverty?.rich) }
}
