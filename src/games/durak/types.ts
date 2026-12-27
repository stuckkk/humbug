import type { Card, Suit } from '../../core/cards'
import type { BaseRecord, BaseState, BaseView } from '../../core/game'

export interface DurakOptions {
  passing: boolean
  neighbours: boolean
  deck: 24 | 36 | 52
  firstFive: boolean
  bluffing: boolean
  durakDefends: boolean
  rounds: number
}

/** One attack card and what beat it. */
export interface Pair {
  attack: Card
  by: number
  defense: Card | null
}

export interface Bout {
  pairs: Pair[]
  defender: number
  taken: boolean
}

/** A bout together with what everyone held when it began. */
export interface LoggedBout extends Bout {
  hands: Card[][]
}

/** Someone called "Humbug!" on a card. */
export interface HumbugCall {
  caller: number
  /** Who had played the card. */
  by: number
  card: Card
  /** It was a bluff. */
  right: boolean
  /** A bluff only because the cards of its rank on the table were bluffs themselves. */
  resting: boolean
}

export type DurakPhase = 'playing' | 'roundEnd' | 'gameOver'

export interface DurakRecord extends BaseRecord {
  /** null: the last cards went at the same time. */
  durak: number | null
  /** Seats in the order they got rid of their cards. */
  order: number[]
}

export interface DurakState extends BaseState {
  options: DurakOptions
  phase: DurakPhase
  dealer: number
  /** Next card last; the trump card is at index 0. */
  stock: Card[]
  trumpCard: Card
  trump: Suit
  hands: Card[][]
  scores: number[]
  attacker: number
  defender: number
  table: Pair[]
  taking: boolean
  /** Seats that do not want to add more to what lies on the table now. */
  passed: boolean[]
  /** Attack cards allowed in this bout. */
  limit: number
  /** Nothing has been beaten yet in this round (first attack rule). */
  untouched: boolean
  /** Seats out of cards, in order. */
  out: number[]
  discard: Card[]
  /** Cards each seat is publicly known to hold (picked up from the table). */
  known: Card[][]
  lastBout: Bout | null
  bouts: number
  /** The bouts of this round, for looking at them afterwards. Secret until then; null in games bots imagine. */
  log: LoggedBout[] | null
  notice: BaseView['notice']
  /** Calls since the deal, in order. */
  calls: HumbugCall[]
  /** Added cards on the table that were not allowed. Secret: never part of a view. */
  bluffs: string[]
  /** Those among them whose rank lay there, but only through other bluffs. Secret as well. */
  resting: string[]
  /** Cards that went back to a hand in this attack. */
  returned: string[]
  /** Attacks passed on since the deal, by seat. */
  passedOn?: number[]
  /** Bluffs nobody called in the whole session, by seat. Secret until it is over. */
  unnoticed?: number[]
  /** Seats caught bluffing since the deal; they cannot bluff again. */
  caught: boolean[]
  /** Seats that called a proper card in this attack; they cannot call again. */
  wrongCall: boolean[]
  history: DurakRecord[]
  rng: number
}

export type DurakAction =
  | { type: 'attack'; card: string }
  | { type: 'defend'; card: string; target: string }
  | { type: 'passOn'; card: string }
  | { type: 'call'; card: string }
  | { type: 'take' }
  | { type: 'done' }
  | { type: 'ready' }

export interface DurakView extends BaseView {
  game: 'durak'
  options: DurakOptions
  phase: DurakPhase
  hand: Card[]
  trumpCard: Card
  trump: Suit
  stockCount: number
  attacker: number
  defender: number
  table: Pair[]
  taking: boolean
  limit: number
  out: number[]
  discard: Card[]
  known: Card[][]
  lastBout: Bout | null
  bouts: number
  /** Every bout with all hands, once the round is over. */
  log: LoggedBout[] | null
  /** Cards the viewer may attack with or add now. */
  canAttack: string[]
  /** Cards the viewer could only add as a bluff. */
  canBluff: string[]
  /** Cards on the table the viewer may call, whether they are bluffs or not. */
  canCall: string[]
  caught: boolean[]
  calls: HumbugCall[]
  /** By seat, once the session is over: bluffs nobody called. */
  unnoticed: number[] | null
  /** For each of the viewer's cards: the attack cards it can beat now. */
  canDefend: Record<string, string[]>
  canPassOn: string[]
  canTake: boolean
  /** The game waits for the viewer to add a card (or, picking up, to call one) or decline. */
  canDone: boolean
  history: DurakRecord[]
}
