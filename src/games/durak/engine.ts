import type { Card } from '../../core/cards'
import { notReady, type Result } from '../../core/game'
import { nextRandom, shuffle } from '../../core/rng'
import { canBeat, durakDeck, HAND_SIZE, rankValue } from './rules'
import { tallyOf } from './tally'
import type { DurakAction, DurakOptions, DurakState } from './types'

export function createGame(seats: number, options: DurakOptions, seed: number): DurakState {
  const [r, rng] = nextRandom(seed >>> 0)
  const trumpCard = durakDeck(options.deck)[0]
  const state: DurakState = {
    options,
    round: 1,
    totalRounds: options.rounds,
    phase: 'playing',
    ready: Array(seats).fill(false),
    dealer: Math.floor(r * seats),
    stock: [],
    trumpCard,
    trump: trumpCard.suit,
    hands: [],
    scores: Array(seats).fill(0),
    attacker: 0,
    defender: 1,
    table: [],
    taking: false,
    passed: Array(seats).fill(false),
    limit: HAND_SIZE,
    untouched: true,
    out: [],
    discard: [],
    known: [],
    lastBout: null,
    bouts: 0,
    log: [],
    notice: null,
    calls: [],
    bluffs: [],
    resting: [],
    returned: [],
    caught: Array(seats).fill(false),
    wrongCall: Array(seats).fill(false),
    history: [],
    rng,
  }
  deal(state)
  return state
}

function deal(state: DurakState): void {
  const n = state.scores.length
  const [deck, rng] = shuffle(durakDeck(state.options.deck), state.rng)
  state.rng = rng
  state.hands = Array.from({ length: n }, (_, i) => {
    const from = ((i - state.dealer - 1 + n) % n) * HAND_SIZE
    return deck.slice(from, from + HAND_SIZE)
  })
  // Drawn from the end; the trump card goes last. Without a stock the last card dealt shows trump.
  const rest = deck.slice(n * HAND_SIZE)
  state.trumpCard = rest[0] ?? deck[deck.length - 1]
  state.stock = rest
  state.trump = state.trumpCard.suit
  state.phase = 'playing'
  state.ready = Array(n).fill(false)
  state.out = []
  state.discard = []
  state.known = state.hands.map(h => (rest.length === 0 ? h.filter(c => c.id === state.trumpCard.id) : []))
  state.lastBout = null
  state.bouts = 0
  state.log = []
  state.untouched = true
  state.calls = []
  state.passedOn = Array(n).fill(0)
  state.caught = Array(n).fill(false)
  const previous = state.history[state.history.length - 1]
  if (state.options.durakDefends && previous && previous.durak !== null) state.attacker = (previous.durak + n - 1) % n
  else state.attacker = lowestTrumpHolder(state)
  startBout(state, state.attacker)
}

function lowestTrumpHolder(state: DurakState): number {
  let best = (state.dealer + 1) % state.hands.length
  let low = Infinity
  state.hands.forEach((hand, seat) => {
    for (const c of hand) {
      if (c.suit === state.trump && rankValue(c) < low) {
        low = rankValue(c)
        best = seat
      }
    }
  })
  return best
}

const isIn = (state: DurakState, seat: number) => !state.out.includes(seat)

/** The next seat clockwise that is still in the game. */
export function nextIn(state: DurakState, seat: number): number {
  const n = state.hands.length
  let s = (seat + 1) % n
  while (!isIn(state, s)) s = (s + 1) % n
  return s
}

function previousIn(state: DurakState, seat: number): number {
  const n = state.hands.length
  let s = (seat + n - 1) % n
  while (!isIn(state, s)) s = (s + n - 1) % n
  return s
}

function setLimit(state: DurakState): void {
  const max = state.options.firstFive && state.untouched ? 5 : 6
  state.limit = Math.min(max, state.hands[state.defender].length)
}

function startBout(state: DurakState, attacker: number): void {
  state.attacker = attacker
  state.defender = nextIn(state, attacker)
  state.table = []
  state.taking = false
  state.passed = state.passed.map(() => false)
  state.bluffs = []
  state.resting = []
  state.returned = []
  state.wrongCall = state.passed.map(() => false)
  setLimit(state)
}

/** Cards the seat may put down as an attack now. */
export function attackCards(state: DurakState, seat: number): Card[] {
  if (state.phase !== 'playing' || seat === state.defender || !isIn(state, seat)) return []
  if (state.table.length === 0) return seat === state.attacker ? state.hands[seat] : []
  if (state.table.length >= state.limit) return []
  if (state.options.neighbours && seat !== previousIn(state, state.defender) && seat !== nextIn(state, state.defender)) return []
  const lies = (c: Card) => state.table.some(p => p.attack.rank === c.rank || p.defense?.rank === c.rank)
  // Refusing a card that went back gives nothing away: the call has shown that its rank only lies there through bluffs.
  return state.hands[seat].filter(c => lies(c) && (!state.returned?.includes(c.id) || fits(state, c)))
}

