import type { Card, Suit } from '../../core/cards'
import type { BaseRecord, BaseState, BaseView } from '../../core/game'

export interface DurakOptions {
  passing: boolean
  neighbours: boolean
  deck: 24 | 36 | 52
  firstFive: boolean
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
  notice: BaseView['notice']
  history: DurakRecord[]
  rng: number
}

export type DurakAction =
  | { type: 'attack'; card: string }
  | { type: 'defend'; card: string; target: string }
  | { type: 'passOn'; card: string }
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
  /** Cards the viewer may attack with or add now. */
  canAttack: string[]
  /** For each of the viewer's cards: the attack cards it can beat now. */
  canDefend: Record<string, string[]>
  canPassOn: string[]
  canTake: boolean
  /** The game waits for the viewer to add a card or decline. */
  canDone: boolean
  history: DurakRecord[]
}
