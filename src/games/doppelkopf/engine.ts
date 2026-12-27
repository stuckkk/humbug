import { sumPoints, type Card } from '../../core/cards'
import { notReady, type Result } from '../../core/game'
import { nextRandom, shuffle } from '../../core/rng'
import { legalCards, winningPlay, type TrickRules } from '../../core/trick'
import {
  cardsNeeded,
  dokoDeck,
  dokoRules,
  isCharlie,
  isClubQueen,
  isFox,
  isNormalTrump,
  isSolo,
  SEATS,
  scoreRound,
} from './rules'
import { tallyOf } from './tally'
import { SOLOS, type AnnounceRange, type DokoAction, type DokoOptions, type DokoState, type Level, type Party, type Reservation } from './types'

const each = <T>(value: T): T[] => Array<T>(SEATS).fill(value)

export function createGame(options: DokoOptions, seed: number): DokoState {
  const [r, rng] = nextRandom(seed >>> 0)
  const state: DokoState = {
    options,
    round: 0,
    totalRounds: options.rounds,
    phase: 'reservations',
    ready: each(false),
    dealer: Math.floor(r * SEATS),
    turn: 0,
    hands: [[], [], [], []],
    scores: each(0),
    reservations: each(null),
    forcedSolo: null,
    soloDone: each(false),
    game: 'normal',
    soloist: null,
    mandatory: false,
    parties: each<Party>('kontra'),
    wedding: null,
    poverty: null,
    povertyCards: [],
    pigs: null,
    pigsShown: false,
    superPigs: null,
    superPigsShown: false,
    announced: { re: 0, kontra: 0 },
    announcements: [],
    trick: [],
    tricks: [],
    bockLeft: 0,
    notice: null,
    history: [],
    rng,
  }
  state.round = 1
  deal(state)
  return state
}

export const leftOf = (seat: number): number => (seat + 1) % SEATS

export function rulesOf(state: Pick<DokoState, 'game' | 'options' | 'pigs' | 'superPigs'>): TrickRules {
  return dokoRules(state.game, state.options, state.pigs !== null, state.superPigs !== null)
}

/** Shuffles and deals for the current round and dealer (mutates). */
function deal(state: DokoState): void {
  const [deck, rng] = shuffle(dokoDeck(state.options), state.rng)
  state.rng = rng
  const size = deck.length / SEATS
  for (let i = 0; i < SEATS; i++) state.hands[i] = deck.slice(i * size, (i + 1) * size)
  state.phase = 'reservations'
  state.ready = each(false)
  state.reservations = each(null)
  state.game = 'normal'
  state.soloist = null
  state.mandatory = false
  state.parties = each<Party>('kontra')
  state.wedding = null
  state.poverty = null
  state.povertyCards = []
  state.pigs = null
  state.pigsShown = false
  state.superPigs = null
  state.superPigsShown = false
  state.announced = { re: 0, kontra: 0 }
  state.announcements = []
  state.trick = []
  state.tricks = []
  state.turn = leftOf(state.dealer)
  state.forcedSolo = null
  if (state.options.mandatorySolo) {
    const owed = state.soloDone.filter(d => !d).length
    if (owed > 0 && state.totalRounds - state.round + 1 <= owed) {
      let seat = leftOf(state.dealer)
      while (state.soloDone[seat]) seat = leftOf(seat)
      state.forcedSolo = seat
      state.reservations = state.reservations.map((_, i) => (i === seat ? null : 'healthy'))
    }
  }
}

const trumpCount = (hand: readonly Card[], state: DokoState) => {
  const rules = dokoRules('normal', state.options)
  return hand.filter(c => rules.group(c) === 'trump').length
}

/** What a seat may declare with its hand. */
export function reservationChoices(state: DokoState, seat: number): Reservation[] {
  if (state.phase !== 'reservations' || state.reservations[seat] !== null) return []
  if (state.forcedSolo === seat) return [...SOLOS]
  const hand = state.hands[seat]
  const out: Reservation[] = ['healthy']
  if (hand.filter(isClubQueen).length === 2) out.push('wedding')
  if (state.options.poverty && trumpCount(hand, state) <= 3) out.push('poverty')
  if (state.options.throwNines && hand.filter(c => c.rank === '9').length >= 5) out.push('nines')
  return [...out, ...SOLOS]
}