/** Cards the seat could add although it is not allowed to. */
export function bluffCards(state: DurakState, seat: number): Card[] {
  if (!state.options.bluffing || state.phase !== 'playing' || seat === state.defender || !isIn(state, seat)) return []
  if (state.table.length === 0 || state.table.length >= state.limit || state.caught[seat]) return []
  const allowed = attackCards(state, seat)
  return state.hands[seat].filter(c => !allowed.includes(c))
}

/**
 * Whether the rank of `card` is on the table by right, not just through bluffs nobody has beaten yet.
 * Players are not told if it is not: that would give the first bluff away.
 */
const fits = (state: DurakState, card: Card): boolean =>
  state.table.some(p => p.defense?.rank === card.rank || (p.attack.rank === card.rank && (p.defense !== null || !state.bluffs.includes(p.attack.id))))

/** Cards on the table the seat may call. The opening card is always allowed, so it cannot be a bluff. */
export function callableCards(state: DurakState, seat: number): Card[] {
  if (!state.options.bluffing || state.phase !== 'playing' || !isIn(state, seat) || state.wrongCall[seat]) return []
  return state.table.slice(1).flatMap(p => (p.defense || p.by === seat ? [] : [p.attack]))
}

/** Cards with which the defender may pass the attack on (Perevodnoy). */
export function passOnCards(state: DurakState, seat: number): Card[] {
  if (state.phase !== 'playing' || !state.options.passing || seat !== state.defender || state.taking) return []
  if (state.table.length === 0 || state.table.some(p => p.defense)) return []
  const max = state.options.firstFive && state.untouched ? 5 : 6
  const needed = state.table.length + 1
  if (needed > max || state.hands[nextIn(state, seat)].length < needed) return []
  // With nothing beaten, all attack cards but bluffs share the rank of the first.
  return state.hands[seat].filter(c => c.rank === state.table[0].attack.rank)
}

const allBeaten = (state: DurakState) => state.table.every(p => p.defense)

export function canDone(state: DurakState, seat: number): boolean {
  if (state.phase !== 'playing' || state.table.length === 0 || state.passed[seat]) return false
  if (!state.taking && !allBeaten(state)) return false
  // Someone picking up gets to look at what is added after that.
  if (seat === state.defender) return state.taking && callableCards(state, seat).length > 0
  return attackCards(state, seat).length > 0 || bluffCards(state, seat).length > 0
}

/** Seats that could still do something about this attack and have not declined. */
const pending = (state: DurakState): number[] => state.hands.flatMap((_, i) => (canDone(state, i) ? [i] : []))

export function canTake(state: DurakState, seat: number): boolean {
  return state.phase === 'playing' && seat === state.defender && !state.taking && state.table.length > 0 && !allBeaten(state)
}

export function seatsToAct(state: DurakState): number[] {
  if (state.phase === 'gameOver') return []
  if (state.phase === 'roundEnd') return notReady(state.ready)
  if (state.table.length === 0) return [state.attacker]
  return state.taking || allBeaten(state) ? pending(state) : [state.defender]
}

/** Ends the bout once nobody can or wants to add a card. */
function settle(state: DurakState): void {
  if (state.table.length === 0 || !(state.taking || allBeaten(state)) || pending(state).length > 0) return
  const { attacker, defender } = state
  const cards = state.table.flatMap(p => (p.defense ? [p.attack, p.defense] : [p.attack]))
  state.lastBout = { pairs: state.table, defender, taken: state.taking }
  state.bouts += 1
  // Everyone's own cards on the table go back in thought. Beating only starts once nobody passes on any more.
  state.log?.push({
    ...state.lastBout,
    hands: state.hands.map((h, s) => [...h, ...state.table.flatMap(p => [...(p.by === s ? [p.attack] : []), ...(p.defense && s === defender ? [p.defense] : [])])]),
  })
  if (state.taking) {
    state.hands[defender].push(...cards)
    state.known[defender].push(...cards)
  } else {
    state.discard.push(...cards)
    state.untouched = false
  }
  const unnoticed = state.unnoticed ?? state.hands.map(() => 0)
  state.unnoticed = unnoticed.map((x, s) => x + state.table.filter(p => p.by === s && state.bluffs.includes(p.attack.id)).length)
  const taken = state.taking
  state.table = []

  // Refill: attacker first, then clockwise, the defender last.
  const n = state.hands.length
  const order = [attacker]
  for (let s = (attacker + 1) % n; s !== attacker; s = (s + 1) % n) if (s !== defender) order.push(s)
  order.push(defender)
  for (const s of order) {
    while (isIn(state, s) && state.hands[s].length < HAND_SIZE && state.stock.length > 0) {
      const card = state.stock.pop()!
      state.hands[s].push(card)
      if (card.id === state.trumpCard.id) state.known[s].push(card)
    }
  }
  if (state.stock.length === 0) for (const s of order) if (isIn(state, s) && state.hands[s].length === 0) state.out.push(s)

  const left = state.hands.flatMap((_, i) => (isIn(state, i) ? [i] : []))
  if (left.length <= 1) return endRound(state, left[0] ?? null)
  startBout(state, taken || !isIn(state, defender) ? nextIn(state, defender) : defender)
}

