import { canKontra, canRe, openBids, playable } from './engine'
import type { SkatState, SkatView } from './types'

export function viewFor(state: SkatState, seat: number): SkatView {
  const over = state.phase === 'roundEnd' || state.phase === 'gameOver'
  // The declarer knows what they put away. After a Hand game nobody knows the skat before the end;
  // in Ramsch only the last player to swap knows it for sure, which the app leaves to memory.
  const ownDiscard = state.declaration !== null && !state.declaration.hand && seat === state.declarer
  return {
    game: 'skat',
    seat,
    options: state.options,
    round: state.round,
    totalRounds: state.totalRounds,
    phase: state.phase,
    dealer: state.dealer,
    turn: state.turn,
    ready: state.ready,
    scores: state.scores,
    handCounts: state.hands.map(h => h.length),
    notice: state.notice,
    active: state.active,
    idle: !state.active.includes(seat),
    hand: state.hands[seat],
    auction: state.auction,
    bids: openBids(state, seat),
    declarer: state.declarer,
    declaration: state.declaration,
    openHand: state.declaration?.ouvert ? state.hands[state.declarer!] : null,
    ramsch: state.ramsch,
    kontra: state.kontra && { by: state.kontra.by, re: state.kontra.re },
    canKontra: canKontra(state, seat),
    canRe: canRe(state, seat),
    skat: over || ownDiscard ? state.skat : null,
    leftover: over ? state.hands : null,
    trick: state.trick,
    tricks: state.tricks,
    legal: playable(state, seat).map(c => c.id),
    bockLeft: state.bockLeft,
    history: state.history,
  }
}