function notify(state: DokoState, code: string, seat: number | null): void {
  state.notice = { n: (state.notice?.n ?? 0) + 1, code, seat }
}

function resolveReservations(state: DokoState): void {
  const rank = (seat: number): number => {
    const r = state.reservations[seat]!
    if (isSolo(r)) return state.options.mandatorySolo && !state.soloDone[seat] ? 5 : 4
    return { nines: 3, poverty: 2, wedding: 1, healthy: 0 }[r]
  }
  let best = leftOf(state.dealer)
  for (let i = 1, seat = leftOf(best); i < SEATS; i++, seat = leftOf(seat)) if (rank(seat) > rank(best)) best = seat
  const r = state.reservations[best]!
  state.parties = state.hands.map(h => (h.some(isClubQueen) ? 're' : 'kontra'))

  if (isSolo(r)) {
    state.game = r
    state.soloist = best
    state.mandatory = state.options.mandatorySolo && !state.soloDone[best]
    state.parties = state.parties.map((_, i) => (i === best ? 're' : 'kontra'))
    return startPlay(state)
  }
  if (r === 'nines') {
    notify(state, 'nines', best)
    return deal(state)
  }
  if (r === 'poverty') {
    state.game = 'poverty'
    state.poverty = { poor: best, rich: null, asked: leftOf(best), returnedTrumps: null }
    state.phase = 'povertyGive'
    state.turn = best
    return
  }
  if (r === 'wedding') {
    state.game = 'wedding'
    state.wedding = { seat: best, partner: null, clarifiedIn: null }
  } else {
    // Both ♣Q in one hand, declared healthy: a solo only its player knows about.
    const queens = state.hands.findIndex(h => h.filter(isClubQueen).length === 2)
    if (queens >= 0) state.soloist = queens
  }
  startPlay(state)
}

function startPlay(state: DokoState): void {
  state.phase = 'playing'
  state.turn = state.mandatory ? state.soloist! : leftOf(state.dealer)
  if (isNormalTrump(state.game) && state.options.pigs) {
    const pair = (rank: string) => state.hands.findIndex(h => h.filter(c => c.suit === 'diamonds' && c.rank === rank).length === 2)
    const pigs = pair('A')
    if (pigs >= 0) {
      state.pigs = pigs
      const nines = state.options.superPigs ? pair('9') : -1
      if (nines >= 0) state.superPigs = nines
    }
  }
}

/** The range of levels a seat may announce now, or null. */
export function announceRange(state: DokoState, seat: number): AnnounceRange | null {
  if (state.phase !== 'playing') return null
  if (state.wedding && state.wedding.clarifiedIn === null) return null
  const party = state.parties[seat]
  const mine = state.announced[party]
  const theirs = state.announced[party === 're' ? 'kontra' : 're']
  const held = state.hands[seat].length
  const need = (l: Level) => cardsNeeded(l, state.options, state.wedding?.clarifiedIn ?? null)
  const inTime = (l: Level) => held >= need(l)
  if (mine === 0) {
    // A reply to the other side is allowed until one card after their deadline.
    const last = theirs > 0 ? Math.min(need(1), need(theirs) - 1) : need(1)
    return held >= last ? { min: 1, max: inTime(1) ? 5 : 1, left: held - last } : null
  }
  // Later steps have later deadlines, so if the next one is open, all are. A side whose Re or
  // Kontra was only a late reply cannot go further (TSR 6.4.4).
  const next = (mine + 1) as Level
  if (mine === 5 || !inTime(next) || state.announcements.some(a => a.party === party && a.late)) return null
  return { min: next, max: 5, left: held - need(next) }
}

export function playable(state: DokoState, seat: number): Card[] {
  if (state.phase !== 'playing' || state.turn !== seat) return []
  return legalCards(rulesOf(state), state.hands[seat], state.trick)
}

