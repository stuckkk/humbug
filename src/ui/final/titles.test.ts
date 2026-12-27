import { describe, expect, it } from 'vitest'
import { GAME_IDS, type GameId } from '../../core/ids'
import { randomFrom } from '../../core/rng'
import { gameOf, type AnyView } from '../../games/registry'
import de from '../../i18n/de.json'
import en from '../../i18n/en.json'
import { playSession, randomOptions } from '../../testing/simulate'
import { courseClaims, foolClaims, gameClaims } from './claims'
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
    return { round: i + 1, deltas: d, totals: [...totals], solo: false, soloist: null, parties: d.map(() => 'kontra') }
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
    const view = scored([[-9, 9, 1, -1], [-1, 3, -1, -1], [40, -20, 5, 10], [1, -10, -1, -1]])
    expect(titleOf(view, 0)).toBe('phoenix')
    expect(awards(view)[0].count).toBe(2)
    expect(titleOf(view, 1)).toBe('fallingStar')
  })
  it('sees who was never overtaken, and who missed it by a point', () => {
    const view = scored([[9, 8, -8, -9], [3, 2, -2, -3], [2, 3, -3, -2]])
    expect(titleOf(view, 0)).toBe('frontRunner')
    expect(awards(view)[1]).toMatchObject({ title: 'whisker', count: 1 })
  })
  it('does not tease whoever won', () => {
    const view = scored([[9, -3, -3, -3], [-30, 10, 10, 10], [-9, 3, 3, 3], [-9, 3, 3, 3], [90, -30, -30, -30]])
    // Seat 0 lost most rounds and more points in one round than anybody else, and still won.
    for (const title of ['crash', 'charity', 'lantern']) expect(titleOf(view, 0)).not.toBe(title)
  })
  it('manages without the counts, which older sessions do not have', () => {
    for (const game of GAME_IDS) {
      const [view] = finalViews(game, gameOf(game).maxSeats, 3, 5)
      const old = { ...view, history: view.history.map(r => ({ ...r, tally: undefined })) } as AnyView
      expect(awards(old).length).toBe(view.scores.length)
    }
  })
  it('gives no title in most sessions', () => {
    const tables: [GameId, number][] = [['doppelkopf', 4], ['skat', 3], ['durak', 2], ['durak', 3], ['durak', 4], ['durak', 6]]
    const sessions = 40
    for (const [game, seats] of tables) {
      const given = new Map<string, number>()
      for (let seed = 1; seed <= sessions; seed++) {
        const { state } = playSession(game, seats, gameOf(game).defaultOptions as object, seed)
        for (const { title } of awards(gameOf(game).viewFor(state, 0) as AnyView)) given.set(title, (given.get(title) ?? 0) + 1)
      }
      const [title, n] = [...given].sort((a, b) => b[1] - a[1])[0]
      // Tuned to 40 % with scripts/titleStats.ts; a small sample needs some room.
      expect(n / sessions, `${title} in ${game} with ${seats}`).toBeLessThanOrEqual(0.5)
    }
  }, 60_000)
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

type Row = Record<string, unknown> & { deltas: number[] }

/** A session made up of the given rounds; everything not given is as dull as possible. */
function made(game: GameId, dull: object, rows: Row[], more: object = {}): AnyView {
  const totals = rows[0].deltas.map(() => 0)
  const history = rows.map((r, i) => {
    r.deltas.forEach((x, s) => (totals[s] += x))
    return { round: i + 1, ...dull, ...r, totals: [...totals] }
  })
  return { game, scores: totals, history, ...more } as unknown as AnyView
}
const none = [0, 0, 0, 0]
const counts = (codes: string[], given: Record<string, number[]>, seats = 4) => ({ ...Object.fromEntries(codes.map(c => [c, none.slice(0, seats)])), ...given })
const DOKO = ['points', 'tricks', 'trumps', 'foxCaught', 'foxLost', 'charlie', 'charlieCaught', 'fat', 'said', 'wedding', 'poor', 'rich']
const SKAT = ['jacks', 'played', 'passed', 'outbid', 'kontra']
const DURAK = ['picked', 'pile', 'added', 'beaten', 'ruffed', 'passedOn', 'right', 'wrong', 'caught']
const doko = (rows: (Partial<Row> & { tally?: Record<string, number[]> })[]) =>
  made('doppelkopf', { solo: false, soloist: null, game: 'normal', parties: ['re', 're', 'kontra', 'kontra'] },
    rows.map(r => ({ deltas: none, ...r, tally: counts(DOKO, { tricks: [3, 3, 3, 3], ...r.tally }) })))
