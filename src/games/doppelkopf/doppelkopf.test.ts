import { describe, expect, it } from 'vitest'
import { cardOf, sumPoints, type Card } from '../../core/cards'
import { randomFrom } from '../../core/rng'
import { winningPlay } from '../../core/trick'
import { playSession, randomOptions } from '../../testing/simulate'
import { announceRange, apply, createGame, reservationChoices } from './engine'
import { DEFAULT_OPTIONS, DDV_OPTIONS, dokoDeck, dokoRules, normalizeOptions, scoreRound, type Outcome } from './rules'
import type { DokoAction, DokoOptions, DokoState, Level } from './types'
import { sidesOf, viewFor } from './view'

const cards = (codes: string): Card[] => codes.split(' ').filter(Boolean).map(cardOf)
const opts = (o: Partial<DokoOptions> = {}) => normalizeOptions({ ...DEFAULT_OPTIONS, ...o })
const must = (s: DokoState, seat: number, a: DokoAction): DokoState => {
  const r = apply(s, seat, a)
  if (!r.ok) throw new Error(`${JSON.stringify(a)}: ${r.error}`)
  return r.state
}

/** A round with fixed hands for the first seats; the rest of the deck fills up the others. Seat 0 leads. */
function setup(hands: string[], o: Partial<DokoOptions> = {}): DokoState {
  const s = createGame(opts(o), 1)
  const given = hands.map(cards)
  const rest = dokoDeck(s.options).filter(c => !given.flat().some(g => g.id === c.id))
  const size = s.options.nines ? 12 : 10
  s.hands = [0, 1, 2, 3].map(i => {
    const h = given[i] ?? []
    return [...h, ...rest.splice(0, size - h.length)]
  })
  s.dealer = 3
  s.turn = 0
  return s
}
const healthy = (s: DokoState, special: Record<number, DokoAction> = {}) =>
  [0, 1, 2, 3].reduce((st, i) => must(st, i, special[i] ?? { type: 'declare', reservation: 'healthy' }), s)

describe('trick order', () => {
  const win = (codes: string, game: Parameters<typeof dokoRules>[0], o = opts(), pigs = false, superPigs = false, last = false) =>
    winningPlay(dokoRules(game, o, pigs, superPigs), cards(codes).map((card, seat) => ({ seat, card })), last).seat

  it('ranks normal trumps', () => {
    expect(win('DA-1 DJ-1 DQ-1 CQ-1', 'normal')).toBe(3)
    expect(win('CJ-1 DQ-1 D10-1 D9-1', 'normal')).toBe(1)
    expect(win('SA-1 S10-1 HK-1 D9-1', 'normal')).toBe(3)
    expect(win('S10-1 SA-1 HA-1 CA-1', 'normal')).toBe(1)
  })
  it('lets the first of two equal cards win', () => expect(win('CQ-1 CQ-2 D9-1 D9-2', 'normal')).toBe(0))
  it('lets the second ten of hearts win only if the rule is on', () => {
    expect(win('H10-1 H10-2 CQ-1 D9-1', 'normal')).toBe(1)
    expect(win('H10-1 H10-2 CQ-1 D9-1', 'normal', opts({ secondTenWins: false }))).toBe(0)
    expect(win('H10-1 H10-2 CQ-1 D9-1', 'normal', opts({ lastTrickFirstTen: true }), false, false, true)).toBe(0)
    expect(win('H10-1 H10-2 CQ-1 D9-1', 'normal', opts({ lastTrickFirstTen: true }))).toBe(1)
  })
  it('puts pigs above the ten of hearts and super pigs above them', () => {
    expect(win('H10-1 DA-1 CQ-1 D9-1', 'normal', opts(), true)).toBe(1)
    expect(win('H10-1 DA-1 CQ-1 D9-1', 'normal', opts({ superPigs: true }), true, true)).toBe(3)
  })
  it('plays solos by their own order', () => {
    expect(win('DQ-1 HQ-1 H10-1 CJ-1', 'soloQueens')).toBe(1)
    expect(win('SQ-1 DJ-1 SA-1 S10-1', 'soloJacks')).toBe(1)
    expect(win('H10-1 HA-1 HK-1 CQ-1', 'soloNone')).toBe(1)
    expect(win('SA-1 H10-1 DJ-1 D10-1', 'soloSpades')).toBe(1)
    expect(win('DA-1 D10-1 S9-1 DK-1', 'soloSpades')).toBe(2)
  })
})

