import { cardPoints, sumPoints, SUITS, type Card, type Suit } from '../../core/cards'
import { dealUnseen } from '../../core/determinize'
import type { BotLevel } from '../../core/game'
import { shownVoids } from '../../core/trick'
import { bestOf, distinct, quickPlay, simDeck, simLegal, simulate, type SimCard, type SimPlay } from '../../core/trickSim'
import { BASE_VALUE, matadors, nullValue, skatDeck, skatRules, sureValue } from './rules'
import { CONTRACTS, type Contract, type Declaration, type SkatAction, type SkatView } from './types'

const BUDGET_MS = 40
const DECK = skatDeck()
const SIM = Object.fromEntries(CONTRACTS.map(c => [c, simDeck(DECK, skatRules(c))])) as Record<Contract, Map<string, SimCard>>
/** Cards of a suit that are not trump as jacks. */
const suitCards = (hand: readonly Card[], suit: Suit, contract: Contract) =>
  hand.filter(c => c.suit === suit && (contract === 'null' || c.rank !== 'J'))

/** How good a hand is for a contract; roughly the number of tricks' worth of strength. */
export function handScore(hand: readonly Card[], contract: Contract): number {
  if (contract === 'null') {
    // Safe if the i-th lowest card of each suit is no higher than every second rank.
    const rules = skatRules('null')
    let risk = 0
    for (const suit of SUITS) {
      const powers = suitCards(hand, suit, 'null').map(c => rules.power(c)).sort((a, b) => a - b)
      powers.forEach((p, i) => (risk += Math.max(0, p - 2 * i) * (i === 0 ? 1 : 0.6)))
    }
    return 9 - risk * 1.1
  }
  const has = (suit: Suit, rank: string) => hand.some(c => c.suit === suit && c.rank === rank)
  let score = 0
  const jackWorth: Record<Suit, number> = { clubs: 1.5, spades: 1.25, hearts: 1.05, diamonds: 0.95 }
  for (const suit of SUITS) if (has(suit, 'J')) score += jackWorth[suit] + (contract === 'grand' ? 0.25 : 0)
  for (const suit of SUITS) {
    const cards = suitCards(hand, suit, contract)
    if (suit === contract) {
      score += cards.length * 0.75 + (has(suit, 'A') ? 0.4 : 0) + (has(suit, '10') ? 0.25 : 0)
      continue
    }
    if (cards.length === 0) {
      score += contract === 'grand' ? 0.1 : 0.45
      continue
    }
    const ace = has(suit, 'A')
    const ten = has(suit, '10')
    if (ace) score += 1.1
    if (ten) score += ace ? 0.9 : cards.length >= 2 ? 0.3 : -0.3
    if (has(suit, 'K') && (ace || ten)) score += 0.2
    if (contract === 'grand' && ace && ten) score += cards.length * 0.25
    const losers = cards.length - Number(ace) - Number(ten && ace)
    score -= losers * 0.3
  }
  return score
}

/** Score from which a contract is worth playing with ten cards before seeing the skat. */
const NEEDED: Record<'suit' | 'grand' | 'null', number> = { suit: 6.3, grand: 5.9, null: 7.6 }
const needed = (c: Contract) => (c === 'null' ? NEEDED.null : c === 'grand' ? NEEDED.grand : NEEDED.suit)

const plain = (contract: Contract, hand = false): Declaration => ({ contract, hand, schneider: false, schwarz: false, ouvert: false })

/** The highest bid this hand supports by rule of thumb. */
function maxBid(hand: readonly Card[]): number {
  let max = 0
  for (const c of CONTRACTS) if (handScore(hand, c) >= needed(c)) max = Math.max(max, sureValue(hand, plain(c)))
  return max
}

/** The best two cards to put away for a contract, by score of the remaining ten. */
function discards(cards: readonly Card[], contract: Contract, keep: number): { away: Card[]; score: number }[] {
  const rules = skatRules(contract)
  const out: { away: Card[]; score: number }[] = []
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const away = [cards[i], cards[j]]
      const trumps = contract === 'null' ? 0 : away.filter(c => rules.group(c) === 'trump').length
      const rest = cards.filter(c => c !== away[0] && c !== away[1])
      const points = contract === 'null' ? 0 : sumPoints(away) * 0.045
      out.push({ away, score: handScore(rest, contract) + points - trumps * 2 })
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, keep)
}

interface Deal {
  hands: Card[][]
  skat: Card[]
}

