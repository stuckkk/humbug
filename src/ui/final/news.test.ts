import { describe, expect, it } from 'vitest'
import { GAME_IDS } from '../../core/ids'
import { gameOf, type AnyView } from '../../games/registry'
import de from '../../i18n/de.json'
import en from '../../i18n/en.json'
import { playSession } from '../../testing/simulate'
import { NEWS, newsOf, weatherOf } from './news'
import { awards } from './titles'

describe.each(GAME_IDS)('%s', game => {
  const g = gameOf(game)
  it('reports a few moments of rounds that were played, the same in every seat', () => {
    for (let seats = g.minSeats; seats <= g.maxSeats; seats++) {
      for (let seed = 1; seed <= 12; seed++) {
        const { state } = playSession(game, seats, { ...(g.defaultOptions as object), rounds: 1 + (seed % 7) }, seed)
        const views = Array.from({ length: seats }, (_, s) => g.viewFor(state, s) as AnyView)
        const [first, ...rest] = views.map(v => newsOf(v, awards(v)))
        for (const news of rest) expect(news).toEqual(first)
        expect(first.length).toBeLessThanOrEqual(4)
        const rounds = first.map(n => n.round)
        expect(rounds).toEqual([...new Set(rounds)].sort((a, b) => a - b))
        expect(new Set(first.map(n => n.code)).size).toBe(first.length)
        for (const n of first) {
          expect(views[0].history.some(r => r.round === n.round)).toBe(true)
          expect(n.seat === null || n.seat < seats).toBe(true)
          expect(Number.isInteger(n.count)).toBe(true)
        }
      }
    }
  })
})

describe('news', () => {
  it('has a text for everything in both languages', () => {
    for (const lang of [de, en]) {
      const texts = lang.final.news as Record<string, string>
      for (const code of NEWS) expect(texts[code] ?? texts[`${code}_other`]).toBeTruthy()
    }
  })
  it('tells when the winner took the lead for good, unless a title does', () => {
    const history = [[3, 5], [4, 9], [12, 10], [15, 11]].map((totals, i, all) => ({ round: i + 1, totals, deltas: totals.map((x, s) => x - (all[i - 1]?.[s] ?? 0)), durak: null, points: {}, items: [] }))
    const view = { game: 'doppelkopf', scores: [15, 11], history } as unknown as AnyView
    const named = (title: string) => [0, 1].map(seat => ({ seat, title, count: 1 })) as ReturnType<typeof awards>
    expect(newsOf(view, named('salt'))).toContainEqual({ code: 'lead', round: 3, seat: 0, count: 1 })
    expect(newsOf(view, named('frontRunner')).map(n => n.code)).not.toContain('lead')
  })
  it('reports what the engine counted, unless a title does', () => {
    const history = [[0, 2, 0, 0], [0, 0, 0, 0]].map((foxCaught, i) => ({ round: i + 1, totals: [0, 0, 0, 0], deltas: [0, 0, 0, 0], points: {}, items: [], tally: { foxCaught, said: [0, 0, 0, 0] } }))
    const view = { game: 'doppelkopf', scores: [0, 0, 0, 0], history } as unknown as AnyView
    const named = (title: string) => [0, 1, 2, 3].map(seat => ({ seat, title, count: 1 })) as ReturnType<typeof awards>
    expect(newsOf(view, named('salt'))).toEqual([{ code: 'fox', round: 1, seat: 1, count: 2 }])
    expect(newsOf(view, named('foxThief'))).toEqual([])
  })
  it('makes the weather from the gap at the top', () => {
    expect(weatherOf([20, 19, -40])).toBe('storm')
    expect(weatherOf([20, 0, -40])).toBe('clouds')
    expect(weatherOf([20, -30, -40])).toBe('sun')
    expect(weatherOf([0, 0])).toBe('storm')
  })
})
