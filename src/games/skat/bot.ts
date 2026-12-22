import { cardPoints, sumPoints, SUITS, type Card, type Suit } from '../../core/cards'
import { dealUnseen } from '../../core/determinize'
import type { BotLevel } from '../../core/game'
import { randomFrom } from '../../core/rng'
import { shownVoids } from '../../core/trick'
import { bestOf, distinct, quickPlay, simDeck, simLegal, simulate, type SimCard, type SimPlay } from '../../core/trickSim'
import { BASE_VALUE, skatDeck, skatRules, sureValue } from './rules'
import { Solver } from './solver'
import { CONTRACTS, type Contract, type Declaration, type SkatAction, type SkatView } from './types'

/** How Sharp thinks: time per decision, imagined deals, and the hand size from which it calculates exactly. Tests set fixed numbers. */
export const THINKING = { ms: 40, samples: 60, exact: 6, picks: 12 }
/**
 * Imagined result from which Sharp bids. Far below zero because imagined opponents see all cards, so real
 * games go better, and because passing lets somebody else play. Found by letting bots play each other.
 */
export const PASSING = { alone: -15, bidding: -25 }
const DECK = skatDeck()
const SIM = Object.fromEntries(CONTRACTS.map(c => [c, simDeck(DECK, skatRules(c))])) as Record<Contract, Map<string, SimCard>>
const solvers: Partial<Record<Contract, Solver>> = {}
const solverFor = (c: Contract) => (solvers[c] ??= new Solver(c))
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
function anyDeal(view: SkatView, random: () => number): Deal | null {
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

/** How well an imagined hand fits what its player bid, passed and declared; 1 is nothing unusual. */
function plausible(view: SkatView, deal: Deal): number {
  let w = 1
  for (const seat of view.active) {
    if (seat === view.seat) continue
    const mine = (p: { seat: number }) => p.seat === seat
    const ten = [...deal.hands[seat], ...[...view.tricks.flatMap(t => t.plays), ...view.trick].filter(mine).map(p => p.card)]
    if (seat === view.declarer) {
      const contract = view.declaration!.contract
      w *= Math.exp(0.7 * Math.min(1.5, handScore(ten, contract) - needed(contract)))
      continue
    }
    const said = view.auction.said?.[seat] ?? 0
    const refused = view.auction.refused?.[seat] ?? 0
    if (!said && !refused) continue
    const max = maxBid(ten)
    if (max < said) w *= 0.25
    if (refused && max >= refused) w *= 0.25
  }
  return w
}

/** An imagined deal, drawn so that likely ones come up more often. */
function guess(view: SkatView, random: () => number): Deal | null {
  let pick: Deal | null = null
  let total = 0
  for (let i = 0; i < THINKING.picks; i++) {
    const deal = anyDeal(view, random)
    if (!deal) continue
    const w = plausible(view, deal)
    total += w
    if (random() * total < w) pick = deal
  }
  return pick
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
  declaration: Declaration
  /** Seeger-Fabian: what the declarer wins or loses on top. */
  bonus: number
}

/** Card points an announcement asks for. */
const pointsNeeded = (d: Declaration): number => (d.schwarz ? 120 : d.schneider ? 90 : 61)

/** Plays one deal out, exactly once few enough cards are left; the result is the declarer's score, with a little weight on points. */
function playOut(t: Table, first: SimCard | null, random: () => number): number {
  const isNull = t.contract === 'null'
  const needs = isNull ? 1 : pointsNeeded(t.declaration)
  let { points, mine, theirs } = t
  points += t.skatPoints
  let hands: Card[][] = t.hands
  let { turn } = t
  let start = first
  let trick = t.trick.map(p => p.card)
  if (!isNull && t.hands[t.turn].length > THINKING.exact) {
    const sim = SIM[t.contract]
    const left = t.hands.map(h => h.map(c => sim.get(c.id)!))
    simulate(
      {
        hands: left,
        ring: t.active,
        trick: t.trick.map(p => ({ seat: p.seat, c: sim.get(p.card.id)! })),
        turn: t.turn,
        soloist: t.declarer,
        mate: (a, b) => (a === t.declarer) === (b === t.declarer),
        mode: 'points',
        secondInLast: false,
        onTrick: (_, winner, pts) => {
          turn = winner
          if (winner === t.declarer) {
            points += pts
            mine++
          } else theirs++
        },
        stop: () => left[t.active[0]].length <= THINKING.exact,
        random,
      },
      first,
    )
    hands = left.map(h => h.map(c => c.card))
    start = null
    trick = []
  }
  const seat = (s: number) => t.active.indexOf(s)
  const rest = solverFor(t.contract).solve(t.active.map(s => hands[s]), trick, seat(turn), seat(t.declarer), start?.card ?? null, needs - points)
  if (isNull) return rest && mine === 0 ? t.value + t.bonus : -2 * t.value - t.bonus
  points += rest
  const won = points >= needs
  const base = BASE_VALUE[t.contract as Exclude<Contract, 'null'>]
  const schwarz = (theirs === 0 && points === 120) || (mine === 0 && rest === 0)
  const { schneider, schwarz: allTricks } = t.declaration
  const value = t.value + (!schneider && (points >= 90 || points <= 30) ? base : 0) + (!allTricks && schwarz ? base : 0)
  return (won ? value + t.bonus : -2 * value - t.bonus) + (points - 60) * 0.25
}

const bonusOf = (view: SkatView) => (view.options.seegerFabian ? 50 : 0)

/** A game the bot could declare, and what it would put away for it. */
interface Plan {
  declaration: Declaration
  away: Card[]
  /** By rule of thumb: how far the hand is above what the game needs. */
  margin: number
}

const NULL_OUVERT: Declaration = { ...plain('null'), ouvert: true }
/** Null players hide a weak suit now and then; imagined opponents see all cards and never miss it. */
const NULL_LUCK = 0.3

/** Sensible games for twelve cards that are worth the bid, best first. */
function plans(cards: readonly Card[], bid: number, contracts: readonly Contract[], keep: number): Plan[] {
  return contracts
    .flatMap(contract => {
      const found = discards(cards, contract, keep).map(({ away, score }) => ({ away, margin: score - needed(contract) }))
      const kinds = contract === 'null' ? [plain('null'), NULL_OUVERT] : [plain(contract)]
      return kinds
        .filter(d => sureValue(cards, d) >= bid)
        .flatMap(declaration => found.map(f => ({ ...f, declaration, margin: f.margin - (declaration.ouvert ? 1 : 0) })))
    })
    .sort((a, b) => b.margin + sureValue(cards, b.declaration) * 0.012 - (a.margin + sureValue(cards, a.declaration) * 0.012))
}

/** Result for the viewer of playing `d` with these ten cards against the hands of an imagined deal. */
function tryGame(view: SkatView, deal: Deal, ten: Card[], skat: readonly Card[], d: Declaration, bid: number, random: () => number): number {
  const value = sureValue([...ten, ...skat], d)
  if (value < bid) return -2 * bid - bonusOf(view)
  const hands = [...deal.hands]
  hands[view.seat] = ten
  const result = playOut(
    { hands, skatPoints: sumPoints(skat), active: view.active, declarer: view.seat, contract: d.contract, trick: [], turn: view.active[0], points: 0, mine: 0, theirs: 0, value, declaration: d, bonus: bonusOf(view) },
    null,
    random,
  )
  return d.contract === 'null' && !d.ouvert && result < 0 ? result + NULL_LUCK * (value - result) : result
}

/** The contracts a hand of ten comes closest to. */
const closest = (hand: readonly Card[], keep: number): Contract[] =>
  CONTRACTS.map(c => ({ c, v: handScore(hand, c) - needed(c) }))
    .filter(x => x.v > -2.5)
    .sort((a, b) => b.v - a.v)
    .slice(0, keep)
    .map(x => x.c)

/** Picks up an imagined skat and plays the game that suits the cards best. */
function trySkat(view: SkatView, deal: Deal, contracts: readonly Contract[], bid: number, random: () => number): number {
  const twelve = [...view.hand, ...deal.skat]
  const plan = plans(twelve, bid, contracts, 1)[0]
  if (!plan) return -2 * bid - bonusOf(view)
  return tryGame(view, deal, twelve.filter(c => !plan.away.includes(c)), plan.away, plan.declaration, bid, random)
}

/** The same hand imagines the same deals at every step of the bidding, so a bot does not change its mind by chance. */
function randomOf(hand: readonly Card[]): () => number {
  let seed = 7
  for (const id of hand.map(c => c.id).sort()) for (let i = 0; i < id.length; i++) seed = (Math.imul(seed, 31) + id.charCodeAt(i)) | 0
  return randomFrom(seed)
}

/** Whether the bot wants to play at `value`. */
function wants(view: SkatView, value: number, level: BotLevel): boolean {
  if (level === 'relaxed') return maxBid(view.hand) >= value
  const contracts = closest(view.hand, 3)
  if (!contracts.length) return false
  const random = randomOf(view.hand)
  const { means } = bestOf([0], THINKING.samples, THINKING.ms, () => {
    const deal = guess(view, random)
    return deal && (() => trySkat(view, deal, contracts, value, random))
  })
  // Once everybody else has passed there is nobody left to win something instead.
  const others = view.auction.passed.length === 2
  return means[0] > (others && !view.options.ramsch ? PASSING.alone : PASSING.bidding)
}

function chooseDeclaration(view: SkatView, level: BotLevel, random: () => number): SkatAction {
  const bid = view.auction.value
  const declare = (p: Plan): SkatAction => ({ type: 'declare', declaration: p.declaration, discard: p.away.map(c => c.id) })
  // Nothing covers the bid: the cheapest way to lose. Null is not open then.
  const open = plans(view.hand, bid, CONTRACTS, level === 'sharp' ? 3 : 1)
  if (!open.length) return declare(plans(view.hand, 0, CONTRACTS.filter(c => c !== 'null'), 1)[0])
  if (level === 'relaxed') return declare(open.find(p => !p.declaration.ouvert) ?? open[0])
  const { best } = bestOf(open.slice(0, 10), THINKING.samples, THINKING.ms * 2, () => {
    const deal = guess(view, random)
    return deal && (p => tryGame(view, deal, view.hand.filter(c => !p.away.includes(c)), p.away, p.declaration, bid, random) + p.margin)
  })
  return declare(best)
}

/** Playing Hand: only with a hand that does not need the skat. */
function chooseHand(view: SkatView, level: BotLevel, random: () => number): SkatAction {
  const bid = view.auction.value
  const good = CONTRACTS.map(contract => ({ contract, margin: handScore(view.hand, contract) - needed(contract) })).sort((a, b) => b.margin - a.margin)
  if (level === 'relaxed') {
    const pick = good.find(g => g.contract !== 'null' && g.margin >= 2.2 && sureValue(view.hand, plain(g.contract, true)) >= bid)
    return pick ? { type: 'declare', declaration: plain(pick.contract, true), discard: [] } : { type: 'takeSkat' }
  }
  const options: (Declaration | null)[] = [null]
  for (const { contract, margin } of good) {
    if (margin < 0.6) continue
    const d = plain(contract, true)
    options.push(d)
    if (contract === 'null') options.push({ ...d, ouvert: true })
    else if (margin >= 2) options.push({ ...d, schneider: true }, { ...d, schneider: true, schwarz: true })
  }
  if (options.length === 1) return { type: 'takeSkat' }
  const contracts = closest(view.hand, 3)
  const { best } = bestOf(options, THINKING.samples, THINKING.ms * 2, () => {
    const deal = guess(view, random)
    // The skat is safe and shows more; Hand has to be clearly better.
    return deal && (d => (d ? tryGame(view, deal, view.hand, deal.skat, d, bid, random) - 2 : trySkat(view, deal, contracts, bid, random)))
  })
  return best ? { type: 'declare', declaration: best, discard: [] } : { type: 'takeSkat' }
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
  const { best } = bestOf(options, THINKING.samples, THINKING.ms, () => {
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
      declaration: d,
      bonus: bonusOf(view),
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
      if (view.auction.asked) return { type: wants(view, view.auction.value, level) ? 'hold' : 'pass' }
      const next = view.bids[0]
      return next !== undefined && wants(view, next, level) ? { type: 'bid', value: next } : { type: 'pass' }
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