/** One way the unseen cards could lie, in line with what the table has shown. */
function guess(view: SkatView, random: () => number): Deal | null {
  const contract = view.declaration?.contract ?? 'grand'
  const rules = skatRules(contract)
  const seen = new Set(view.hand.map(c => c.id))
  for (const plays of [...view.tricks.map(t => t.plays), view.trick]) for (const p of plays) seen.add(p.card.id)
  view.skat?.forEach(c => seen.add(c.id))
  const open = view.openHand && view.declarer !== view.seat ? view.openHand : null
  open?.forEach(c => seen.add(c.id))
  const voids = shownVoids(rules, view.handCounts.length, [...view.tricks.map(t => t.plays), view.trick])
  const others = view.active.filter(s => s !== view.seat && !(open && s === view.declarer))
  const slots = others.map(s => ({ count: view.handCounts[s], allowed: (c: Card) => !voids[s].has(rules.group(c)) }))
  const skatCount = view.skat || (view.phase === 'declare' && view.turn === view.seat) ? 0 : 2
  slots.push({
    count: skatCount,
    // A declarer who picked up the skat hardly put trumps away.
    allowed: c => !view.declaration || view.declaration.hand || contract === 'null' || rules.group(c) !== 'trump',
  })
  const dealt = dealUnseen(DECK.filter(c => !seen.has(c.id)), slots, random)
  if (!dealt) return null
  const hands: Card[][] = view.handCounts.map(() => [])
  hands[view.seat] = view.hand
  if (open) hands[view.declarer!] = open
  others.forEach((s, i) => (hands[s] = dealt[i]))
  return { hands, skat: view.skat ?? dealt[dealt.length - 1] }
}

interface Table {
  hands: Card[][]
  skatPoints: number
  active: readonly number[]
  declarer: number
  contract: Contract
  trick: { seat: number; card: Card }[]
  turn: number
  /** Points and tricks the declarer already has, and tricks the others have. */
  points: number
  mine: number
  theirs: number
  /** Value of the game when simply won. */
  value: number
  needs: number
}

/** Plays one deal out; the result is the declarer's score, with a little weight on points. */
function playOut(t: Table, first: SimCard | null, random: () => number): number {
  const sim = SIM[t.contract]
  const isNull = t.contract === 'null'
  let { points, mine, theirs } = t
  points += t.skatPoints
  simulate(
    {
      hands: t.hands.map(h => h.map(c => sim.get(c.id)!)),
      ring: t.active,
      trick: t.trick.map(p => ({ seat: p.seat, c: sim.get(p.card.id)! })),
      turn: t.turn,
      soloist: t.declarer,
      mate: (a, b) => (a === t.declarer) === (b === t.declarer),
      mode: isNull ? 'null' : 'points',
      secondInLast: false,
      onTrick: (_, winner, pts) => {
        if (winner === t.declarer) {
          points += pts
          mine++
        } else theirs++
      },
      stop: isNull ? () => mine > 0 : undefined,
      random,
    },
    first,
  )
  if (isNull) return mine === 0 ? t.value : -2 * t.value
  const won = points >= t.needs
  const base = BASE_VALUE[t.contract as Exclude<Contract, 'null'>]
  const extra = (points >= 90 || points <= 30 ? base : 0) + (mine === 0 || theirs === 0 ? base : 0)
  return (won ? t.value + extra : -2 * (t.value + extra)) + (points - 60) * 0.25
}

/** Average declarer result of playing `contract`, from before or after seeing the skat. */
function expectation(view: SkatView, cards: readonly Card[], contract: Contract, hand: boolean, samples: number, random: () => number, minValue: number): number {
  const known = cards.length === 12
  const fixedAway = known ? discards(cards, contract, 1)[0].away : null
  const { means } = bestOf([contract], samples, BUDGET_MS / 4, () => {
    const deal = guess({ ...view, hand: cards as Card[], phase: known ? 'declare' : 'skat', declaration: null }, random)
    if (!deal) return null
    const twelve = known ? [...cards] : [...cards, ...deal.skat]
    const away = hand ? deal.skat : (fixedAway ?? discards(twelve, contract, 1)[0].away)
    const ten = twelve.filter(c => !away.includes(c))
    const hands = [...deal.hands]
    hands[view.seat] = ten
    const value = contract === 'null' ? nullValue({ hand, ouvert: false }) : BASE_VALUE[contract] * (Math.abs(matadors(twelve, contract)) + (hand ? 2 : 1))
    return () => {
      if (value < minValue) return -2 * Math.max(value, minValue)
      return playOut(
        { hands, skatPoints: sumPoints(away), active: view.active, declarer: view.seat, contract, trick: [], turn: view.active[0], points: 0, mine: 0, theirs: 0, value, needs: 61 },
        null,
        random,
      )
    }
  })
  return means[0]
}

