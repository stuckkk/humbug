import type { BaseState, BaseView, GameModule } from '../core/game'
import type { GameId } from '../core/ids'
import { doppelkopf } from './doppelkopf'
import type { DokoAction, DokoView } from './doppelkopf/types'
import { durak } from './durak'
import type { DurakAction, DurakView } from './durak/types'
import { skat } from './skat'
import type { SkatAction, SkatView } from './skat/types'

export type AnyView = DokoView | SkatView | DurakView
export type AnyAction = DokoAction | SkatAction | DurakAction

/** A game as the server handles it: state, view and options are passed through, never looked into. */
export type AnyGame = GameModule<BaseState, BaseView, { type: string }, unknown>

const games = { doppelkopf, skat, durak }

/** Each game only ever receives states and views it made itself, so the cast is safe. */
export function gameOf(id: GameId): AnyGame {
  return games[id] as unknown as AnyGame
}
