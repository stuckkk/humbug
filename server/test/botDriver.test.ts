import { describe, expect, it } from 'vitest'
import type { BaseState } from '../../src/core/game'
import type { GameId } from '../../src/core/ids'
import { gameOf } from '../../src/games/registry'
import { nextBot } from '../src/botDriver'

const pacing = { botDelayMs: 1000, trickPauseMs: 2000 }
const wait = (id: GameId, change: object, options: object = {}) => {
  const game = gameOf(id)
  const state = { ...game.create(game.defaultSeats, game.normalizeOptions(options), 5), ...change } as BaseState
  return nextBot(game, state, Array(game.defaultSeats).fill('sharp'), pacing)?.delay
}

describe('how long bots wait', () => {
  it('bids faster than it plays, and leaves a trick time to be seen', () => {
    expect(wait('skat', {})).toBe(700)
    expect(wait('skat', { phase: 'playing' })).toBe(1000)
    expect(wait('skat', { phase: 'playing', tricks: [{}] })).toBe(2000)
  })
  it('gives people longer where a bluff can be called', () => {
    const table = [{ attack: { id: 'x', suit: 'clubs', rank: '7' }, by: 0, defense: null }]
    expect(wait('durak', { table })).toBe(1000)
    expect(wait('durak', { table }, { bluffing: true })).toBe(1400)
  })
  it('does not wait for people', () => {
    const game = gameOf('skat')
    expect(nextBot(game, game.create(3, game.normalizeOptions({}), 5), [null, null, null], pacing)).toBeNull()
  })
})
