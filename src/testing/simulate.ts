import type { BaseState, BaseView, BotLevel } from '../core/game'
import type { GameId } from '../core/ids'
import { randomFrom } from '../core/rng'
import { gameOf, type AnyGame } from '../games/registry'

export interface SimRun {
  state: BaseState
  steps: number
}

/** Plays a whole session with bots only. Throws on a rejected move or an endless game. */
export function playSession(
  id: GameId,
  seats: number,
  rawOptions: unknown,
  seed: number,
  level: (seat: number) => BotLevel = () => 'relaxed',
  onState?: (state: BaseState, game: AnyGame) => void,
): SimRun {
  const game = gameOf(id)
  const random = randomFrom(seed ^ 0x5bd1e995)
  let state = game.create(seats, game.normalizeOptions(rawOptions, seats), seed)
  let steps = 0
  onState?.(state, game)
  while (state.phase !== 'gameOver') {
    if (++steps > 60_000) throw new Error(`${id} seed ${seed}: no end in sight (${state.phase})`)
    const acting = game.seatsToAct(state)
    if (!acting.length) throw new Error(`${id} seed ${seed}: nobody can act in ${state.phase}`)
    const seat = acting[Math.floor(random() * acting.length)]
    const view: BaseView = game.viewFor(state, seat)
    const action = game.chooseBotAction(view, level(seat), random)
    if (!action) throw new Error(`${id} seed ${seed}: bot ${seat} has no move in ${state.phase}`)
    const result = game.apply(state, seat, action)
    if (!result.ok) throw new Error(`${id} seed ${seed}: ${JSON.stringify(action)} rejected with ${result.error} in ${state.phase}`)
    state = result.state
    onState?.(state, game)
  }
  return { state, steps }
}

/** Random true/false choices for every switch, so all combinations get played. */
export function randomOptions(defaults: object, random: () => number): Record<string, unknown> {
  return Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, typeof v === 'boolean' ? random() < 0.5 : v]))
}
