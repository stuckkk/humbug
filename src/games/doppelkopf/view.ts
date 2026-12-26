import { isSolo, isClubQueen } from './rules'
import { announceRange, playable, reservationChoices } from './engine'
import type { DokoState, DokoView, Party } from './types'

/** Sides everyone can know: from solos, weddings, poverty, announcements and ♣Q on the table. */
function publicParties(state: DokoState): (Party | null)[] {
  if (state.phase === 'roundEnd' || state.phase === 'gameOver') return [...state.parties]
  const known: (Party | null)[] = [null, null, null, null]
  if (state.phase !== 'playing') return known
  if (isSolo(state.game) || state.game === 'poverty') return [...state.parties]
  if (state.wedding) {
    if (state.wedding.clarifiedIn !== null) return [...state.parties]
    known[state.wedding.seat] = 're'
    return known
  }
  for (const a of state.announcements) known[a.seat] = a.party
  let queens = 0
  for (const plays of [...state.tricks.map(t => t.plays), state.trick]) {
    for (const p of plays) {
      if (!isClubQueen(p.card)) continue
      queens++
      known[p.seat] = 're'
    }
  }
  const count = (p: Party) => known.filter(k => k === p).length
  // Both queens seen, or both Re players known: the rest is Kontra. Two known Kontra are not
  // enough the other way round, since a silent solo has three.
  if (queens === 2 || count('re') === 2) return known.map(k => k ?? 'kontra')
  if (count('kontra') === 3) return known.map(k => k ?? 're')
  return known
}

export function viewFor(state: DokoState, seat: number): DokoView {
  const open = state.wedding !== null && state.wedding.clarifiedIn === null
  const started = state.phase !== 'reservations'
  const revealed = state.phase === 'roundEnd' || state.phase === 'gameOver'
  const parties = publicParties(state)
  const settled = state.phase === 'playing' || revealed
  const myParty = !settled || (open && state.wedding!.seat !== seat) ? null : state.parties[seat]
  const silent = state.soloist !== null && !isSolo(state.game) && state.wedding === null
  return {
    game: 'doppelkopf',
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
    kind: state.game,
    hand: state.hands[seat],
    declared: state.reservations.map(r => r !== null),
    hadReservation: started ? state.reservations.map(r => r !== 'healthy') : null,
    myReservation: state.reservations[seat],
    choices: reservationChoices(state, seat),
    forcedSolo: state.forcedSolo,
    soloDone: state.soloDone,
    // A silent solo stays the soloist's secret until the cards have told everyone.
    soloist: silent && !revealed && seat !== state.soloist ? null : state.soloist,
    myParty,
    parties,
    wedding: state.wedding,
    poverty: state.poverty,
    pigs: state.pigsShown || state.pigs === seat ? state.pigs : null,
    superPigs: state.superPigsShown || state.superPigs === seat ? state.superPigs : null,
    announced: state.announced,
    announcements: state.announcements,
    canAnnounce: announceRange(state, seat),
    trick: state.trick,
    tricks: state.tricks,
    legal: playable(state, seat).map(c => c.id),
    bockLeft: state.bockLeft,
    history: state.history,
  }
}

/** Who plays with the viewer and who against: what is public, plus what follows from the own hand. */
export function sidesOf(view: DokoView): ('with' | 'against' | null)[] {
  const { seat, myParty } = view
  if (!myParty) return view.parties.map(() => null)
  const parties = view.parties.map((p, s) => (s === seat ? myParty : p))
  const count = (p: Party) => parties.filter(q => q === p).length
  let rest: Party | null = null
  if (view.soloist === seat || count('re') === 2) rest = 'kontra'
  // Re has two players unless one is alone, and the viewer would know that about themselves.
  else if (count('kontra') === 3 || (myParty === 're' && count('kontra') === 2 && view.wedding === null)) rest = 're'
  return parties.map((p, s) => (s === seat ? null : (p ?? rest) === null ? null : (p ?? rest) === myParty ? 'with' : 'against'))
}
