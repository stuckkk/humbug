import { describe, expect, it } from 'vitest'
import { GAME_IDS, type GameId } from '../../core/ids'
import { randomFrom } from '../../core/rng'
import { gameOf, type AnyView } from '../../games/registry'
import de from '../../i18n/de.json'
import en from '../../i18n/en.json'
import { playSession, randomOptions } from '../../testing/simulate'
import { awards, placesOf, TITLES } from './titles'

function finalViews(game: GameId, seats: number, seed: number, rounds: number): AnyView[] {
  const options = { ...randomOptions(gameOf(game).defaultOptions as object, randomFrom(seed)), rounds }
  const { state } = playSession(game, seats, options, seed)
  return state.phase === 'gameOver' ? Array.from({ length: seats }, (_, s) => gameOf(game).viewFor(state, s) as AnyView) : []
}

/** A Doppelkopf session with nothing in it but scores. */
function scored(deltas: number[][]): AnyView {
  const totals = deltas[0].map(() => 0)
  const history = deltas.map((d, i) => {
    d.forEach((x, s) => (totals[s] += x))
    return { round: i + 1, deltas: d, totals: [...totals], solo: false, soloist: null, parties: ['re', 're', 'kontra', 'kontra'] }
  })
  return { game: 'doppelkopf', scores: totals, history } as unknown as AnyView
}
const titleOf = (view: AnyView, seat: number) => awards(view)[seat].title

describe.each(GAME_IDS)('%s', game => {
  it('gives everyone one title of their own, the same in every seat', () => {
    const { minSeats, maxSeats } = gameOf(game)
    for (let seats = minSeats; seats <= maxSeats; seats++) {
      for (const rounds of [1, 2, 5, 9]) {
        for (let seed = 1; seed <= 4; seed++) {
          const views = finalViews(game, seats, seed, rounds)
          const given = awards(views[0])
          expect(given.map(a => a.seat)).toEqual(views.map((_, i) => i))
          expect(new Set(given.map(a => a.title)).size).toBe(seats)
          for (const a of given) expect(Number.isInteger(a.count) && a.count >= 0).toBe(true)
          for (const v of views) expect(awards(v)).toEqual(given)
        }
      }
    }
  })
})

describe('titles', () => {
  it('places share a rank when scores are equal', () => {
    expect(placesOf([5, 9, 5, 1])).toEqual([2, 1, 2, 4])
  })
  it('sees who came back from the bottom, and who fell from the top', () => {
    const view = scored([[-9, 9, 1, -1], [-1, 3, -1, -1], [5, -20, 5, 10], [30, -10, -10, -10]])
    expect(titleOf(view, 0)).toBe('phoenix')
    expect(awards(view)[0].count).toBe(2)
    expect(titleOf(view, 1)).toBe('fallingStar')
  })
  it('sees who was never overtaken, and who missed it by a point', () => {
    const view = scored([[9, 8, -8, -9], [3, 2, -2, -3], [2, 3, -3, -2]])
    expect(titleOf(view, 0)).toBe('frontRunner')
    expect(awards(view)[1]).toMatchObject({ title: 'whisker', count: 1 })
  })
  it('all have a text and a reason in both languages', () => {
    for (const lang of [de, en]) {
      const texts = lang.final as { titles: Record<string, string>; why: Record<string, string> }
      for (const title of TITLES) {
        expect(texts.titles[title]).toBeTruthy()
        expect(texts.why[title] ?? texts.why[`${title}_other`]).toBeTruthy()
        // In large type, in at most two lines of a column, with a sentence or two below.
        expect(texts.titles[title].length).toBeLessThanOrEqual(32)
        expect((texts.why[title] ?? texts.why[`${title}_other`]).length).toBeLessThanOrEqual(90)
      }
    }
  })
})