function endRound(state: DurakState, durak: number | null): void {
  const deltas = state.scores.map((_, i) => (i === durak ? -1 : 0))
  state.scores = state.scores.map((s, i) => s + deltas[i])
  state.history.push({ round: state.round, deltas, totals: [...state.scores], durak, order: [...state.out], ...(state.log && { tally: tallyOf(state) }) })
  state.phase = state.round >= state.totalRounds ? 'gameOver' : 'roundEnd'
}

const fail = (error: string): Result<DurakState> => ({ ok: false, error })

export function apply(prev: DurakState, seat: number, action: DurakAction): Result<DurakState> {
  const state = structuredClone(prev)
  const error = act(state, seat, action)
  return error ? fail(error) : { ok: true, state }
}

/** Takes `card` out of the seat's hand. */
function remove(state: DurakState, seat: number, card: Card): void {
  state.hands[seat] = state.hands[seat].filter(c => c !== card)
  state.known[seat] = state.known[seat].filter(c => c.id !== card.id)
}

/** Carries the action out on `state` itself (bots simulate with it); returns an error code if it is not allowed. */
export function act(state: DurakState, seat: number, action: DurakAction): string | null {
  if (action.type === 'ready') {
    if (state.phase !== 'roundEnd') return 'NOT_NOW'
    state.ready[seat] = true
    if (state.ready.every(Boolean)) {
      state.round += 1
      state.dealer = (state.dealer + 1) % state.hands.length
      deal(state)
    }
    return null
  }
  if (state.phase !== 'playing') return 'NOT_NOW'
  const find = (id: string) => state.hands[seat].find(c => c.id === id)

  switch (action.type) {
    case 'attack': {
      const card = find(action.card)
      if (!card) return 'NO_SUCH_CARD'
      if (!attackCards(state, seat).includes(card)) {
        if (state.table.length === 0) return 'NOT_YOUR_TURN'
        if (!bluffCards(state, seat).includes(card)) return 'CANNOT_ADD'
        state.bluffs.push(card.id)
      } else if (state.table.length > 0 && !fits(state, card)) {
        state.bluffs.push(card.id)
        state.resting = [...(state.resting ?? []), card.id]
      }
      remove(state, seat, card)
      state.table.push({ attack: card, by: seat, defense: null })
      state.passed = state.passed.map(() => false)
      settle(state)
      return null
    }
    case 'defend': {
      if (seat !== state.defender || state.taking) return 'NOT_YOUR_TURN'
      const card = find(action.card)
      if (!card) return 'NO_SUCH_CARD'
      const pair = state.table.find(p => p.attack.id === action.target && !p.defense)
      if (!pair || !canBeat(card, pair.attack, state.trump)) return 'CANNOT_BEAT'
      remove(state, seat, card)
      pair.defense = card
      state.passed = state.passed.map(() => false)
      settle(state)
      return null
    }
    case 'passOn': {
      const card = find(action.card)
      if (!card) return 'NO_SUCH_CARD'
      if (!passOnCards(state, seat).includes(card)) return 'CANNOT_PASS_ON'
      remove(state, seat, card)
      state.table.push({ attack: card, by: seat, defense: null })
      state.passedOn = (state.passedOn ?? state.hands.map(() => 0)).map((x, i) => x + Number(i === seat))
      state.attacker = seat
      state.defender = nextIn(state, seat)
      state.passed = state.passed.map(() => false)
      setLimit(state)
      return null
    }
    case 'call': {
      const card = callableCards(state, seat).find(c => c.id === action.card)
      if (!card) return 'CANNOT_CALL'
      const { by } = state.table.find(p => p.attack === card)!
      const right = state.bluffs.includes(card.id)
      state.calls = [...(state.calls ?? []), { caller: seat, by, card, right, resting: right && !!state.resting?.includes(card.id) }]
      if (right) {
        state.table = state.table.filter(p => p.attack !== card)
        state.bluffs = state.bluffs.filter(id => id !== card.id)
        state.returned = [...(state.returned ?? []), card.id]
        state.hands[by].push(card)
        state.known[by].push(card)
        state.caught[by] = true
        state.passed = state.passed.map(() => false)
      } else state.wrongCall[seat] = true
      settle(state)
      return null
    }
    case 'take':
      if (!canTake(state, seat)) return 'NOT_NOW'
      state.taking = true
      // Picking up accepts what lies there now.
      state.passed = state.passed.map((_, i) => i === seat)
      settle(state)
      return null
    case 'done':
      if (!canDone(state, seat)) return 'NOT_NOW'
      state.passed[seat] = true
      settle(state)
      return null
    default:
      return 'BAD_ACTION'
  }
}
