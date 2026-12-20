import type { BotLevel } from '../core/game'
import type { GameId } from '../core/ids'
import { gameOf } from '../games/registry'
import type { RawOptions } from './options'
import { readStored, writeStored } from './util'

/** How a table for a game was last set up in this browser. */
export interface Setup {
  options: RawOptions
  level: BotLevel
  seats: number
}

/** The last setup used for a game, checked against what is possible. */
export function loadSetup(game: GameId): Setup {
  const g = gameOf(game)
  const s = readStored<Partial<Setup>>(`humbug-setup-${game}`, {})
  const seats = Math.min(g.maxSeats, Math.max(g.minSeats, Number.isInteger(s.seats) ? s.seats! : g.defaultSeats))
  return { options: g.normalizeOptions(s.options ?? {}, seats) as RawOptions, level: s.level === 'sharp' ? 'sharp' : 'relaxed', seats }
}

export const saveSetup = (game: GameId, setup: Setup): void => writeStored(`humbug-setup-${game}`, setup)
