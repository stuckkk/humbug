import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import { GAME_IDS } from '../../core/ids'
import { randomFrom } from '../../core/rng'
import { gameOf, type AnyView } from '../../games/registry'
import { playSession, randomOptions } from '../../testing/simulate'
import { eventsOf } from './events'

const t = ((key: string, o?: object) => `${key}${o ? JSON.stringify(o) : ''}`) as unknown as TFunction
const name = (seat: number) => `P${seat}`

describe.each(GAME_IDS)('%s', game => {
  const g = gameOf(game)
  const seen = new Map<string, string>()

  it('tells everyone the same, keeps what was said, and never repeats a key', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let before: string[] = []
      let at = ''
      const owners = new Map<string, string>()
      playSession(game, g.defaultSeats, { ...randomOptions(g.defaultOptions as object, randomFrom(seed)), rounds: 4 }, seed, undefined, state => {
        const views = Array.from({ length: g.defaultSeats }, (_, s) => g.viewFor(state, s) as AnyView)
        const all = views.map(v => eventsOf(v, name, t))
        // Whatever only one seat may know would show up as a difference.
        for (const events of all) expect(events).toEqual(all[0])
        const keys = all[0].map(e => e.key)
        expect(new Set(keys).size).toBe(keys.length)
        const deal = `${views[0].round}.${views[0].notice?.n ?? 0}`
        if (deal === at) for (const k of before) expect(keys).toContain(k)
        for (const e of all[0]) {
          expect(owners.get(e.key) ?? e.text + e.name).toBe(e.text + e.name)
          owners.set(e.key, e.text + e.name)
          seen.set(e.key.replace(/^.*\//, '').replace(/\d+$/, ''), e.text)
        }
        before = keys
        at = deal
      })
    }
  })

  it('covers what comes up in play', () => {
    const expected = {
      doppelkopf: ['healthy', 'reservation', 'game', 'rich', 'partner', 'pigs', 're', 'kontra'],
      skat: ['ramsch', 'game', 'kontra'],
      durak: ['call'],
    }[game]
    expect([...seen.keys()]).toEqual(expect.arrayContaining(expected))
  })
})
