import { describe, expect, it } from 'vitest'
import { cardOf, type Card } from '../../core/cards'
import { randomFrom } from '../../core/rng'
import { legalCards, winningPlay } from '../../core/trick'
import { playSession, randomOptions } from '../../testing/simulate'
import { apply, createGame } from './engine'
import { BIDS, cleanDeclaration, DEFAULT_OPTIONS, evaluate, matadors, normalizeOptions, skatDeck, skatRules } from './rules'
import type { Contract, Declaration, SkatAction, SkatOptions, SkatState } from './types'
import { viewFor } from './view'

const cards = (codes: string): Card[] => codes.split(' ').filter(Boolean).map(cardOf)
const decl = (contract: Contract, d: Partial<Declaration> = {}): Declaration => ({ contract, hand: false, schneider: false, schwarz: false, ouvert: false, ...d })
const must = (s: SkatState, seat: number, a: SkatAction): SkatState => {
  const r = apply(s, seat, a)
  if (!r.ok) throw new Error(`${JSON.stringify(a)}: ${r.error}`)
  return r.state
}
/** Three seats, seat 0 forehand, 1 middlehand, 2 rearhand and dealer. */
function setup(o: Partial<SkatOptions> = {}, seats = 3, hands?: string[], skat?: string): SkatState {
  const s = createGame(seats, normalizeOptions({ ...DEFAULT_OPTIONS, ...o }), 3)
  s.dealer = seats - 1
  s.active = [0, 1, 2]
  s.auction = { bidder: 1, holder: 0, value: 0, asked: false, passed: [], said: [0, 0, 0], refused: [0, 0, 0] }
  s.turn = 1
  if (hands) {
    s.hands = hands.map(cards)
    s.skat = cards(skat!)
  } else {
    const all = [...s.hands.flat()]
    s.hands = [all.slice(0, 10), all.slice(10, 20), all.slice(20, 30), ...(seats === 4 ? [[]] : [])]
  }
  return s
}

describe('card order', () => {
  const win = (codes: string, c: Contract) => winningPlay(skatRules(c), cards(codes).map((card, seat) => ({ seat, card }))).seat
  it('follows each contract', () => {
    expect(win('HA DJ H10', 'hearts')).toBe(1)
    expect(win('S7 SA H7', 'hearts')).toBe(2)
    expect(win('HK HQ H10', 'spades')).toBe(2)
    expect(win('CJ SJ HA', 'grand')).toBe(0)
    expect(win('H10 HJ HQ', 'null')).toBe(2)
    expect(win('H7 SA DA', 'null')).toBe(0)
  })
  it('makes jacks follow trumps, not their suit', () => {
    const led = [{ seat: 0, card: cardOf('C9') }]
    expect(legalCards(skatRules('hearts'), cards('CJ C7 HA'), led).map(c => c.id)).toEqual(['C7'])
    expect(legalCards(skatRules('null'), cards('CJ C7 HA'), led).map(c => c.id)).toEqual(['CJ', 'C7'])
    expect(legalCards(skatRules('hearts'), cards('CJ HA S7'), [{ seat: 0, card: cardOf('SJ') }]).map(c => c.id)).toEqual(['CJ', 'HA'])
  })
})