describe('score sheet', () => {
  const score = (re: number, o: Partial<Outcome> & { calls?: [Level, Level]; tricks?: Outcome['tricks'] } = {}) =>
    scoreRound({
      points: { re, kontra: 240 - re },
      tricks: o.tricks ?? { re: 6, kontra: 6 },
      announced: { re: o.calls?.[0] ?? 0, kontra: o.calls?.[1] ?? 0 },
      solo: o.solo ?? false,
      specials: o.specials ?? [],
    })

  it('needs 121 for Re and 120 for Kontra', () => {
    expect(score(121)).toMatchObject({ winner: 're', value: 1 })
    // Won plus "against the queens".
    expect(score(120)).toMatchObject({ winner: 'kontra', value: -2 })
  })
  it('turns the 120 around if only Kontra was announced', () => {
    expect(score(120, { calls: [0, 1] })).toMatchObject({ winner: 're', value: 3 })
    expect(score(120, { calls: [1, 1] })).toMatchObject({ winner: 'kontra' })
  })
  it('counts every step and announcement', () => {
    // Won, under 90, under 60, Re 2, no 90.
    expect(score(185, { calls: [2, 0] }).value).toBe(6)
    expect(score(240, { tricks: { re: 12, kontra: 0 } }).value).toBe(5)
  })
  it('loses a missed announcement', () => {
    // Re said no 90 and made 140: won 1, Re 2, no 90 1, against the queens 1.
    expect(score(140, { calls: [2, 0] })).toMatchObject({ winner: 'kontra', value: -5 })
    // Kontra even reached 120: one more.
    expect(score(119, { calls: [2, 0] })).toMatchObject({ winner: 'kontra', value: -6 })
    expect(score(150, { calls: [2, 0] }).winner).toBe('kontra')
    expect(score(151, { calls: [2, 0] }).winner).toBe('re')
  })
  it('has no winner if both sides miss their goal', () => {
    const r = score(130, { calls: [2, 2] })
    expect(r.winner).toBeNull()
    // Only "120 against no 90" counts.
    expect(r.value).toBe(1)
  })
  it('leaves special points out of solos', () => {
    const specials = [{ code: 'fox', side: 'kontra' as const }]
    expect(score(130, { specials }).value).toBe(0)
    expect(score(130, { specials, solo: true }).value).toBe(1)
    expect(score(100, { solo: true }).value).toBe(-1)
  })
})