/** Whether the bot wants to play at `value`. */
function wants(view: SkatView, value: number, level: BotLevel, random: () => number): boolean {
  if (level === 'relaxed') return maxBid(view.hand) >= value
  // Only contracts that are at least close are worth simulating.
  return CONTRACTS.some(c => handScore(view.hand, c) >= needed(c) - 2 && expectation(view, view.hand, c, false, 40, random, value) > 0)
}

function chooseDeclaration(view: SkatView, level: BotLevel, random: () => number): SkatAction {
  const bid = view.auction.value
  const worth = (cards: readonly Card[], c: Contract) => (c === 'null' ? nullValue({ hand: false, ouvert: false }) : sureValue(cards, plain(c)))
  const ranked = CONTRACTS.map(contract => {
    const [best] = discards(view.hand, contract, 1)
    const value = worth(view.hand, contract)
    // With the skat in hand the same score means more: what counts is the margin over "enough".
    return { contract, away: best.away, score: best.score - needed(contract) - (value < bid ? 100 : 0) + value * 0.012 }
  }).sort((a, b) => b.score - a.score)
  let pick = ranked[0]
  if (level === 'sharp') {
    const open = ranked.filter(r => r.score > -50).slice(0, 3)
    const rated = open.map(r => ({ r, v: expectation(view, view.hand, r.contract, false, 40, random, bid) }))
    if (rated.length) pick = rated.reduce((a, b) => (b.v > a.v ? b : a)).r
  }
  // Nothing covers the bid: the cheapest way to lose. Null is not open then.
  if (pick.contract === 'null' && nullValue({ hand: false, ouvert: false }) < bid) pick = ranked.find(r => r.contract !== 'null')!
  return { type: 'declare', declaration: plain(pick.contract), discard: pick.away.map(c => c.id) }
}

/** Playing Hand: only with a hand that does not need the skat. */
function chooseHand(view: SkatView, level: BotLevel, random: () => number): SkatAction {
  const bid = view.auction.value
  for (const contract of ['grand', 'clubs', 'spades', 'hearts', 'diamonds'] as const) {
    if (handScore(view.hand, contract) < needed(contract) + 2.2) continue
    const d = plain(contract, true)
    if (sureValue(view.hand, d) < bid) continue
    if (level === 'relaxed' || expectation(view, view.hand, contract, true, 30, random, bid) > expectation(view, view.hand, contract, false, 30, random, bid))
      return { type: 'declare', declaration: d, discard: [] }
  }
  return { type: 'takeSkat' }
}

function choosePlay(view: SkatView, level: BotLevel, random: () => number): string {
  const contract = view.declaration?.contract ?? 'grand'
  const sim = SIM[contract]
  const hand = view.hand.map(c => sim.get(c.id)!)
  const trick: SimPlay[] = view.trick.map(p => ({ seat: p.seat, c: sim.get(p.card.id)! }))
  const legal = simLegal(hand, trick)
  const mode = view.ramsch ? 'ramsch' : contract === 'null' ? 'null' : 'points'
  const mate = (a: number, b: number) => !view.ramsch && (a === view.declarer) === (b === view.declarer)
  const options = distinct(legal)
  if (options.length === 1) return options[0].card.id
  const quick = quickPlay(hand, trick, {
    seat: view.seat,
    seats: 3,
    alone: view.seat === view.declarer,
    soloist: view.declarer,
    mate: o => mate(view.seat, o),
    mode,
    secondAllowed: false,
  })
  if (level === 'relaxed') return quick.card.id

  const taken = (seat: number) => view.tricks.filter(t => t.winner === seat).reduce((s, t) => s + t.points, 0)
  const { best } = bestOf(options, 60, BUDGET_MS, () => {
    const deal = guess(view, random)
    if (!deal) return null
    if (view.ramsch) return c => -ramschLoss(view, deal, c, random)
    const declarer = view.declarer!
    const mine = view.tricks.filter(t => t.winner === declarer).length
    const d = view.declaration!
    const full = [...deal.hands[declarer], ...deal.skat, ...view.tricks.flatMap(t => t.plays.filter(p => p.seat === declarer).map(p => p.card)), ...view.trick.filter(p => p.seat === declarer).map(p => p.card)]
    const table: Table = {
      hands: deal.hands,
      skatPoints: sumPoints(deal.skat),
      active: view.active,
      declarer,
      contract,
      trick: view.trick,
      turn: view.seat,
      points: taken(declarer),
      mine,
      theirs: view.tricks.length - mine,
      value: sureValue(full, d),
      needs: d.schneider ? 90 : 61,
    }
    const sign = view.seat === declarer ? 1 : -1
    return c => sign * playOut(table, c, random) + (c === quick ? 0.5 : 0)
  })
  return best.card.id
}