describe('game values', () => {
  it('counts matadors with and without', () => {
    expect(matadors(cards('CJ SJ DJ'), 'grand')).toBe(2)
    expect(matadors(cards('HJ'), 'grand')).toBe(-2)
    expect(matadors(cards('CJ SJ HJ DJ HA H10 HQ'), 'hearts')).toBe(6)
    expect(matadors(cards('HA H10'), 'hearts')).toBe(-4)
    expect(matadors(cards('CJ SJ HJ DJ HA'), 'grand')).toBe(4)
  })
  it('has the official bidding ladder', () => {
    expect(BIDS.slice(0, 16)).toEqual([18, 20, 22, 23, 24, 27, 30, 33, 35, 36, 40, 44, 45, 46, 48, 50])
    expect(BIDS[BIDS.length - 1]).toBe(264)
  })
  const value = (c: Contract, hand: string, points: number, o: { bid?: number; d?: Partial<Declaration>; mine?: number; theirs?: number } = {}) =>
    evaluate({ declaration: decl(c, o.d), fullHand: cards(hand), bid: o.bid ?? 18, points, declarerTricks: o.mine ?? 5, opponentTricks: o.theirs ?? 5 })

  it('adds the steps', () => {
    expect(value('spades', 'CJ', 61)).toMatchObject({ won: true, value: 22 })
    expect(value('spades', 'CJ', 60)).toMatchObject({ won: false, value: 22 })
    expect(value('spades', 'CJ', 90)).toMatchObject({ won: true, value: 33 })
    expect(value('spades', 'CJ', 30)).toMatchObject({ won: false, value: 33 })
    expect(value('grand', 'CJ SJ', 70, { d: { hand: true } })).toMatchObject({ won: true, value: 96 })
    // Four matadors, game, Hand, Schneider, announced, Schwarz, announced, Ouvert.
    expect(value('grand', 'CJ SJ HJ DJ', 120, { mine: 10, theirs: 0, d: { hand: true, schneider: true, schwarz: true, ouvert: true } })).toMatchObject({ won: true, value: 264 })
  })
  it('loses a missed announcement at the announced level', () => {
    expect(value('clubs', 'CJ', 80, { d: { hand: true, schneider: true } })).toMatchObject({ won: false, value: 60 })
  })
  it('detects overbidding', () => {
    // Without two, hearts: 30. Bid 33 → next multiple of 10.
    expect(value('hearts', 'HJ', 80, { bid: 33 })).toMatchObject({ won: false, overbid: true, value: 40 })
    // Schneider lifts the value over the bid.
    expect(value('hearts', 'HJ', 90, { bid: 33 })).toMatchObject({ won: true, overbid: false, value: 40 })
  })
  it('knows the four Null values', () => {
    const n = (d: Partial<Declaration>) => value('null', '', 0, { mine: 0, d }).value
    expect([n({}), n({ hand: true }), n({ ouvert: true }), n({ hand: true, ouvert: true })]).toEqual([23, 35, 46, 59])
    expect(value('null', '', 0, { mine: 1 }).won).toBe(false)
  })
  it('checks declarations', () => {
    expect(cleanDeclaration({ contract: 'null' }, false, 24)).toBeNull()
    expect(cleanDeclaration({ contract: 'null', ouvert: true }, false, 24)).toMatchObject({ ouvert: true })
    expect(cleanDeclaration({ contract: 'clubs', schneider: true }, false, 18)).toBeNull()
    expect(cleanDeclaration({ contract: 'clubs', ouvert: true }, true, 18)).toEqual(decl('clubs', { hand: true, schneider: true, schwarz: true, ouvert: true }))
    expect(cleanDeclaration({ contract: 'toString' }, true, 18)).toBeNull()
  })
})

describe('bidding', () => {
  it('runs middlehand against forehand, then rearhand', () => {
    let s = setup()
    expect(apply(s, 0, { type: 'bid', value: 18 }).ok).toBe(false)
    s = must(s, 1, { type: 'bid', value: 18 })
    s = must(s, 0, { type: 'hold' })
    s = must(s, 1, { type: 'bid', value: 20 })
    s = must(s, 0, { type: 'pass' })
    expect(s.auction).toMatchObject({ bidder: 2, holder: 1, value: 20 })
    expect(apply(s, 2, { type: 'bid', value: 20 })).toEqual({ ok: false, error: 'BAD_BID' })
    s = must(s, 2, { type: 'pass' })
    expect(s).toMatchObject({ phase: 'skat', declarer: 1 })
  })
  it('lets forehand play at 18 after two passes', () => {
    let s = setup()
    s = must(s, 1, { type: 'pass' })
    s = must(s, 2, { type: 'pass' })
    expect(viewFor(s, 0).bids).toEqual([18])
    expect(must(s, 0, { type: 'bid', value: 18 })).toMatchObject({ phase: 'skat', declarer: 0, auction: { value: 18 } })
    expect(must(s, 0, { type: 'pass' })).toMatchObject({ phase: 'bidding', dealer: 0, round: 1, notice: { code: 'allPassed' } })
  })
  it('goes to Ramsch if the option is on', () => {
    let s = setup({ ramsch: true })
    for (const i of [1, 2, 0]) s = must(s, i, { type: 'pass' })
    expect(s).toMatchObject({ phase: 'playing', turn: 0, ramsch: { passes: 0 } })
  })
})