describe('finding the game', () => {
  it('splits sides by the queens of clubs', () => {
    const s = healthy(setup(['CQ-1', 'S9-1', 'CQ-2', '']))
    expect(s.parties).toEqual(['re', 'kontra', 're', 'kontra'])
    expect(viewFor(s, 1).parties).toEqual([null, null, null, null])
    expect(viewFor(s, 0).myParty).toBe('re')
  })
  it('keeps a silent solo secret', () => {
    const s = healthy(setup(['CQ-1 CQ-2']))
    expect(s.soloist).toBe(0)
    expect(viewFor(s, 0).soloist).toBe(0)
    expect(viewFor(s, 1).soloist).toBeNull()
  })
  it('ranks a solo above a wedding', () => {
    const s = healthy(setup(['CQ-1 CQ-2']), { 0: { type: 'declare', reservation: 'wedding' }, 2: { type: 'declare', reservation: 'soloJacks' } })
    expect(s).toMatchObject({ game: 'soloJacks', soloist: 2, turn: 0, parties: ['kontra', 'kontra', 're', 'kontra'] })
  })
  it('offers poverty with three trumps and not with four', () => {
    const poor = 'D9-1 DK-1 DJ-1 SA-1 S10-1 SK-1 S9-1 CA-1 C10-1 CK-1 C9-1 HA-1'
    expect(reservationChoices(setup([poor]), 0)).toContain('poverty')
    expect(reservationChoices(setup([poor.replace('HA-1', 'D10-1')]), 0)).not.toContain('poverty')
    expect(reservationChoices(setup([poor], { poverty: false }), 0)).not.toContain('poverty')
  })
  it('runs a poverty exchange', () => {
    const poor = 'D9-1 DK-1 SA-1 S10-1 SK-1 S9-1 CA-1 C10-1 CK-1 C9-1 HA-1 HK-1'
    let s = healthy(setup([poor]), { 0: { type: 'declare', reservation: 'poverty' } })
    expect(s).toMatchObject({ phase: 'povertyGive', turn: 0 })
    expect(apply(s, 0, { type: 'give', cards: ['D9-1', 'SA-1', 'CA-1'] })).toEqual({ ok: false, error: 'ALL_TRUMPS' })
    s = must(s, 0, { type: 'give', cards: ['D9-1', 'DK-1', 'S9-1'] })
    s = must(s, 1, { type: 'takePoverty', accept: false })
    s = must(s, 2, { type: 'takePoverty', accept: true })
    expect(s.hands[2]).toHaveLength(15)
    s = must(s, 2, { type: 'give', cards: ['D9-1', 'S9-1', 'DK-1'] })
    expect(s).toMatchObject({ phase: 'playing', turn: 0, parties: ['re', 'kontra', 're', 'kontra'], poverty: { returnedTrumps: 2 } })
    expect(s.hands.map(h => h.length)).toEqual([12, 12, 12, 12])
  })
  it('deals again if nobody takes the poverty', () => {
    const poor = 'D9-1 SA-1 S10-1 SK-1 S9-1 CA-1 C10-1 CK-1 C9-1 HA-1 HK-1 H9-1'
    let s = healthy(setup([poor]), { 0: { type: 'declare', reservation: 'poverty' } })
    s = must(s, 0, { type: 'give', cards: ['D9-1', 'S9-1', 'C9-1'] })
    for (const i of [1, 2, 3]) s = must(s, i, { type: 'takePoverty', accept: false })
    expect(s).toMatchObject({ phase: 'reservations', round: 1, dealer: 3, notice: { code: 'poverty', seat: 0 } })
  })
})

describe('sides', () => {
  it('tells only the silent soloist that they are alone', () => {
    const s = healthy(setup(['CQ-1 CQ-2', '', '', '']))
    expect(sidesOf(viewFor(s, 0))).toEqual([null, 'against', 'against', 'against'])
    expect(sidesOf(viewFor(s, 1))).toEqual([null, null, null, null])
  })
  it('marks nobody while a wedding is open', () => {
    const s = healthy(setup(['CQ-1 CQ-2', '', '', '']), { 0: { type: 'declare', reservation: 'wedding' } })
    for (const seat of [0, 1, 2, 3]) expect(sidesOf(viewFor(s, seat))).toEqual([null, null, null, null])
  })
})