/** What a Ramsch costs the viewer if it goes on like this. */
function ramschLoss(view: SkatView, deal: Deal, first: SimCard, random: () => number): number {
  const points = view.handCounts.map((_, s) => view.tricks.filter(t => t.winner === s).reduce((a, t) => a + t.points, 0))
  const sim = SIM.grand
  simulate(
    {
      hands: deal.hands.map(h => h.map(c => sim.get(c.id)!)),
      ring: view.active,
      trick: view.trick.map(p => ({ seat: p.seat, c: sim.get(p.card.id)! })),
      turn: view.seat,
      soloist: null,
      mate: () => false,
      mode: 'ramsch',
      secondInLast: false,
      onTrick: (_, winner, pts, last) => (points[winner] += pts + (last ? sumPoints(deal.skat) : 0)),
      random,
    },
    first,
  )
  const mine = points[view.seat]
  if (view.active.every(s => s === view.seat || points[s] === 0)) return -120
  return (mine === Math.max(...points) ? mine : 0) + mine * 0.2
}

/** Ramsch: danger of a card when you would rather not take anything. */
function danger(card: Card, hand: readonly Card[]): number {
  const length = hand.filter(c => c.suit === card.suit && c.rank !== 'J').length
  return cardPoints(card) + (card.rank === 'A' ? 6 : card.rank === '10' || card.rank === 'K' ? 4 : 0) - length * 1.5
}

export function chooseBotAction(view: SkatView, level: BotLevel, random: () => number): SkatAction | null {
  if (view.phase === 'roundEnd') return view.ready[view.seat] ? null : { type: 'ready' }
  if (view.phase === 'gameOver' || view.turn !== view.seat) return null
  switch (view.phase) {
    case 'bidding': {
      if (view.auction.asked) return { type: wants(view, view.auction.value, level, random) ? 'hold' : 'pass' }
      const next = view.bids[0]
      return next !== undefined && wants(view, next, level, random) ? { type: 'bid', value: next } : { type: 'pass' }
    }
    case 'skat':
      return chooseHand(view, level, random)
    case 'declare':
      return chooseDeclaration(view, level, random)
    case 'ramschSkat': {
      const jacks = view.hand.filter(c => c.rank === 'J').length
      const high = view.hand.filter(c => c.rank === 'A' || c.rank === '10').length
      return jacks === 0 && high <= 2 ? { type: 'passSkat' } : { type: 'takeSkat' }
    }
    case 'ramschDiscard': {
      const away = view.hand.filter(c => c.rank !== 'J').sort((a, b) => danger(b, view.hand) - danger(a, view.hand))
      return { type: 'discard', discard: away.slice(0, 2).map(c => c.id) }
    }
    case 'playing': {
      if (view.canKontra && strongDefence(view)) return { type: 'kontra' }
      if (view.canRe && handScore(view.hand, view.declaration!.contract) >= needed(view.declaration!.contract) + 2.5) return { type: 're' }
      return { type: 'play', card: choosePlay(view, level, random) }
    }
  }
}

/** Kontra with several trumps and aces against the declarer. */
function strongDefence(view: SkatView): boolean {
  const { contract } = view.declaration!
  if (contract === 'null') return false
  const rules = skatRules(contract)
  const trumps = view.hand.filter(c => rules.group(c) === 'trump')
  const aces = view.hand.filter(c => c.rank === 'A' && rules.group(c) !== 'trump').length
  const jacks = view.hand.filter(c => c.rank === 'J').length
  return contract === 'grand' ? jacks >= 2 && aces >= 2 : trumps.length >= 5 && aces >= 1 && jacks >= 1
}
