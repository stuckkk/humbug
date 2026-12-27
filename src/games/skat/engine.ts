import { sumPoints, type Card } from '../../core/cards'
import { notReady, type Result } from '../../core/game'
import { nextRandom, shuffle } from '../../core/rng'
import { legalCards, winningPlay, type TrickRules } from '../../core/trick'
import { BIDS, cleanDeclaration, evaluate, skatDeck, skatRules } from './rules'
import { tallyOf } from './tally'
import type { SkatAction, SkatOptions, SkatRecord, SkatState } from './types'

export function createGame(seats: number, options: SkatOptions, seed: number): SkatState {
  const [r, rng] = nextRandom(seed >>> 0)
  const state: SkatState = {
    options,
    round: 1,
    totalRounds: options.rounds,
    phase: 'bidding',
    ready: Array(seats).fill(false),
    dealer: Math.floor(r * seats),
    turn: 0,
    active: [],
    hands: [],
    skat: [],
    scores: Array(seats).fill(0),
    auction: { bidder: 0, holder: 0, value: 0, asked: false, passed: [], said: [], refused: [] },
    declarer: null,
    declaration: null,
    fullHand: [],
    ramsch: null,
    kontra: null,
    trick: [],
    tricks: [],
    bockLeft: 0,
    notice: null,
    history: [],
    rng,
  }
  deal(state)
  return state
}

const seatCount = (state: SkatState) => state.scores.length

/** Shuffles and deals for the current round and dealer (mutates). */
function deal(state: SkatState): void {
  const n = seatCount(state)
  const [deck, rng] = shuffle(skatDeck(), state.rng)
  state.rng = rng
  state.active = [1, 2, 3].map(i => (state.dealer + i) % n)
  state.hands = Array.from({ length: n }, () => [])
  state.active.forEach((seat, i) => (state.hands[seat] = deck.slice(i * 10, i * 10 + 10)))
  state.skat = deck.slice(30)
  state.phase = 'bidding'
  state.ready = Array(n).fill(false)
  state.auction = { bidder: state.active[1], holder: state.active[0], value: 0, asked: false, passed: [], said: Array(n).fill(0), refused: Array(n).fill(0) }
  state.turn = state.active[1]
  state.declarer = null
  state.declaration = null
  state.fullHand = []
  state.ramsch = null
  state.kontra = null
  state.trick = []
  state.tricks = []
}

/** Ramsch and the time before a declaration use Grand's order. */
export function rulesOf(state: Pick<SkatState, 'declaration'>): TrickRules {
  return skatRules(state.declaration?.contract ?? 'grand')
}

/** The next seat in play order among the three playing seats. */
export function nextActive(active: readonly number[], seat: number): number {
  return active[(active.indexOf(seat) + 1) % active.length]
}

/** Bids the seat may name now. */
export function openBids(state: SkatState, seat: number): number[] {
  const a = state.auction
  if (state.phase !== 'bidding' || state.turn !== seat || a.asked) return []
  if (a.bidder === null) return [18]
  return BIDS.filter(b => b > a.value)
}

/** One of the two current bidders has passed: the next pair, or the end of the auction. */
function afterPass(state: SkatState, loser: number): void {
  const a = state.auction
  const [fore, , rear] = state.active
  a.passed.push(loser)
  a.asked = false
  const winner = loser === a.holder ? a.bidder! : a.holder
  if (!a.passed.includes(rear) && rear !== winner) {
    a.holder = winner
    a.bidder = rear
    state.turn = rear
    return
  }
  if (a.value > 0) return declareBy(state, winner)
  // Two have passed without a bid: forehand may still play at 18. (Forehand only answers bids,
  // so without one it cannot have passed yet.)
  a.bidder = null
  a.holder = fore
  state.turn = fore
}

function declareBy(state: SkatState, seat: number): void {
  state.declarer = seat
  state.phase = 'skat'
  state.turn = seat
}

function notify(state: SkatState, code: string, seat: number | null): void {
  state.notice = { n: (state.notice?.n ?? 0) + 1, code, seat }
}

function everyonePassed(state: SkatState): void {
  if (!state.options.ramsch) {
    notify(state, 'allPassed', null)
    state.dealer = (state.dealer + 1) % seatCount(state)
    return deal(state)
  }
  state.ramsch = { passes: 0 }
  state.turn = state.active[0]
  state.phase = state.options.passSkat ? 'ramschSkat' : 'playing'
}

function afterRamschTurn(state: SkatState, seat: number): void {
  const last = seat === state.active[2]
  state.phase = last ? 'playing' : 'ramschSkat'
  state.turn = nextActive(state.active, seat)
}

export function playable(state: SkatState, seat: number): Card[] {
  if (state.phase !== 'playing' || state.turn !== seat) return []
  return legalCards(rulesOf(state), state.hands[seat], state.trick)
}