describe('wedding', () => {
  const wed: Record<number, DokoAction> = { 0: { type: 'declare', reservation: 'wedding' } }
  const trick = (s: DokoState, ids: string[]) => ids.reduce((st, id) => must(st, st.turn, { type: 'play', card: id }), s)
  it('finds the partner with the first trick that goes elsewhere', () => {
    let s = healthy(setup(['CQ-1 CQ-2 S9-1 S9-2', 'SK-1 SK-2', 'SA-1 SA-2', 'S10-1 S10-2']), wed)
    expect(announceRange(s, 0)).toBeNull()
    s = trick(s, ['S9-1', 'SK-1', 'SA-1', 'S10-1'])
    expect(s.wedding).toEqual({ seat: 0, partner: 2, clarifiedIn: 1 })
    expect(s.parties).toEqual(['re', 'kontra', 're', 'kontra'])
    expect(announceRange(s, 0)).toMatchObject({ min: 1, max: 5 })
  })
  it('becomes a solo after three own tricks, with later deadlines', () => {
    let s = healthy(setup(['CQ-1 CQ-2 H10-1 H10-2', 'D9-1 D9-2 DK-1', 'D10-1 D10-2 DK-2', 'DJ-1 DJ-2 HJ-1']), wed)
    s = trick(s, ['H10-1', 'D9-1', 'D10-1', 'DJ-1'])
    s = trick(s, ['H10-2', 'D9-2', 'D10-2', 'DJ-2'])
    expect(s.soloist).toBeNull()
    s = trick(s, ['CQ-1', 'DK-1', 'DK-2', 'HJ-1'])
    expect(s).toMatchObject({ soloist: 0, parties: ['re', 'kontra', 'kontra', 'kontra'] })
    expect(announceRange(s, 0)).toMatchObject({ min: 1, max: 5 })
  })
})

describe('announcements', () => {
  it('keeps deadlines, replies and skipped steps', () => {
    let s = healthy(setup(['CQ-1 S9-1 S9-2 C9-1', 'SK-1 SK-2 CK-1', 'CQ-2 SA-1 SA-2 CA-1', 'S10-1 S10-2 C10-1']))
    const play = (ids: string[]) => ids.forEach(id => (s = must(s, s.turn, { type: 'play', card: id })))
    play(['S9-1', 'SK-1', 'SA-1', 'S10-1'])
    expect(announceRange(s, 1)).toEqual({ min: 1, max: 5, left: 0 })
    play(['SA-2', 'S10-2', 'S9-2', 'SK-2'])
    // Ten cards left: too late for Re or Kontra …
    expect(announceRange(s, 1)).toBeNull()
    // … unless the other side has announced with eleven.
    s.announced.re = 1
    s.announcements.push({ seat: 0, party: 're', level: 1, late: false, trick: 1 })
    expect(announceRange(s, 1)).toEqual({ min: 1, max: 1, left: 0 })
    expect(announceRange(s, 2)).toEqual({ min: 2, max: 5, left: 0 })
    s = must(s, 1, { type: 'announce', level: 1 })
    expect(announceRange(s, 1)).toBeNull()
    expect(viewFor(s, 0).parties).toEqual(['re', 'kontra', null, null])
    // Each hand adds what it knows: a Re player has one partner, Kontra may face a silent solo.
    expect(sidesOf(viewFor(s, 0))).toEqual([null, 'against', null, null])
    expect(sidesOf(viewFor(s, 2))).toEqual(['with', 'against', null, 'against'])
    expect(sidesOf(viewFor(s, 3))).toEqual(['against', 'with', null, null])
  })
})

describe('special points', () => {
  /** Eleven tricks are already taken; seat 1 (Kontra) still holds ♣J, seat 2 (Re) the second ♣Q. */
  function lastTrick(o: Partial<DokoOptions> = {}): DokoState {
    let s = healthy(setup(['CQ-1 D9-1', 'CJ-1', 'CQ-2', 'D9-2'], o))
    const last = cards('D9-1 CJ-1 CQ-2 D9-2')
    const rest = dokoDeck(s.options).filter(c => !last.some(l => l.id === c.id))
    s.hands = last.map(c => [c])
    s.tricks = Array.from({ length: 11 }, (_, i) => {
      const plays = rest.slice(i * 4, i * 4 + 4).map((card, seat) => ({ seat, card }))
      return { plays, winner: 0, points: sumPoints(plays.map(p => p.card)) }
    })
    for (const id of ['D9-1', 'CJ-1', 'CQ-2', 'D9-2']) s = must(s, s.turn, { type: 'play', card: id })
    return s
  }
  it('counts a caught Charlie for the side that takes it, if the table plays it', () => {
    expect(lastTrick().history[0].items).toContainEqual({ code: 'charlieCaught', side: 're', points: 1 })
    expect(lastTrick({ charlieCaught: false }).history[0].items.map(i => i.code)).not.toContain('charlieCaught')
  })
})