const suit = { contract: 'spades', hand: false, ouvert: false }
const skat = (rows: (Partial<Row> & { tally?: Record<string, number[]> })[]) =>
  made('skat', { kind: 'game', declarer: 0, won: true, overbid: false, declaration: suit, steps: [], points: [70, 25, 25], bid: 18 },
    rows.map(r => ({ deltas: [0, 0, 0], ...r, tally: counts(SKAT, r.tally ?? {}, 3) })))
const durak = (rows: Record<string, number[]>[], unnoticed: number[] | null = null) =>
  made('durak', { durak: null, order: [0, 1, 2, 3] }, rows.map(tally => ({ deltas: none, tally: counts(DURAK, { picked: [1, 1, 1, 1], ...tally }) })), { unnoticed })

/** All that could be given, before the best is chosen. */
function claimed(view: AnyView): string[] {
  const out: string[] = []
  const add = (title: string, seat: number, _: number, count: number) => void out.push(`${title} ${seat} ${count}`)
  if (view.game === 'durak') foolClaims(view, add)
  else courseClaims(view, add)
  gameClaims(view, add)
  return out
}

describe('reasons', () => {
  const twice = <T,>(x: T): T[] => [x, x]
  const cases: [string, AnyView][] = [
    ['lateBloomer 0 4', scored([[-9, 9, 1, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 0, 0, 0], [12, 0, 0, 0], [0, 0, 0, 0]])],
    ['nickOfTime 0 3', scored([[1, 5, 0, 0], [1, 5, 0, 0], [20, 0, 0, 0]])],
    ['bridesmaid 1 4', scored([[9, 5, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0]])],
    ['superglue 2 3', scored([[9, 5, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0]])],
    ['muchAdo 0 3', scored([[5, 1, 0, 0], [-5, 1, 0, 0], [0, 1, 0, 0]])],
    ['doubles 1 -22', scored([[5, -10, 0, 0], [5, -10, 0, 0], [1, -2, 0, 0]])],
    ['alternating 0 5', scored([[1, 0, 0, 0], [-1, 0, 0, 0], [1, 0, 0, 0], [-1, 0, 0, 0], [1, 0, 0, 0]])],
    ['oneHit 0 2', scored([[-1, 0, 0, 0], [9, 0, 0, 0], [-1, 0, 0, 0], [-1, 0, 0, 0]])],
    ['tiptoe 3 3', scored([[20, -20, 20, 1], [20, -20, 20, 1], [20, -20, 20, 1]])],
    ['charity 0 4', scored([[-1, 0, 0, 0], [-1, 0, 0, 0], [-1, 0, 0, 0], [-1, 0, 0, 0], [1, 0, 0, 0]])],
    ['tripped 0 1', scored([[9, 5, 0, 0], [1, 0, 0, 0], [-9, 0, 0, 0]])],

    ['foxThief 1 2', doko(twice({ tally: { foxCaught: [0, 1, 0, 0] } }))],
    ['henhouse 2 2', doko(twice({ tally: { foxLost: [0, 0, 1, 0] } }))],
    ['charlie 3 1', doko([{ tally: { charlie: [0, 0, 0, 1] } }])],
    ['kidnapper 3 1', doko([{ tally: { charlieCaught: [0, 0, 0, 1] } }])],
    ['fatCatch 0 2', doko(twice({ tally: { fat: [1, 0, 0, 0] } }))],
    ['bigMouth 0 2', doko(twice({ deltas: [-3, -3, 3, 3], tally: { said: [1, 0, 0, 0] } }))],
    ['calledIt 2 3', doko([1, 2, 3].map(() => ({ deltas: [-3, -3, 3, 3], tally: { said: [0, 0, 1, 0] } })))],
    ['silence 2 5', doko([1, 2, 3, 4, 5].map(() => ({ deltas: [-3, -3, 3, 3] })))],
    ['secretAgent 1 1', doko([{ solo: true, soloist: 1, game: 'normal' }])],
    ['justMarried 1 1', doko([{ tally: { wedding: [0, 1, 0, 0] } }])],
    ['churchMouse 1 1', doko([{ tally: { poor: [0, 1, 0, 0] } }])],
    ['samaritan 1 1', doko([{ tally: { rich: [0, 1, 0, 0] } }])],
    ['vacuum 1 300', doko([1, 2, 3].map(() => ({ tally: { points: [40, 100, 50, 50] } })))],
    ['trickless 2 1', doko([{ deltas: [-3, -3, 3, 3], tally: { tricks: [5, 4, 0, 3] } }])],
    ['trumpMagnet 1 27', doko([1, 2, 3].map(() => ({ tally: { trumps: [5, 9, 6, 6] } })))],
    ['grudge 0 9', doko([1, 2, 3].map(() => ({ tally: { trumps: [3, 7, 8, 8] } })))],
    ['freeRide 2 3', doko([1, 2, 3].map(() => ({ deltas: [-3, -3, 3, 3], tally: { points: [70, 70, 20, 80] } })))],

    ['boyBand 1 9', skat([1, 2, 3].map(() => ({ tally: { jacks: [1, 3, 0] } })))],
    ['tailor 0 1', skat([{ steps: ['schneider'] }])],
    ['onTheDot 0 61', skat([{ points: [61, 30, 29] }])],
    ['onePipShort 0 60', skat([{ points: [60, 30, 30], won: false }])],
    ['auctionFever 2 48', skat([{ tally: { outbid: [0, 20, 48] } }, {}, {}])],
    ['illPass 1 4', skat([1, 2, 3, 4].map(() => ({ tally: { played: [1, 1, 1], passed: [0, 1, 0] } })))],
    ['partyPooper 1 1', skat([{ won: false, tally: { kontra: [0, 1, 0] } }])],
    ['ownGoal 1 1', skat([{ tally: { kontra: [0, 1, 0] } }])],
    ['rubbish 1 1', skat([{ kind: 'ramsch', declarer: null, declaration: null, deltas: [0, -40, 0] }])],
    ['openBook 0 1', skat([{ declaration: { ...suit, ouvert: true } }])],
    ['brickWall 2 105', skat([1, 2, 3].map(() => ({ points: [70, 15, 35] })))],

    ['collector 1 20', durak([{ picked: [1, 20, 1, 1] }])],
    ['bulkBuyer 1 12', durak([{ pile: [2, 12, 2, 2] }])],
    ['returned 1 3', durak([1, 2, 3].map(() => ({ picked: [4, 0, 4, 4] })))],
    ['secondHelpings 1 9', durak([{ added: [2, 9, 2, 2] }])],
    ['bouncer 1 12', durak([{ beaten: [2, 12, 2, 2] }])],
    ['sledgehammer 1 9', durak([{ ruffed: [2, 9, 2, 2] }])],
    ['hotPotato 1 5', durak([{ passedOn: [1, 5, 1, 1] }])],
    ['lieDetector 1 4', durak([{ right: [0, 4, 1, 0] }])],
    ['criedHumbug 1 1', durak([{ wrong: [0, 1, 0, 0] }])],
    ['pinocchio 1 3', durak([{ caught: [0, 3, 0, 1] }])],
    ['conArtist 1 4', durak([{}], [0, 4, 1, 0])],
  ]
  it.each(cases)('%s', (reason, view) => {
    expect(claimed(view)).toContain(reason)
    // And nobody gets it in a session where nothing happens.
    const quiet = { ...view, scores: view.scores.map(() => 0), unnoticed: null, history: [] } as unknown as AnyView
    expect(claimed(quiet).join()).not.toContain(reason.split(' ')[0])
  })
})
