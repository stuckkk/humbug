import type { SkatState } from './types'

/** What each seat did in a finished round, for the final sheet. */
export function tallyOf(state: SkatState): Record<string, number[]> {
  const seats = state.scores.map((_, i) => i)
  const { said } = state.auction
  const played = (s: number) => state.tricks.flatMap(t => t.plays.filter(p => p.seat === s).map(p => p.card))
  return {
    // A lost Null ends early and leaves cards in the hands.
    jacks: seats.map(s => [...played(s), ...state.hands[s]].filter(c => c.rank === 'J').length),
    played: seats.map(s => Number(state.active.includes(s))),
    passed: seats.map(s => Number(state.active.includes(s) && said[s] === 0 && s !== state.declarer)),
    outbid: seats.map(s => (s === state.declarer ? 0 : said[s])),
    kontra: seats.map(s => Number(state.kontra?.by === s)),
  }
}
