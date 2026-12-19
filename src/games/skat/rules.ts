import { buildDeck, type Card, type Rank, type Suit } from '../../core/cards'
import { asObject, boolOr, intOr } from '../../core/game'
import type { TrickRules } from '../../core/trick'
import type { Contract, Declaration, SkatOptions } from './types'

export const DEFAULT_OPTIONS: SkatOptions = { kontra: false, ramsch: false, passSkat: false, bock: false, seegerFabian: false, rounds: 9 }
export const PUB_OPTIONS: SkatOptions = { kontra: true, ramsch: true, passSkat: true, bock: true, seegerFabian: false, rounds: 9 }

export function normalizeOptions(raw: unknown): SkatOptions {
  const o = asObject(raw)
  const d = DEFAULT_OPTIONS
  const ramsch = boolOr(o.ramsch, d.ramsch)
  return {
    kontra: boolOr(o.kontra, d.kontra),
    ramsch,
    passSkat: ramsch && boolOr(o.passSkat, d.passSkat),
    bock: boolOr(o.bock, d.bock),
    seegerFabian: boolOr(o.seegerFabian, d.seegerFabian),
    rounds: intOr(o.rounds, 1, 48, d.rounds),
  }
}

export const skatDeck = (): Card[] => buildDeck(['7', '8', '9', '10', 'J', 'Q', 'K', 'A'])

const JACK_POWER: Record<Suit, number> = { diamonds: 20, hearts: 21, spades: 22, clubs: 23 }
const PLAIN: Partial<Record<Rank, number>> = { '7': 0, '8': 1, '9': 2, Q: 3, K: 4, '10': 5, A: 6 }
const NULL_ORDER: Partial<Record<Rank, number>> = { '7': 0, '8': 1, '9': 2, '10': 3, J: 4, Q: 5, K: 6, A: 7 }

/** Ramsch uses the rules of Grand. */
export function skatRules(contract: Contract): TrickRules {
  if (contract === 'null') return { group: c => c.suit, power: c => NULL_ORDER[c.rank]! }
  return {
    group: c => (c.rank === 'J' || c.suit === contract ? 'trump' : c.suit),
    power: c => (c.rank === 'J' ? JACK_POWER[c.suit] : PLAIN[c.rank]!),
  }
}

export const BASE_VALUE: Record<Exclude<Contract, 'null'>, number> = { diamonds: 9, hearts: 10, spades: 11, clubs: 12, grand: 24 }

/** Every value a game can have, ascending: the bidding ladder 18, 20, 22, … 264. */
export const BIDS: readonly number[] = (() => {
  const values = new Set([23, 35, 46, 59])
  // Suit games: with or without 1 to 11, plus game and up to 6 steps. Grand: 1 to 4.
  for (const base of [9, 10, 11, 12]) for (let m = 2; m <= 18; m++) values.add(base * m)
  for (let m = 2; m <= 11; m++) values.add(24 * m)
  return [...values].sort((a, b) => a - b)
})()

/** Positive for "with n", negative for "without n". */
export function matadors(cards: readonly Card[], contract: Exclude<Contract, 'null'>): number {
  const rules = skatRules(contract)
  const trumps = skatDeck()
    .filter(c => rules.group(c) === 'trump')
    .sort((a, b) => rules.power(b) - rules.power(a))
  const has = (c: Card) => cards.some(x => x.id === c.id)
  const first = has(trumps[0])
  let n = 0
  while (n < trumps.length && has(trumps[n]) === first) n++
  return first ? n : -n
}

export const nullValue = (d: Pick<Declaration, 'hand' | 'ouvert'>): number => (d.hand ? (d.ouvert ? 59 : 35) : d.ouvert ? 46 : 23)

export interface GameResult {
  declaration: Declaration
  /** Declarer's hand and skat, before anything was played. */
  fullHand: readonly Card[]
  bid: number
  /** Declarer's card points including the skat. */
  points: number
  declarerTricks: number
  opponentTricks: number
}

export interface Valuation {
  won: boolean
  overbid: boolean
  matadors: number
  steps: string[]
  base: number
  value: number
}

/** The value of a finished game, before Kontra and Bock. */
export function evaluate(r: GameResult): Valuation {
  const d = r.declaration
  if (d.contract === 'null') {
    const value = nullValue(d)
    const steps = ['null', ...(d.hand ? ['hand'] : []), ...(d.ouvert ? ['ouvert'] : [])]
    const overbid = value < r.bid
    return { won: r.declarerTricks === 0 && !overbid, overbid, matadors: 0, steps, base: value, value }
  }
  const base = BASE_VALUE[d.contract]
  const m = matadors(r.fullHand, d.contract)
  const schwarz = r.opponentTricks === 0 || r.declarerTricks === 0
  const schneider = schwarz || r.points >= 90 || r.points <= 30
  const steps = ['game']
  if (d.hand) steps.push('hand')
  // An announced level counts even when missed (then the game is lost at that level).
  if (schneider || d.schneider) steps.push('schneider')
  if (d.schneider) steps.push('schneiderSaid')
  if (schwarz || d.schwarz) steps.push('schwarz')
  if (d.schwarz) steps.push('schwarzSaid')
  if (d.ouvert) steps.push('ouvert')
  let value = base * (Math.abs(m) + steps.length)
  const overbid = value < r.bid
  if (overbid) value = base * Math.ceil(r.bid / base)
  const reached = r.points >= 61 && (!d.schneider || r.points >= 90) && (!d.schwarz || r.opponentTricks === 0)
  return { won: reached && !overbid, overbid, matadors: m, steps, base, value }
}

/** Lowest value a declaration is sure to have with these cards (skat included where known). */
export function sureValue(cards: readonly Card[], d: Declaration): number {
  if (d.contract === 'null') return nullValue(d)
  const steps = 1 + Number(d.hand) + 2 * Number(d.schneider) + 2 * Number(d.schwarz) + Number(d.ouvert)
  return BASE_VALUE[d.contract] * (Math.abs(matadors(cards, d.contract)) + steps)
}

/** Fills in what a declaration implies and rejects what cannot be declared. */
export function cleanDeclaration(raw: unknown, hand: boolean, bid: number): Declaration | null {
  const o = asObject(raw)
  const contract = o.contract as Contract
  if (contract !== 'null' && !Object.hasOwn(BASE_VALUE, String(contract))) return null
  const ouvert = o.ouvert === true
  if (contract === 'null') {
    const d = { contract, hand, schneider: false, schwarz: false, ouvert }
    return nullValue(d) < bid ? null : d
  }
  const schwarz = ouvert || o.schwarz === true
  const schneider = schwarz || o.schneider === true
  if (!hand && schneider) return null
  return { contract, hand, schneider, schwarz, ouvert }
}
