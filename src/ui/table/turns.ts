import type { AnyView } from '../../games/registry'

/** Seats the table is visibly waiting for. */
export function activeSeats(v: AnyView): number[] {
  if (v.phase === 'roundEnd' || v.phase === 'gameOver') return []
  if (v.game === 'doppelkopf') return v.phase === 'reservations' ? v.declared.flatMap((d, i) => (d ? [] : [i])) : [v.turn]
  if (v.game === 'skat') return [v.turn]
  if (v.table.length === 0) return [v.attacker]
  // Who could still add a card stays secret, except for oneself.
  if (v.taking || v.table.every(p => p.defense)) return v.canDone ? [v.seat] : []
  return [v.defender]
}

export const isMyTurn = (v: AnyView): boolean => activeSeats(v).includes(v.seat)

export const isOver = (v: AnyView): boolean => v.phase === 'roundEnd' || v.phase === 'gameOver'

/** Tricks (or Durak bouts) finished in this round, and whether the next one has begun. */
export function progress(v: AnyView): { cleared: number; onTable: number } {
  if (v.game === 'durak') return { cleared: v.bouts, onTable: v.table.reduce((n, p) => n + (p.defense ? 2 : 1), 0) }
  return { cleared: v.tricks.length, onTable: v.trick.length }
}