export function canKontra(state: SkatState, seat: number): boolean {
  return (
    state.options.kontra &&
    state.phase === 'playing' &&
    state.declarer !== null &&
    state.kontra === null &&
    seat !== state.declarer &&
    state.hands[seat].length === 10
  )
}

export function canRe(state: SkatState, seat: number): boolean {
  return state.phase === 'playing' && seat === state.declarer && !!state.kontra && !state.kontra.re && state.kontra.open
}

export function seatsToAct(state: SkatState): number[] {
  if (state.phase === 'gameOver') return []
  return state.phase === 'roundEnd' ? notReady(state.ready) : [state.turn]
}

const fail = (error: string): Result<SkatState> => ({ ok: false, error })

/** Splits two cards off a hand; null if they are not two different cards of it. */
function split(hand: readonly Card[], ids: unknown): [Card[], Card[]] | null {
  if (!Array.isArray(ids) || ids.length !== 2 || ids[0] === ids[1]) return null
  const away = hand.filter(c => ids.includes(c.id))
  return away.length === 2 ? [away, hand.filter(c => !away.includes(c))] : null
}

export function apply(prev: SkatState, seat: number, action: SkatAction): Result<SkatState> {
  const state = structuredClone(prev)
  const a = state.auction
  // Games saved by an older version do not have these yet.
  a.said ??= []
  a.refused ??= []
  const done: Result<SkatState> = { ok: true, state }

  // Kontra, Re and Ready do not depend on whose turn it is.
  switch (action.type) {
    case 'kontra':
      if (!canKontra(state, seat)) return fail('TOO_LATE')
      state.kontra = { by: seat, re: false, open: true }
      return done
    case 're':
      if (!canRe(state, seat)) return fail('TOO_LATE')
      state.kontra!.re = true
      return done
    case 'ready':
      if (state.phase !== 'roundEnd') return fail('NOT_NOW')
      state.ready[seat] = true
      if (state.ready.every(Boolean)) {
        state.round += 1
        state.dealer = (state.dealer + 1) % seatCount(state)
        deal(state)
      }
      return done
  }
  if (state.phase === 'roundEnd' || state.phase === 'gameOver') return fail('NOT_NOW')
  if (state.turn !== seat) return fail('NOT_YOUR_TURN')

  switch (action.type) {
    case 'bid': {
      if (state.phase !== 'bidding') return fail('NOT_NOW')
      if (!openBids(state, seat).includes(action.value)) return fail('BAD_BID')
      a.value = action.value
      a.said[seat] = action.value
      if (a.bidder === null) declareBy(state, seat)
      else {
        a.asked = true
        state.turn = a.holder
      }
      return done
    }
    case 'hold': {
      if (state.phase !== 'bidding' || !a.asked) return fail('NOT_NOW')
      a.asked = false
      a.said[seat] = a.value
      state.turn = a.bidder!
      return done
    }
    case 'pass': {
      if (state.phase !== 'bidding') return fail('NOT_NOW')
      a.refused[seat] = a.asked ? a.value : openBids(state, seat)[0] ?? 0
      if (a.bidder === null) {
        a.passed.push(seat)
        everyonePassed(state)
      } else afterPass(state, seat)
      return done
    }
    case 'takeSkat': {
      if (state.phase === 'skat') state.phase = 'declare'
      else if (state.phase === 'ramschSkat') state.phase = 'ramschDiscard'
      else return fail('NOT_NOW')
      state.hands[seat].push(...state.skat)
      state.skat = []
      return done
    }
    case 'passSkat': {
      if (state.phase !== 'ramschSkat') return fail('NOT_NOW')
      state.ramsch!.passes += 1
      afterRamschTurn(state, seat)
      return done
    }
    case 'discard': {
      if (state.phase !== 'ramschDiscard') return fail('NOT_NOW')
      const parts = split(state.hands[seat], action.discard)
      if (!parts) return fail('NO_SUCH_CARD')
      if (parts[0].some(c => c.rank === 'J')) return fail('NO_JACKS')
      ;[state.skat, state.hands[seat]] = parts
      afterRamschTurn(state, seat)
      return done
    }
    case 'declare': {
      if (state.phase !== 'skat' && state.phase !== 'declare') return fail('NOT_NOW')
      const hand = state.phase === 'skat'
      const declaration = cleanDeclaration(action.declaration, hand, a.value)
      if (!declaration) return fail('BAD_ACTION')
      if (!hand) {
        const parts = split(state.hands[seat], action.discard)
        if (!parts) return fail('NO_SUCH_CARD')
        ;[state.skat, state.hands[seat]] = parts
      }
      state.fullHand = [...state.hands[seat], ...state.skat]
      state.declaration = declaration
      state.phase = 'playing'
      state.turn = state.active[0]
      return done
    }
    case 'play': {
      if (state.phase !== 'playing') return fail('NOT_NOW')
      const card = state.hands[seat].find(c => c.id === action.card)
      if (!card) return fail('NO_SUCH_CARD')
      if (!playable(state, seat).includes(card)) return fail('MUST_FOLLOW_SUIT')
      playCard(state, seat, card)
      return done
    }
    default:
      return fail('BAD_ACTION')
  }
}

