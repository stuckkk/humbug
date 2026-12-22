import type { GameModule } from '../../core/game'
import { chooseBotAction } from './bot'
import { apply, createGame, seatsToAct } from './engine'
import { DEFAULT_OPTIONS, normalizeOptions } from './rules'
import type { DurakAction, DurakOptions, DurakState, DurakView } from './types'
import { viewFor } from './view'

export const durak: GameModule<DurakState, DurakView, DurakAction, DurakOptions> = {
  id: 'durak',
  minSeats: 2,
  maxSeats: 6,
  defaultSeats: 3,
  defaultOptions: DEFAULT_OPTIONS,
  normalizeOptions,
  create: createGame,
  apply,
  seatsToAct,
  viewFor,
  chooseBotAction,
  justCleared: s => s.phase === 'playing' && s.table.length === 0 && s.bouts > 0,
  // People need time to call a bluff before the card is beaten.
  pace: s => (s.options.bluffing && s.table.some(p => !p.defense) ? 1.4 : 1),
}