export function seatsToAct(state: DokoState): number[] {
  switch (state.phase) {
    case 'reservations':
      return state.reservations.flatMap((r, i) => (r === null ? [i] : []))
    case 'roundEnd':
      return notReady(state.ready)
    case 'gameOver':
      return []
    default:
      return [state.turn]
  }
}

const fail = (error: string): Result<DokoState> => ({ ok: false, error })

export function apply(prev: DokoState, seat: number, action: DokoAction): Result<DokoState> {
  const state = structuredClone(prev)
  const hand = state.hands[seat]
  const done: Result<DokoState> = { ok: true, state }
  const pick = (ids: unknown): Card[] | null => {
    if (!Array.isArray(ids) || ids.length !== 3 || new Set(ids).size !== 3) return null
    const cards = hand.filter(c => ids.includes(c.id))
    return cards.length === 3 ? cards : null
  }

  switch (action.type) {
    case 'declare': {
      if (state.phase !== 'reservations' || state.reservations[seat] !== null) return fail('NOT_NOW')
      if (!reservationChoices(state, seat).includes(action.reservation)) return fail('BAD_ACTION')
      state.reservations[seat] = action.reservation
      if (state.reservations.every(r => r !== null)) resolveReservations(state)
      return done
    }

    case 'give': {
      if (state.phase !== 'povertyGive' && state.phase !== 'povertyReturn') return fail('NOT_NOW')
      if (state.turn !== seat) return fail('NOT_YOUR_TURN')
      const cards = pick(action.cards)
      if (!cards) return fail('NO_SUCH_CARD')
      const rest = hand.filter(c => !cards.includes(c))
      const poverty = state.poverty!
      if (state.phase === 'povertyGive') {
        if (trumpCount(rest, state) > 0) return fail('ALL_TRUMPS')
        state.hands[seat] = rest
        state.povertyCards = cards
        state.phase = 'povertyOffer'
        state.turn = poverty.asked
        return done
      }
      state.hands[seat] = rest
      state.hands[poverty.poor].push(...cards)
      poverty.returnedTrumps = trumpCount(cards, state)
      state.parties = state.parties.map((_, i) => (i === poverty.poor || i === seat ? 're' : 'kontra'))
      startPlay(state)
      return done
    }

    case 'takePoverty': {
      if (state.phase !== 'povertyOffer') return fail('NOT_NOW')
      if (state.turn !== seat) return fail('NOT_YOUR_TURN')
      const poverty = state.poverty!
      if (action.accept === true) {
        poverty.rich = seat
        hand.push(...state.povertyCards)
        state.povertyCards = []
        state.phase = 'povertyReturn'
        return done
      }
      const next = leftOf(seat)
      if (next === poverty.poor) {
        notify(state, 'poverty', poverty.poor)
        deal(state)
        return done
      }
      poverty.asked = next
      state.turn = next
      return done
    }

    case 'announce': {
      const range = announceRange(state, seat)
      if (!range) return fail('TOO_LATE')
      if (!Number.isInteger(action.level) || action.level < range.min || action.level > range.max) return fail('BAD_ACTION')
      const party = state.parties[seat]
      state.announced[party] = action.level
      const late = state.hands[seat].length < cardsNeeded(1, state.options, state.wedding?.clarifiedIn ?? null)
      state.announcements.push({ seat, party, level: action.level, late: action.level === 1 && late, trick: state.tricks.length + 1 })
      return done
    }

    case 'play': {
      if (state.phase !== 'playing') return fail('NOT_NOW')
      if (state.turn !== seat) return fail('NOT_YOUR_TURN')
      const card = hand.find(c => c.id === action.card)
      if (!card) return fail('NO_SUCH_CARD')
      if (!playable(state, seat).includes(card)) return fail('MUST_FOLLOW_SUIT')
      playCard(state, seat, card)
      return done
    }

    case 'ready': {
      if (state.phase !== 'roundEnd') return fail('NOT_NOW')
      state.ready[seat] = true
      if (state.ready.every(Boolean)) {
        const last = state.history[state.history.length - 1]
        // A compulsory solo played by choice does not use up the deal (TSR 4.2.5).
        if (!(state.mandatory && state.forcedSolo === null && last.solo)) state.dealer = leftOf(state.dealer)
        state.round += 1
        deal(state)
      }
      return done
    }

    default:
      return fail('BAD_ACTION')
  }
}

