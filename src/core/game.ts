import type { GameId } from './ids'

export type BotLevel = 'relaxed' | 'sharp'
export type Result<S> = { ok: true; state: S } | { ok: false; error: string }

/** What every game's state shares, so the server can run any of them. */
export interface BaseState {
  round: number
  totalRounds: number
  phase: string
  /** Round end: who has seen the scores and wants to go on. */
  ready: boolean[]
}

export interface BaseRecord {
  round: number
  deltas: number[]
  totals: number[]
  /** Counts by seat for the final sheet, only of what is open after the round. Missing in games saved before there were any. */
  tally?: Record<string, number[]>
}

/** What every game's view shares, so the common screens can show any of them. */
export interface BaseView {
  game: GameId
  seat: number
  round: number
  totalRounds: number
  phase: string
  dealer: number
  ready: boolean[]
  scores: number[]
  handCounts: number[]
  /** Something happened that the cards alone do not show (e.g. a redeal); `n` counts them. */
  notice: { n: number; code: string; seat: number | null } | null
  history: BaseRecord[]
}

export interface GameModule<S extends BaseState, V extends BaseView, A extends { type: string }, O> {
  id: GameId
  minSeats: number
  maxSeats: number
  /** Seats taken when playing alone against bots. */
  defaultSeats: number
  defaultOptions: O
  /** Turns anything into valid options (they arrive from the network). */
  normalizeOptions(raw: unknown, seats?: number): O
  create(seats: number, options: O, seed: number): S
  /** Never changes `state`; returns the new one or why the action is not allowed. */
  apply(state: S, seat: number, action: A): Result<S>
  /** Seats the game is waiting for. */
  seatsToAct(state: S): number[]
  /** Everything `seat` may know. Clients and bots get nothing else. */
  viewFor(state: S, seat: number): V
  chooseBotAction(view: V, level: BotLevel, random: () => number): A | null
  /** True right after cards were cleared from the table, when people need a moment to look. */
  justCleared(state: S): boolean
  /**
   * How long a bot waits now, compared with an ordinary card (1). Only from what everyone can see:
   * a quick answer must not tell that a bot had no choice.
   */
  pace(state: S): number
}

/** Seats still to confirm at the end of a round. */
export function notReady(ready: readonly boolean[]): number[] {
  return ready.flatMap((r, i) => (r ? [] : [i]))
}

export const asObject = (raw: unknown): Record<string, unknown> =>
  raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}

export function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

export function intOr(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) ? Math.min(max, Math.max(min, value)) : fallback
}
