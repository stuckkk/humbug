import { describe, expect, it } from 'vitest'
import type { Cue } from '../../audio/sound'
import type { BaseState } from '../../core/game'
import { GAME_IDS, type GameId } from '../../core/ids'
import { randomFrom } from '../../core/rng'
import { gameOf, type AnyView } from '../../games/registry'
import { playSession, randomOptions } from '../../testing/simulate'
import { soundsBetween, type TableSound } from './cues'
import { progress } from './turns'

interface Step {
  before: AnyView | null
  now: AnyView
  sounds: TableSound[]
}

/** Every change seat 0 sees in a session of bots, with what it sounds like. */
function steps(game: GameId, seats: number, seed: number): Step[] {
  const out: Step[] = []
  let before: AnyView | null = null
  const options = { ...randomOptions(gameOf(game).defaultOptions as object, randomFrom(seed)), rounds: 3 }
  playSession(game, seats, options, seed, undefined, (state: BaseState, g) => {
    const now = g.viewFor(state, 0) as AnyView
    out.push({ before, now, sounds: soundsBetween(before, now) })
    before = now
  })
  return out
}

const names = (s: Step) => s.sounds.map(x => x.cue)

describe.each(GAME_IDS)('%s', game => {
  const seats = gameOf(game).defaultSeats
  const all = Array.from({ length: 12 }, (_, seed) => steps(game, seats, seed + 1))

  it('deals at the start of each round and ends each one with a tone', () => {
    for (const session of all) {
      expect(names(session[0])).toContain('deal')
      const rounds = session[session.length - 1].now.totalRounds
      const newRounds = session.filter(s => s.before && s.now.round !== s.before.round)
      expect(newRounds).toHaveLength(rounds - 1)
      for (const s of newRounds) expect(names(s)).toContain('deal')
      expect(session.filter(s => names(s).some(c => c === 'round' || c === 'win'))).toHaveLength(rounds)
    }
  })

  it('lets every played card be heard once, and every trick or bout be cleared once', () => {
    for (const { before, now, sounds } of all.flat()) {
      if (!before || before.round !== now.round) continue
      const [a, b] = [progress(before), progress(now)]
      const cards = sounds.filter(s => s.cue === 'card' || s.cue === 'beat')
      const swept = sounds.filter(s => s.cue === 'trick' || s.cue === 'take')
      expect(swept).toHaveLength(b.cleared > a.cleared ? 1 : 0)
      expect(cards.length).toBeLessThanOrEqual(1)
      if (b.onTable > a.onTable) expect(cards).toHaveLength(1)
      // The cards are swept up after the last one was put down.
      for (const s of swept) expect(s.after).toBeGreaterThan(0.5)
    }
  })

  it('never makes a sound without an event, nor one for a seat that does not exist', () => {
    for (const { now, sounds } of all.flat()) {
      expect(soundsBetween(now, now)).toEqual([])
      for (const s of sounds) expect(s.seat === null || (s.seat >= 0 && s.seat < now.scores.length)).toBe(true)
      expect(sounds.filter(s => s.cue === 'turn').length).toBeLessThanOrEqual(1)
    }
  })
})

describe('what players say', () => {
  const skat = Array.from({ length: 60 }, (_, seed) => steps('skat', 3, seed + 1)).flat()
  const during = (cue: Cue) => skat.filter(s => names(s).includes(cue))

  it('knocks for bids and passes in Skat, and slides for the skat', () => {
    expect(during('bid').length).toBeGreaterThan(50)
    for (const s of during('bid')) expect(s.before!.phase).toBe('bidding')
    for (const { before, now, sounds } of skat) {
      if (before?.game !== 'skat' || now.game !== 'skat' || before.round !== now.round) continue
      if (before.phase === 'skat' && now.phase === 'declare') expect(sounds.map(s => s.cue)).toContain('lift')
      if (now.auction.passed.length > before.auction.passed.length) expect(sounds.map(s => s.cue)).toContain('pass')
    }
  })
  it('picks up in Durak instead of clearing the table', () => {
    const durak = Array.from({ length: 10 }, (_, seed) => steps('durak', 4, seed + 1)).flat()
    for (const { now, sounds } of durak) {
      if (now.game !== 'durak' || !now.lastBout) continue
      if (sounds.some(s => s.cue === 'take')) expect(now.lastBout.taken).toBe(true)
      if (sounds.some(s => s.cue === 'trick')) expect(now.lastBout.taken).toBe(false)
    }
    expect(durak.some(s => names(s).includes('take'))).toBe(true)
    expect(durak.some(s => names(s).includes('beat'))).toBe(true)
  })
})
