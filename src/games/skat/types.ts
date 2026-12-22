import type { Card, Suit } from '../../core/cards'
import type { BaseRecord, BaseState, BaseView } from '../../core/game'
import type { CompletedTrick, Play } from '../../core/trick'

export interface SkatOptions {
  kontra: boolean
  ramsch: boolean
  passSkat: boolean
  bock: boolean
  seegerFabian: boolean
  rounds: number
}

export type Contract = Suit | 'grand' | 'null'
export const CONTRACTS: readonly Contract[] = ['diamonds', 'hearts', 'spades', 'clubs', 'grand', 'null']

export interface Declaration {
  contract: Contract
  hand: boolean
  schneider: boolean
  schwarz: boolean
  ouvert: boolean
}

export type SkatPhase = 'bidding' | 'skat' | 'declare' | 'ramschSkat' | 'ramschDiscard' | 'playing' | 'roundEnd' | 'gameOver'

export interface Auction {
  /** Names bids; null once only forehand is left to decide on 18. */
  bidder: number | null
  /** Holds or passes. */
  holder: number
  /** Highest bid made, 0 if none. */
  value: number
  /** The bid waits for the holder's answer. */
  asked: boolean
  /** Seats that have passed. */
  passed: number[]
  /** By seat: the highest bid named or held, and the one refused by passing; 0 if none. */
  said: number[]
  refused: number[]
}

export interface SkatRecord extends BaseRecord {
  kind: 'game' | 'ramsch'
  declarer: number | null
  declaration: Declaration | null
  bid: number
  won: boolean
  overbid: boolean
  /** Matadors: positive "with", negative "without"; 0 for Null and Ramsch. */
  matadors: number
  /** What makes up the multiplier, e.g. ['game', 'hand', 'schneider']. */
  steps: string[]
  base: number
  /** Value before Kontra and Bock. */
  value: number
  factor: number
  points: number[]
  skat: Card[]
}

export interface SkatState extends BaseState {
  options: SkatOptions
  phase: SkatPhase
  dealer: number
  turn: number
  /** Playing seats in order: forehand, middlehand, rearhand. */
  active: number[]
  hands: Card[][]
  /** The two face-down cards: as dealt, then as put away. */
  skat: Card[]
  scores: number[]
  auction: Auction
  declarer: number | null
  declaration: Declaration | null
  /** Declarer's twelve cards (hand and skat), for the matadors. */
  fullHand: Card[]
  ramsch: { passes: number } | null
  kontra: { by: number; re: boolean; open: boolean } | null
  trick: Play[]
  tricks: CompletedTrick[]
  bockLeft: number
  notice: BaseView['notice']
  history: SkatRecord[]
  rng: number
}

export type SkatAction =
  | { type: 'bid'; value: number }
  | { type: 'hold' }
  | { type: 'pass' }
  | { type: 'takeSkat' }
  | { type: 'declare'; declaration: Declaration; discard: string[] }
  | { type: 'passSkat' }
  | { type: 'discard'; discard: string[] }
  | { type: 'kontra' }
  | { type: 're' }
  | { type: 'play'; card: string }
  | { type: 'ready' }

export interface SkatView extends BaseView {
  game: 'skat'
  options: SkatOptions
  phase: SkatPhase
  turn: number
  active: number[]
  /** Sitting out this round (four seats). */
  idle: boolean
  hand: Card[]
  auction: Auction
  /** Bids the viewer may name now. */
  bids: number[]
  declarer: number | null
  declaration: Declaration | null
  /** The declarer's open hand in an Ouvert game. */
  openHand: Card[] | null
  ramsch: { passes: number } | null
  kontra: { by: number; re: boolean } | null
  canKontra: boolean
  canRe: boolean
  /** The viewer's own put-away cards; everyone's after the round. */
  skat: Card[] | null
  /** By seat, once the round is over: cards that were not played because a lost Null ends early. */
  leftover: Card[][] | null
  trick: Play[]
  tricks: CompletedTrick[]
  legal: string[]
  bockLeft: number
  history: SkatRecord[]
}