describe('compulsory solos', () => {
  it('forces the owed solos in the last rounds', () => {
    const { state } = playSession('doppelkopf', 4, { ...DDV_OPTIONS, rounds: 5 }, 7)
    expect((state as DokoState).soloDone).toEqual([true, true, true, true])
    expect((state as DokoState).history).toHaveLength(5)
  })
})

describe('sessions played by bots', () => {
  it('counts what everyone did in a round', () => {
    for (let seed = 0; seed < 40; seed++) {
      playSession('doppelkopf', 4, { ...DEFAULT_OPTIONS, rounds: 4 }, seed, undefined, raw => {
        const s = raw as DokoState
        if (s.phase !== 'roundEnd' && s.phase !== 'gameOver') return
        const r = s.history[s.history.length - 1]
        const t = r.tally!
        const sum = (code: string) => t[code].reduce((a, b) => a + b, 0)
        expect(sum('points')).toBe(240)
        expect(sum('tricks')).toBe(12)
        expect(sum('foxCaught')).toBe(sum('foxLost'))
        expect(sum('said')).toBe(s.announcements.length)
        if (r.solo) return expect(sum('trumps') + sum('foxCaught') + sum('fat')).toBe(0)
        const items = (code: string) => r.items.filter(i => i.code === code).length
        expect([sum('foxCaught'), sum('fat'), sum('charlie'), sum('charlieCaught')]).toEqual(['fox', 'doppelkopf', 'charlie', 'charlieCaught'].map(items))
      })
    }
  })
  it('keeps cards, points and scores straight with every mix of options', () => {
    const random = randomFrom(99)
    const games = new Set<string>()
    for (let seed = 0; seed < 250; seed++) {
      const o = normalizeOptions({ ...randomOptions(DEFAULT_OPTIONS, random), rounds: 6 })
      const deck = dokoDeck(o)
      const { state } = playSession('doppelkopf', 4, o, seed, undefined, raw => {
        const s = raw as DokoState
        const all = [...s.hands.flat(), ...s.povertyCards, ...s.trick.map(p => p.card), ...s.tricks.flatMap(t => t.plays.map(p => p.card))]
        if (new Set(all.map(c => c.id)).size !== deck.length || all.length !== deck.length) throw new Error('cards lost')
      })
      const s = state as DokoState
      expect(s.scores.reduce((a, b) => a + b, 0)).toBe(0)
      for (const r of s.history) {
        games.add(r.solo && r.game === 'normal' ? 'silent' : r.game)
        expect(r.points.re + r.points.kontra).toBe(sumPoints(deck))
        expect(r.deltas.reduce((a, b) => a + b, 0)).toBe(0)
      }
    }
    expect(games.size).toBeGreaterThanOrEqual(6)
  })

  it('never shows a seat what it may not know', () => {
    const random = randomFrom(5)
    for (let seed = 0; seed < 25; seed++) {
      playSession('doppelkopf', 4, { ...randomOptions(DEFAULT_OPTIONS, random), rounds: 4 }, seed, undefined, raw => {
        const s = raw as DokoState
        for (let seat = 0; seat < 4; seat++) {
          const text = JSON.stringify(viewFor(s, seat))
          const hidden = [...s.hands.filter((_, i) => i !== seat).flat(), ...s.povertyCards]
          for (const c of hidden) if (text.includes(`"${c.id}"`)) throw new Error(`seat ${seat} sees ${c.id}`)
          expect(text).not.toContain('"rng"')
          expect(text).not.toContain('"reservations":')
        }
      })
    }
  })
})
