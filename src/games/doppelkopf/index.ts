import type { GameModule } from '../../core/game'
import { chooseBotAction } from './bot'
import { apply, createGame, seatsToAct } from './engine'
import { DEFAULT_OPTIONS, normalizeOptions, SEATS } from './rules'
import type { DokoAction, DokoOptions, DokoState, DokoView } from './types'
import { viewFor } from './view'

export const doppelkopf: GameModule<DokoState, DokoView, DokoAction, DokoOptions> = {
  id: 'doppelkopf',
  minSeats: SEATS,
  maxSeats: SEATS,
  defaultSeats: SEATS,
  defaultOptions: DEFAULT_OPTIONS,
  normalizeOptions,
  create: (_, options, seed) => createGame(options, seed),
  apply,
  seatsToAct,
  viewFor,
  chooseBotAction,
  justCleared: s => s.phase === 'playing' && s.trick.length === 0 && s.tricks.length > 0,
  pace: s => (s.phase === 'reservations' ? 0.7 : 1),
}
