import type { GameModule } from '../../core/game'
import { chooseBotAction } from './bot'
import { apply, createGame, seatsToAct } from './engine'
import { DEFAULT_OPTIONS, normalizeOptions } from './rules'
import type { SkatAction, SkatOptions, SkatState, SkatView } from './types'
import { viewFor } from './view'

export const skat: GameModule<SkatState, SkatView, SkatAction, SkatOptions> = {
  id: 'skat',
  minSeats: 3,
  maxSeats: 4,
  defaultSeats: 3,
  defaultOptions: DEFAULT_OPTIONS,
  normalizeOptions,
  create: createGame,
  apply,
  seatsToAct,
  viewFor,
  chooseBotAction,
  justCleared: s => s.phase === 'playing' && s.trick.length === 0 && s.tricks.length > 0,
  pace: s => (s.phase === 'bidding' ? 0.7 : 1),
}
