import type { BaseState, BotLevel } from '../../src/core/game'
import type { AnyGame } from '../../src/games/registry'

export interface BotPacing {
  /** From one move to the bot's next, thinking included, so people can follow what happens. */
  botDelayMs: number
  /** Pause after cards were cleared from the table, so everyone sees who took them. */
  trickPauseMs: number
}

/** The bot that moves next and how long to wait before it does; null if the game waits for people. */
export function nextBot(
  game: AnyGame,
  state: BaseState,
  bots: readonly (BotLevel | null)[],
  pacing: BotPacing,
): { seat: number; level: BotLevel; delay: number } | null {
  for (const seat of game.seatsToAct(state)) {
    const level = bots[seat]
    if (!level) continue
    if (state.phase === 'roundEnd') return { seat, level, delay: Math.min(200, pacing.botDelayMs) }
    return { seat, level, delay: game.justCleared(state) ? pacing.trickPauseMs : pacing.botDelayMs * game.pace(state) }
  }
  return null
}
