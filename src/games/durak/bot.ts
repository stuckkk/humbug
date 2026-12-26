import type { Card, Suit } from '../../core/cards'
import { dealUnseen } from '../../core/determinize'
import type { BotLevel } from '../../core/game'
import { bestOf } from '../../core/trickSim'
import { act, attackCards, canDone, passOnCards, seatsToAct } from './engine'
import { canBeat, durakDeck, rankValue } from './rules'
import type { DurakAction, DurakState, DurakView, Pair } from './types'

const BUDGET_MS = 40

/** What keeping a card is worth: trumps far above everything else. */
const worth = (c: Card, trump: Suit): number => rankValue(c) + (c.suit === trump ? 14 : 0)

interface Situation {
  hand: readonly Card[]
  trump: Suit
  table: readonly Pair[]
  stock: number
  taking: boolean
  defending: boolean
  attack: readonly Card[]
  passOn: readonly Card[]
  canDone: boolean
  /** Cards the defender holds. */
  defenderCards: number
}

/** A sensible move by rules of thumb; also the policy inside the Sharp bot's simulations. */
function quickMove(x: Situation): DurakAction | null {
  const cost = (c: Card) => worth(c, x.trump)
  const cheapest = (cards: readonly Card[]) => cards.reduce((a, c) => (cost(c) < cost(a) ? c : a))

  if (x.defending) {
    if (x.passOn.length) {
      const c = cheapest(x.passOn)
      if (c.suit !== x.trump || x.stock === 0) return { type: 'passOn', card: c.id }
    }
    const open = x.table.filter(p => !p.defense)
    // Beat the hardest card first; if one cannot be beaten, taking early saves cards.
    let left = [...x.hand]
    let total = 0
    let first: DurakAction | null = null
    for (const p of [...open].sort((a, b) => cost(b.attack) - cost(a.attack))) {
      const able = left.filter(c => canBeat(c, p.attack, x.trump))
      if (!able.length) return { type: 'take' }
      const c = cheapest(able)
      total += c.suit === x.trump && p.attack.suit !== x.trump ? cost(c) - 12 : 0
      first ??= { type: 'defend', card: c.id, target: p.attack.id }
      left = left.filter(o => o !== c)
    }
    // With a full stock, high trumps are worth more than a few picked-up cards.
    const gained = x.table.length + x.table.filter(p => p.defense).length
    if (x.stock > 8 && total > 8 + gained * 2) return { type: 'take' }
    return first
  }

  if (x.table.length === 0) {
    // Prefer low cards, and pairs that allow adding more.
    const rate = (c: Card) => cost(c) - 1.5 * (x.hand.filter(o => o.rank === c.rank && o.suit !== x.trump).length - 1)
    return { type: 'attack', card: x.attack.reduce((a, c) => (rate(c) < rate(a) ? c : a)).id }
  }
  if (!x.canDone) return null
  if (x.attack.length) {
    const c = cheapest(x.attack)
    const pressing = x.defenderCards <= 2 && !x.taking
    const limit = x.stock > 0 ? (x.taking ? 7 : 8) : 12
    if (cost(c) <= limit || (x.stock === 0 && (c.suit !== x.trump || pressing))) return { type: 'attack', card: c.id }
  }
  return { type: 'done' }
}

const fromView = (v: DurakView): Situation => ({
  hand: v.hand,
  trump: v.trump,
  table: v.table,
  stock: v.stockCount,
  taking: v.taking,
  defending: v.canTake,
  attack: v.hand.filter(c => v.canAttack.includes(c.id)),
  passOn: v.hand.filter(c => v.canPassOn.includes(c.id)),
  canDone: v.canDone,
  defenderCards: v.handCounts[v.defender],
})

const fromState = (s: DurakState, seat: number): Situation => ({
  hand: s.hands[seat],
  trump: s.trump,
  table: s.table,
  stock: s.stock.length,
  taking: s.taking,
  defending: seat === s.defender && !s.taking && s.table.length > 0,
  attack: attackCards(s, seat),
  passOn: passOnCards(s, seat),
  canDone: canDone(s, seat),
  defenderCards: s.hands[s.defender].length,
})

/** A full game state in line with what the viewer knows; the hidden cards are dealt at random. */
function imagine(view: DurakView, random: () => number): DurakState | null {
  const n = view.handCounts.length
  const seen = new Set<string>()
  const mark = (cards: readonly Card[]) => cards.forEach(c => seen.add(c.id))
  mark(view.hand)
  mark(view.discard)
  view.table.forEach(p => mark(p.defense ? [p.attack, p.defense] : [p.attack]))
  view.known.forEach((k, s) => s !== view.seat && mark(k))
  const trumpInStock = view.stockCount > 0
  if (trumpInStock) seen.add(view.trumpCard.id)
  const slots = view.handCounts.map((count, s) => ({ count: s === view.seat ? 0 : count - view.known[s].length, allowed: () => true }))
  slots.push({ count: Math.max(0, view.stockCount - 1), allowed: () => true })
  const dealt = dealUnseen(durakDeck(view.options.deck).filter(c => !seen.has(c.id)), slots, random)
  if (!dealt) return null
  return {
    // Played on without bluffs; otherwise everyone could always add something.
    options: { ...view.options, bluffing: false },
    round: 1,
    totalRounds: 1,
    phase: 'playing',
    ready: [],
    dealer: view.dealer,
    stock: trumpInStock ? [view.trumpCard, ...dealt[n]] : [],
    trumpCard: view.trumpCard,
    trump: view.trump,
    hands: view.handCounts.map((_, s) => (s === view.seat ? view.hand : [...view.known[s], ...dealt[s]])),
    scores: Array(n).fill(0),
    attacker: view.attacker,
    defender: view.defender,
    table: view.table,
    taking: view.taking,
    passed: Array(n).fill(false),
    limit: view.limit,
    untouched: view.discard.length === 0,
    out: view.out,
    discard: [],
    known: view.handCounts.map(() => []),
    lastBout: null,
    bouts: 0,
    log: null,
    notice: null,
    calls: [],
    bluffs: [],
    resting: [],
    returned: [],
    caught: [],
    wrongCall: [],
    history: [],
    rng: 0,
  }
}

