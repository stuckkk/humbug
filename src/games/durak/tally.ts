import type { DurakState, LoggedBout } from './types'

/** What each seat did in a finished round, for the final sheet. */
export function tallyOf(state: DurakState): Record<string, number[]> {
  const log = state.log ?? []
  const seats = state.scores.map((_, i) => i)
  const count = (of: (b: LoggedBout, seat: number) => number) => seats.map(s => log.reduce((n, b) => n + of(b, s), 0))
  const size = (b: LoggedBout) => b.pairs.reduce((n, p) => n + (p.defense ? 2 : 1), 0)
  const beaten = (b: LoggedBout) => b.pairs.flatMap(p => (p.defense ? [{ ...p, defense: p.defense }] : []))
  const calls = state.calls ?? []
  return {
    picked: count((b, s) => (b.taken && b.defender === s ? size(b) : 0)),
    pile: seats.map(s => Math.max(0, ...log.filter(b => b.taken && b.defender === s).map(size))),
    added: count((b, s) => b.pairs.slice(1).filter(p => p.by === s).length),
    beaten: count((b, s) => (b.defender === s ? beaten(b).length : 0)),
    // A plain card beaten with a trump.
    ruffed: count((b, s) => (b.defender === s ? beaten(b).filter(p => p.defense.suit === state.trump && p.attack.suit !== state.trump).length : 0)),
    passedOn: state.passedOn ?? seats.map(() => 0),
    right: seats.map(s => calls.filter(c => c.right && c.caller === s).length),
    wrong: seats.map(s => calls.filter(c => !c.right && c.caller === s).length),
    caught: seats.map(s => calls.filter(c => c.right && c.by === s).length),
  }
}