function playCard(state: DokoState, seat: number, card: Card): void {
  const rules = rulesOf(state)
  state.hands[seat] = state.hands[seat].filter(c => c !== card)
  state.trick.push({ seat, card })
  if (state.pigs !== null && isFox(card)) state.pigsShown = true
  if (state.superPigs !== null && card.suit === 'diamonds' && card.rank === '9') state.superPigsShown = true
  if (state.trick.length < SEATS) {
    state.turn = leftOf(seat)
    return
  }
  const winner = winningPlay(rules, state.trick, state.hands[seat].length === 0).seat
  state.tricks.push({ plays: state.trick, winner, points: sumPoints(state.trick.map(p => p.card)) })
  state.trick = []
  state.turn = winner
  const w = state.wedding
  if (w && w.clarifiedIn === null) {
    if (winner !== w.seat) {
      w.partner = winner
      w.clarifiedIn = state.tricks.length
      state.parties = state.parties.map((_, i) => (i === w.seat || i === winner ? 're' : 'kontra'))
    } else if (state.tricks.length === 3) {
      w.clarifiedIn = 3
      state.soloist = w.seat
      state.parties = state.parties.map((_, i) => (i === w.seat ? 're' : 'kontra'))
    }
  }
  if (state.hands.every(h => h.length === 0)) endRound(state)
}

function endRound(state: DokoState): void {
  const { parties, tricks, options } = state
  const points = { re: 0, kontra: 0 }
  const count = { re: 0, kontra: 0 }
  const specials: { code: string; side: Party }[] = []
  const rules = rulesOf(state)
  tricks.forEach((t, i) => {
    const side = parties[t.winner]
    points[side] += t.points
    count[side] += 1
    if (t.points >= 40) specials.push({ code: 'doppelkopf', side })
    if (state.pigs === null) for (const p of t.plays) if (isFox(p.card) && parties[p.seat] !== side) specials.push({ code: 'fox', side })
    if (i === tricks.length - 1) {
      if (isCharlie(t.plays.find(p => p.seat === t.winner)!.card)) specials.push({ code: 'charlie', side })
      if (options.charlieCaught) for (const p of t.plays) if (isCharlie(p.card) && parties[p.seat] !== side) specials.push({ code: 'charlieCaught', side })
    }
  })
  const solo = state.soloist !== null
  const { winner, items, value } = scoreRound({ points, tricks: count, announced: state.announced, solo, specials })
  const factor = state.bockLeft > 0 ? 2 : 1
  const deltas = parties.map(p => {
    const sign = p === 're' ? 1 : -1
    return sign * value * factor * (solo && p === 're' ? 3 : 1)
  })
  deltas.forEach((d, i) => (state.scores[i] += d))
  if (state.mandatory) state.soloDone[state.soloist!] = true
  if (state.bockLeft > 0) state.bockLeft -= 1
  if (options.bock) {
    const lostCall = winner !== null && state.announced[winner === 're' ? 'kontra' : 're'] > 0
    const heartTrick = tricks.some(t => t.plays.every(p => p.card.suit === 'hearts' && rules.group(p.card) !== 'trump'))
    const triggers = [points.re === 120, lostCall, heartTrick].filter(Boolean).length
    state.bockLeft += 4 * triggers
  }
  state.history.push({
    round: state.round,
    deltas,
    totals: [...state.scores],
    game: state.game,
    solo,
    soloist: state.soloist,
    parties: [...parties],
    points,
    winner,
    items,
    value: Math.abs(value),
    factor,
    tally: tallyOf(state, rules),
  })
  state.phase = state.round >= state.totalRounds ? 'gameOver' : 'roundEnd'
}