function playCard(state: SkatState, seat: number, card: Card): void {
  state.hands[seat] = state.hands[seat].filter(c => c !== card)
  state.trick.push({ seat, card })
  if (state.kontra && seat === state.declarer) state.kontra.open = false
  if (state.trick.length < 3) {
    state.turn = nextActive(state.active, seat)
    return
  }
  const winner = winningPlay(rulesOf(state), state.trick).seat
  state.tricks.push({ plays: state.trick, winner, points: sumPoints(state.trick.map(p => p.card)) })
  state.trick = []
  state.turn = winner
  const nullLost = state.declaration?.contract === 'null' && winner === state.declarer
  if (nullLost || state.active.every(s => state.hands[s].length === 0)) endRound(state)
}

function endRound(state: SkatState): void {
  const n = seatCount(state)
  const points = Array<number>(n).fill(0)
  for (const t of state.tricks) points[t.winner] += t.points
  const bockFactor = state.bockLeft > 0 ? 2 : 1
  const record = state.ramsch ? scoreRamsch(state, points) : scoreGame(state, points)
  record.factor *= bockFactor
  record.deltas = record.deltas.map(d => d * bockFactor)
  if (state.options.seegerFabian && state.declarer !== null) {
    const declarer = state.declarer
    record.deltas = record.deltas.map((d, i) => {
      if (i === declarer) return d + (record.won ? 50 : -50)
      return record.won ? d : d + (n === 4 ? 30 : 40)
    })
  }
  record.deltas.forEach((d, i) => (state.scores[i] += d))
  record.totals = [...state.scores]
  record.tally = tallyOf(state)
  if (state.bockLeft > 0) state.bockLeft -= 1
  if (state.options.bock && state.declaration) {
    const d = state.declaration
    const split = d.contract !== 'null' && !record.won && points[state.declarer!] === 60
    const triggers = [split, !record.won && !!state.kontra, d.contract === 'grand' && d.hand && record.won].filter(Boolean).length
    state.bockLeft += triggers * n
  }
  state.history.push(record)
  state.phase = state.round >= state.totalRounds ? 'gameOver' : 'roundEnd'
}

/** Declarer's points include the skat (written into `points`). */
function scoreGame(state: SkatState, points: number[]): SkatRecord {
  const declarer = state.declarer!
  points[declarer] += sumPoints(state.skat)
  const mine = state.tricks.filter(t => t.winner === declarer).length
  const v = evaluate({
    declaration: state.declaration!,
    fullHand: state.fullHand,
    bid: state.auction.value,
    points: points[declarer],
    declarerTricks: mine,
    opponentTricks: state.tricks.length - mine,
  })
  const factor = state.kontra ? (state.kontra.re ? 4 : 2) : 1
  const deltas = points.map((_, i) => (i === declarer ? (v.won ? 1 : -2) * v.value * factor : 0))
  return {
    round: state.round,
    kind: 'game',
    declarer,
    declaration: state.declaration,
    bid: state.auction.value,
    ...v,
    factor,
    points,
    skat: state.skat,
    deltas,
    totals: [],
  }
}

function scoreRamsch(state: SkatState, points: number[]): SkatRecord {
  points[state.tricks[state.tricks.length - 1].winner] += sumPoints(state.skat)
  const took = (seat: number) => state.tricks.filter(t => t.winner === seat).length
  const march = state.active.find(s => took(s) === state.tricks.length)
  const virgins = state.active.filter(s => took(s) === 0).length
  const factor = 2 ** state.ramsch!.passes * (march === undefined && virgins > 0 ? 2 : 1)
  const most = Math.max(...state.active.map(s => points[s]))
  const deltas = points.map((p, i) => {
    if (!state.active.includes(i)) return 0
    if (march !== undefined) return i === march ? 120 * factor : 0
    return p === most ? -p * factor : 0
  })
  return {
    round: state.round,
    kind: 'ramsch',
    declarer: march ?? null,
    declaration: null,
    bid: 0,
    won: march !== undefined,
    overbid: false,
    matadors: 0,
    steps: [],
    base: 0,
    value: march !== undefined ? 120 : most,
    factor,
    points,
    skat: state.skat,
    deltas,
    totals: [],
  }
}
