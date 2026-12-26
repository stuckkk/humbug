import type { Card } from '../../core/cards'
import type { BaseRecord, BaseState, BaseView } from '../../core/game'
import type { CompletedTrick, Play } from '../../core/trick'

export interface DokoOptions {
  nines: boolean
  secondTenWins: boolean
  lastTrickFirstTen: boolean
  pigs: boolean
  /** Taking an opponent's ♣J in the last trick is a special point. */
  charlieCaught: boolean
  superPigs: boolean
  poverty: boolean
  throwNines: boolean
  bock: boolean
  mandatorySolo: boolean
  rounds: number
}

export const SOLOS = ['soloQueens', 'soloJacks', 'soloNone', 'soloClubs', 'soloSpades', 'soloHearts', 'soloDiamonds'] as const
export type Solo = (typeof SOLOS)[number]
export type Reservation = 'healthy' | 'wedding' | 'poverty' | 'nines' | Solo
export type DokoGame = 'normal' | 'wedding' | 'poverty' | Solo

export type Party = 're' | 'kontra'
/** 0 nothing, 1 Re/Kontra, 2 no 90, 3 no 60, 4 no 30, 5 schwarz. */
export type Level = 0 | 1 | 2 | 3 | 4 | 5

export interface Announcement {
  seat: number
  party: Party
  level: Level
  /** Re or Kontra only allowed as a reply, after its own deadline. */
  late: boolean
  /** The trick it was made in, from 1. */
  trick: number
}

export type DokoPhase = 'reservations' | 'povertyGive' | 'povertyOffer' | 'povertyReturn' | 'playing' | 'roundEnd' | 'gameOver'

/** One line of the round's result; positive counts for Re. */
export interface ScoreItem {
  code: string
  points: number
  side: Party
}

export interface DokoRecord extends BaseRecord {
  game: DokoGame
  solo: boolean
  soloist: number | null
  parties: Party[]
  points: { re: number; kontra: number }
  winner: Party | null
  items: ScoreItem[]
  /** Result per player of the better side, before the solo factor. */
  value: number
  factor: number
}

export interface Poverty {
  poor: number
  rich: number | null
  /** Who is being asked. */
  asked: number
  /** Trumps among the three cards given back (known once they are). */
  returnedTrumps: number | null
}

export interface DokoState extends BaseState {
  options: DokoOptions
  phase: DokoPhase
  dealer: number
  turn: number
  hands: Card[][]
  scores: number[]
  reservations: (Reservation | null)[]
  /** This seat must play its compulsory solo now. */
  forcedSolo: number | null
  soloDone: boolean[]
  game: DokoGame
  soloist: number | null
  /** The soloist plays their compulsory solo. */
  mandatory: boolean
  parties: Party[]
  wedding: { seat: number; partner: number | null; clarifiedIn: number | null } | null
  poverty: Poverty | null
  /** The three cards on offer (secret). */
  povertyCards: Card[]
  pigs: number | null
  pigsShown: boolean
  superPigs: number | null
  superPigsShown: boolean
  announced: Record<Party, Level>
  announcements: Announcement[]
  trick: Play[]
  tricks: CompletedTrick[]
  bockLeft: number
  notice: BaseView['notice']
  history: DokoRecord[]
  rng: number
}

export type DokoAction =
  | { type: 'declare'; reservation: Reservation }
  | { type: 'give'; cards: string[] }
  | { type: 'takePoverty'; accept: boolean }
  | { type: 'announce'; level: Level }
  | { type: 'play'; card: string }
  | { type: 'ready' }

export interface AnnounceRange {
  min: Level
  max: Level
  /** How many more own cards may be played before `min` is too late; 0: only before the next one. */
  left: number
}

export interface DokoView extends BaseView {
  game: 'doppelkopf'
  options: DokoOptions
  phase: DokoPhase
  turn: number
  kind: DokoGame
  hand: Card[]
  /** Who has declared; what the winning reservation was shows in `kind`. */
  declared: boolean[]
  hadReservation: boolean[] | null
  myReservation: Reservation | null
  /** Reservations open to the viewer now. */
  choices: Reservation[]
  forcedSolo: number | null
  soloDone: boolean[]
  soloist: number | null
  /** The viewer's own side; null while a wedding is open. */
  myParty: Party | null
  /** Sides that are public knowledge. */
  parties: (Party | null)[]
  wedding: DokoState['wedding']
  poverty: Poverty | null
  pigs: number | null
  superPigs: number | null
  announced: Record<Party, Level>
  announcements: Announcement[]
  /** Highest and lowest level the viewer may announce now; null if none. */
  canAnnounce: AnnounceRange | null
  trick: Play[]
  tricks: CompletedTrick[]
  legal: string[]
  bockLeft: number
  history: DokoRecord[]
}
