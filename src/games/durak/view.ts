import { attackCards, bluffCards, callableCards, canDone, canTake, passOnCards } from './engine'
import { canBeat } from './rules'
import type { DurakState, DurakView } from './types'

export function viewFor(state: DurakState, seat: number): DurakView {
  const hand = state.hands[seat]
  const canDefend: Record<string, string[]> = {}
  if (state.phase === 'playing' && seat === state.defender && !state.taking) {
    const open = state.table.filter(p => !p.defense)
    for (const c of hand) {
      const targets = open.filter(p => canBeat(c, p.attack, state.trump)).map(p => p.attack.id)
      if (targets.length) canDefend[c.id] = targets
    }
  }
  const over = state.phase === 'roundEnd' || state.phase === 'gameOver'
  // Who still could add a card is not shown: it would tell what they hold. Nor is which card is a bluff.
  return {
    game: 'durak',
    seat,
    options: state.options,
    round: state.round,
    totalRounds: state.totalRounds,
    phase: state.phase,
    dealer: state.dealer,
    ready: state.ready,
    scores: state.scores,
    handCounts: state.hands.map(h => h.length),
    notice: state.notice,
    hand,
    trumpCard: state.trumpCard,
    trump: state.trump,
    stockCount: state.stock.length,
    attacker: state.attacker,
    defender: state.defender,
    table: state.table,
    taking: state.taking,
    limit: state.limit,
    out: state.out,
    discard: state.discard,
    known: state.known,
    lastBout: state.lastBout,
    bouts: state.bouts,
    log: over ? (state.log ?? []) : null,
    canAttack: attackCards(state, seat).map(c => c.id),
    canBluff: bluffCards(state, seat).map(c => c.id),
    canCall: callableCards(state, seat).map(c => c.id),
    caught: state.caught ?? [],
    calls: state.calls ?? [],
    unnoticed: state.phase === 'gameOver' ? (state.unnoticed ?? null) : null,
    canDefend,
    canPassOn: passOnCards(state, seat).map(c => c.id),
    canTake: canTake(state, seat),
    canDone: canDone(state, seat),
    history: state.history,
  }
}