describe('playing', () => {
  const hands = ['CJ SJ HJ DJ CA C10 CK CQ C9 C8', 'SA S10 SK SQ S9 HA H10 HK HQ H9', 'DA D10 DK DQ D9 D8 D7 S8 H8 C7']
  it('scores a game, its Kontra and Seeger-Fabian', () => {
    let s = setup({ kontra: true, seegerFabian: true }, 3, hands, 'S7 H7')
    s = must(s, 1, { type: 'pass' })
    s = must(s, 2, { type: 'pass' })
    s = must(s, 0, { type: 'bid', value: 18 })
    s = must(s, 0, { type: 'declare', declaration: decl('clubs'), discard: [] })
    expect(viewFor(s, 0).canKontra).toBe(false)
    s = must(s, 1, { type: 'kontra' })
    expect(viewFor(s, 0).canRe).toBe(true)
    s = must(s, 0, { type: 're' })
    while (s.phase === 'playing') s = must(s, s.turn, { type: 'play', card: viewFor(s, s.turn).legal[0] })
    // With 8 (♣7 missing after ♣8 … the row is J J J J A 10 K Q 9 8): 10 + game + Hand + Schneider + Schwarz = 14 × 12.
    expect(s.history[0]).toMatchObject({ won: true, matadors: 10, value: 168, factor: 4, deltas: [722, 0, 0] })
  })
  it('ends a Null as soon as the declarer takes a trick', () => {
    let s = setup({}, 3, hands, 'S7 H7')
    s = must(s, 1, { type: 'pass' })
    s = must(s, 2, { type: 'pass' })
    s = must(s, 0, { type: 'bid', value: 18 })
    s = must(s, 0, { type: 'declare', declaration: decl('null'), discard: [] })
    s = must(s, 0, { type: 'play', card: 'CA' })
    s = must(s, 1, { type: 'play', card: 'SA' })
    s = must(s, 2, { type: 'play', card: 'C7' })
    expect(s).toMatchObject({ phase: 'roundEnd', scores: [-70, 0, 0] })
  })
  it('shows an Ouvert hand to everyone', () => {
    let s = setup({}, 3, hands, 'S7 H7')
    s = must(s, 1, { type: 'pass' })
    s = must(s, 2, { type: 'pass' })
    s = must(s, 0, { type: 'bid', value: 18 })
    s = must(s, 0, { type: 'takeSkat' })
    s = must(s, 0, { type: 'declare', declaration: decl('null', { ouvert: true }), discard: ['S7', 'H7'] })
    expect(viewFor(s, 1).openHand).toHaveLength(10)
    expect(viewFor(s, 1).skat).toBeNull()
    expect(viewFor(s, 0).skat).toHaveLength(2)
  })
})

describe('sessions played by bots', () => {
  it('counts what everyone did in a round', () => {
    for (let seed = 0; seed < 20; seed++) {
      const seats = 3 + (seed % 2)
      playSession('skat', seats, { ...DEFAULT_OPTIONS, kontra: true, ramsch: true, rounds: 4 }, seed, undefined, raw => {
        const s = raw as SkatState
        if (s.phase !== 'roundEnd' && s.phase !== 'gameOver') return
        const t = s.history[s.history.length - 1].tally!
        const sum = (code: string) => t[code].reduce((a, b) => a + b, 0)
        expect(sum('jacks') + s.skat.filter(c => c.rank === 'J').length).toBe(4)
        expect(sum('played')).toBe(3)
        expect(sum('kontra')).toBe(s.kontra ? 1 : 0)
        if (s.declarer !== null) expect([t.passed[s.declarer], t.outbid[s.declarer]]).toEqual([0, 0])
      })
    }
  })
  it('keeps cards and points straight with every mix of options', () => {
    const random = randomFrom(11)
    const kinds = new Set<string>()
    for (let seed = 0; seed < 300; seed++) {
      const seats = seed % 2 ? 3 : 4
      const { state } = playSession('skat', seats, { ...randomOptions(DEFAULT_OPTIONS, random), rounds: 9 }, seed, undefined, raw => {
        const s = raw as SkatState
        const all = [...s.hands.flat(), ...s.skat, ...s.trick.map(p => p.card), ...s.tricks.flatMap(t => t.plays.map(p => p.card))]
        if (all.length !== 32 || new Set(all.map(c => c.id)).size !== 32) throw new Error('cards lost')
      })
      for (const r of (state as SkatState).history) {
        kinds.add(r.declaration?.contract ?? r.kind)
        if (r.declaration?.contract !== 'null') expect(r.points.reduce((a, b) => a + b, 0)).toBe(120)
      }
    }
    expect([...kinds].sort()).toEqual(['clubs', 'diamonds', 'grand', 'hearts', 'null', 'ramsch', 'spades'])
  })
  it('never shows a seat what it may not know', () => {
    const random = randomFrom(3)
    for (let seed = 0; seed < 25; seed++) {
      playSession('skat', seed % 2 ? 3 : 4, { ...randomOptions(DEFAULT_OPTIONS, random), rounds: 4 }, seed, undefined, raw => {
        const s = raw as SkatState
        if (s.phase === 'roundEnd' || s.phase === 'gameOver') return
        for (let seat = 0; seat < s.hands.length; seat++) {
          const text = JSON.stringify({ ...viewFor(s, seat), history: [] })
          if (viewFor(s, seat).leftover !== null) throw new Error('the hands are open too early')
          const knowsSkat = seat === s.declarer && s.declaration && !s.declaration.hand
          const hidden = [...s.hands.flatMap((h, i) => (i === seat || (s.declaration?.ouvert && i === s.declarer) ? [] : h)), ...(knowsSkat ? [] : s.skat)]
          for (const c of hidden) if (text.includes(`"${c.id}"`)) throw new Error(`seat ${seat} sees ${c.id} in ${s.phase}`)
          if (text.includes('"rng"') || text.includes('"fullHand"')) throw new Error('secret field')
        }
      })
    }
  })
  it('uses a full deck', () => expect(skatDeck()).toHaveLength(32))
})