const copy = (s: DurakState): DurakState => ({
  ...s,
  hands: s.hands.map(h => [...h]),
  stock: [...s.stock],
  table: s.table.map(p => ({ ...p })),
  passed: [...s.passed],
  out: [...s.out],
  discard: [],
  known: s.known.map(() => []),
  scores: [...s.scores],
  history: [],
})

/** Plays the imagined game to its end. Being the Durak costs 1, an early exit is slightly better. */
function playOut(start: DurakState, seat: number, first: DurakAction, random: () => number): number {
  const s = copy(start)
  if (act(s, seat, first)) return -2
  for (let i = 0; i < 400 && s.phase === 'playing'; i++) {
    const acting = seatsToAct(s)
    const who = acting[0]
    const x = fromState(s, who)
    let move = quickMove(x)
    if (move?.type === 'attack' && s.table.length === 0 && random() < 0.08) move = { type: 'attack', card: s.hands[who][Math.floor(random() * s.hands[who].length)].id }
    if (!move || act(s, who, move)) break
  }
  const result = s.history[0]
  if (!result) return -0.5
  const n = s.hands.length
  if (result.durak === seat) return -1
  const place = result.order.indexOf(seat)
  return (1 - place / n) * 0.1 + (result.durak === null ? 0 : 1 / (n - 1)) * 0.2
}

function candidates(view: DurakView): DurakAction[] {
  const out: DurakAction[] = [
    ...view.canAttack.map((card): DurakAction => ({ type: 'attack', card })),
    ...view.canPassOn.map((card): DurakAction => ({ type: 'passOn', card })),
  ]
  if (view.canTake) {
    // All ways to beat the open card with the fewest answers; the others follow later.
    const open = view.table.filter(p => !p.defense).map(p => p.attack.id)
    const ways = open.map(target => Object.entries(view.canDefend).filter(([, t]) => t.includes(target)).map(([card]) => ({ card, target })))
    if (ways.every(w => w.length > 0)) out.push(...ways.sort((a, b) => a.length - b.length)[0].map((w): DurakAction => ({ type: 'defend', ...w })))
    out.push({ type: 'take' })
  }
  if (view.canDone) out.push({ type: 'done' })
  return out
}

/** How often a bot notices a card that does not belong there, and how often it tries one itself. */
const NOTICES: Record<BotLevel, number> = { relaxed: 0.45, sharp: 0.85 }
const BLUFFS: Record<BotLevel, number> = { relaxed: 0.06, sharp: 0.12 }

/** Cards on the table that look like bluffs: nothing there gives their rank a right to be, or no neighbour played them. */
function suspicious(view: DurakView): string[] {
  const { table, defender, options, out, handCounts } = view
  const beside = (step: number) => {
    let s = defender
    do s = (s + step + handCounts.length) % handCounts.length
    while (out.includes(s))
    return s
  }
  // After passing on, the neighbours are no longer those of the moment the card was played.
  const neighbours = options.neighbours && !options.passing ? [beside(1), beside(-1)] : null
  return table.flatMap(p => {
    if (!view.canCall.includes(p.attack.id)) return []
    // The opening card and everything beaten count; other open cards of the rank may be bluffs themselves.
    const ranked = table.some((o, i) => o.defense?.rank === p.attack.rank || (o.attack.rank === p.attack.rank && (i === 0 || o.defense !== null)))
    return !ranked || (neighbours && !neighbours.includes(p.by)) ? [p.attack.id] : []
  })
}

/** Instead of adding nothing, a bot now and then slips in its weakest card; more often once the stock is gone. */
function maybeBluff(view: DurakView, level: BotLevel, random: () => number): DurakAction | null {
  const cards = view.hand.filter(c => c.suit !== view.trump && view.canBluff.includes(c.id))
  if (!cards.length || random() >= BLUFFS[level] * (view.stockCount === 0 ? 2 : 1)) return null
  return { type: 'attack', card: cards.reduce((a, c) => (rankValue(c) < rankValue(a) ? c : a)).id }
}

export function chooseBotAction(view: DurakView, level: BotLevel, random: () => number): DurakAction | null {
  if (view.phase === 'roundEnd') return view.ready[view.seat] ? null : { type: 'ready' }
  if (view.phase === 'gameOver') return null
  if (!view.canTake && !view.canDone && !(view.table.length === 0 && view.attacker === view.seat)) return null
  const bluffs = suspicious(view)
  if (bluffs.length && random() < NOTICES[level]) return { type: 'call', card: bluffs[0] }
  // Picking up, and nothing to call.
  if (view.canDone && view.seat === view.defender) return { type: 'done' }
  const move = chooseMove(view, level, random)
  return (move?.type === 'done' && maybeBluff(view, level, random)) || move
}

function chooseMove(view: DurakView, level: BotLevel, random: () => number): DurakAction | null {
  const quick = quickMove(fromView(view))
  if (level === 'relaxed') return quick
  const options = candidates(view)
  if (options.length <= 1) return options[0] ?? quick
  const usual = JSON.stringify(quick)
  const { best } = bestOf(options, 120, BUDGET_MS, () => {
    const state = imagine(view, random)
    return state && (a => playOut(state, view.seat, a, random) + (JSON.stringify(a) === usual ? 0.03 : 0))
  })
  return best
}
