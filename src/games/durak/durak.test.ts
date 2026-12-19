import { describe, expect, it } from 'vitest'
import { cardOf, type Card } from '../../core/cards'
import { randomFrom } from '../../core/rng'
import { playSession, randomOptions } from '../../testing/simulate'
import { act, apply, attackCards, createGame, passOnCards, seatsToAct } from './engine'
import { canBeat, DEFAULT_OPTIONS, durakDeck, normalizeOptions } from './rules'
import type { DurakAction, DurakOptions, DurakState } from './types'
import { viewFor } from './view'

const cards = (codes: string): Card[] => codes.split(' ').filter(Boolean).map(cardOf)
/** Fixed hands, hearts trump, seat 0 attacks seat 1. The stock is drawn from its end. */
function setup(hands: string[], stock: string, o: Partial<DurakOptions> = {}): DurakState {
  const s = createGame(hands.length, normalizeOptions({ ...DEFAULT_OPTIONS, ...o }, hands.length), 1)
  s.hands = hands.map(cards)
  s.stock = cards(stock)
  s.trumpCard = s.stock[0] ?? cardOf('H6')
  s.trump = 'hearts'
  s.known = hands.map(() => [])
  s.attacker = 0
  s.defender = 1
  s.limit = Math.min(6, s.hands[1].length)
  return s
}
const run = (s: DurakState, ...moves: [number, DurakAction][]): DurakState => {
  for (const [seat, a] of moves) {
    const r = apply(s, seat, a)
    if (!r.ok) throw new Error(`${seat} ${JSON.stringify(a)}: ${r.error}`)
    s = r.state
  }
  return s
}
const ids = (cs: readonly Card[]) => cs.map(c => c.id)

describe('beating', () => {
  it('needs a higher card of the suit or a trump', () => {
    const b = (d: string, a: string) => canBeat(cardOf(d), cardOf(a), 'hearts')
    expect([b('S9', 'S8'), b('S8', 'S9'), b('CA', 'S6'), b('H6', 'SA'), b('H6', 'H7'), b('H8', 'H7'), b('SA', 'H6')]).toEqual([true, false, false, true, false, true, false])
  })
})

describe('a bout', () => {
  it('passes the attack on to the defender when everything is beaten, and refills in order', () => {
    const s = run(setup(['S6 C9', 'S7 D9 D10 DJ DQ DK', 'C10 CJ CQ CK CA SA'], 'H6 D6 D7 D8 C6 C7'), [0, { type: 'attack', card: 'S6' }], [1, { type: 'defend', card: 'S7', target: 'S6' }])
    // Nobody can add a 6 or 7, so the bout is over. Seat 0 refills to six, then nothing is left for seat 1 but the trump.
    expect(s).toMatchObject({ attacker: 1, defender: 2, table: [] })
    expect(ids(s.hands[0])).toEqual(['C9', 'C7', 'C6', 'D8', 'D7', 'D6'])
    expect(ids(s.hands[1])).toContain('H6')
    expect(ids(s.discard)).toEqual(['S6', 'S7'])
    expect(ids(s.known[1])).toEqual(['H6'])
  })
  it('lets others add matching ranks, also while the defender takes', () => {
    let s = run(setup(['S6 C6', 'S7 D9 D10', 'D7 D6 CA'], ''), [0, { type: 'attack', card: 'S6' }])
    expect(ids(attackCards(s, 2))).toEqual(['D6'])
    s = run(s, [1, { type: 'defend', card: 'S7', target: 'S6' }])
    expect(ids(attackCards(s, 2))).toEqual(['D7', 'D6'])
    expect(seatsToAct(s)).toEqual([0, 2])
    s = run(s, [2, { type: 'attack', card: 'D7' }], [1, { type: 'take' }])
    expect(seatsToAct(s)).toEqual([0, 2])
    s = run(s, [0, { type: 'attack', card: 'C6' }])
    // Three attack cards against three cards held: the limit. Seat 1 picks all up and is skipped.
    expect(s.hands[1]).toHaveLength(6)
    expect(s.out).toEqual([0])
    expect(s).toMatchObject({ attacker: 2, defender: 1, lastBout: { taken: true } })
    expect(s.known[1]).toHaveLength(4)
  })
  it('restricts throwing in to the neighbours', () => {
    const hands = ['S6 C9', 'S7 D9 D10', 'D8 CA', 'D6 CK']
    const added = (o: Partial<DurakOptions>) => attackCards(run(setup(hands, '', o), [0, { type: 'attack', card: 'S6' }]), 3)
    expect(ids(added({}))).toEqual(['D6'])
    expect(added({ neighbours: true })).toEqual([])
  })
  it('caps the first attack at five cards if asked', () => {
    const s = createGame(3, normalizeOptions({ firstFive: true }, 3), 5)
    expect(s.limit).toBe(5)
  })
})

describe('passing on', () => {
  it('moves the attack to the next player', () => {
    const base = setup(['S6 C9', 'D6 D9 D10', 'S9 CA SK'], '', { passing: true })
    let s = run(base, [0, { type: 'attack', card: 'S6' }])
    expect(ids(passOnCards(s, 1))).toEqual(['D6'])
    s = run(s, [1, { type: 'passOn', card: 'D6' }])
    expect(s).toMatchObject({ attacker: 1, defender: 2 })
    expect(s.table).toHaveLength(2)
  })
  it('is impossible once a card was beaten or the next hand is too small', () => {
    const s = run(setup(['S6 C6', 'S7 D6 D10', 'S9'], '', { passing: true }), [0, { type: 'attack', card: 'S6' }])
    expect(passOnCards(s, 1)).toEqual([])
    const t = run(setup(['S6 C6', 'S7 D6 D10', 'S9 CA SK'], '', { passing: true }), [0, { type: 'attack', card: 'S6' }], [1, { type: 'defend', card: 'S7', target: 'S6' }], [0, { type: 'attack', card: 'C6' }])
    expect(passOnCards(t, 1)).toEqual([])
  })
})

describe('the end', () => {
  it('names the Durak, or nobody on a draw', () => {
    expect(run(setup(['S6', 'S7 D9'], ''), [0, { type: 'attack', card: 'S6' }], [1, { type: 'defend', card: 'S7', target: 'S6' }]).history[0]).toMatchObject({ durak: 1, deltas: [0, -1] })
    expect(run(setup(['S6', 'S7'], ''), [0, { type: 'attack', card: 'S6' }], [1, { type: 'defend', card: 'S7', target: 'S6' }]).history[0]).toMatchObject({ durak: null, deltas: [0, 0] })
  })
  it('lets the Durak defend first if asked', () => {
    const s = setup(['S6', 'S7 D9', 'DA'], '', { durakDefends: true })
    s.history.push({ round: 1, deltas: [], totals: [], durak: 2, order: [] })
    s.phase = 'roundEnd'
    for (const i of [0, 1, 2]) expect(act(s, i, { type: 'ready' })).toBeNull()
    expect(s).toMatchObject({ attacker: 1, defender: 2, round: 2 })
  })
})

describe('sessions played by bots', () => {
  it('keeps all cards in play with every mix of options and seats', () => {
    const random = randomFrom(21)
    let draws = 0
    for (let seed = 0; seed < 400; seed++) {
      const seats = 2 + (seed % 5)
      const raw = { ...randomOptions(DEFAULT_OPTIONS, random), deck: [24, 36, 52][seed % 3], rounds: 4 }
      const size = normalizeOptions(raw, seats).deck
      const { state } = playSession('durak', seats, raw, seed, undefined, x => {
        const s = x as DurakState
        const all = [...s.hands.flat(), ...s.stock, ...s.discard, ...s.table.flatMap(p => (p.defense ? [p.attack, p.defense] : [p.attack]))]
        if (all.length !== size || new Set(all.map(c => c.id)).size !== size) throw new Error(`cards lost (${all.length})`)
        if (s.table.length > s.limit) throw new Error('too many attack cards')
        for (let i = 0; i < seats; i++) for (const k of s.known[i]) if (!s.hands[i].some(c => c.id === k.id)) throw new Error('wrong knowledge')
      })
      draws += (state as DurakState).history.filter(r => r.durak === null).length
    }
    expect(draws).toBeGreaterThan(0)
  })
  it('never shows a seat what it may not know', () => {
    const random = randomFrom(8)
    for (let seed = 0; seed < 30; seed++) {
      playSession('durak', 2 + (seed % 5), { ...randomOptions(DEFAULT_OPTIONS, random), rounds: 2 }, seed, undefined, x => {
        const s = x as DurakState
        for (let seat = 0; seat < s.hands.length; seat++) {
          const text = JSON.stringify(viewFor(s, seat))
          const open = new Set([...s.known.flat().map(c => c.id), s.trumpCard.id])
          const hidden = [...s.stock, ...s.hands.filter((_, i) => i !== seat).flat()].filter(c => !open.has(c.id))
          for (const c of hidden) if (text.includes(`"${c.id}"`)) throw new Error(`seat ${seat} sees ${c.id}`)
          if (text.includes('"rng"') || text.includes('"stock"') || text.includes('"passed"')) throw new Error('secret field')
        }
      })
    }
  })
  it('uses the right deck sizes', () => {
    expect([24, 36, 52].map(n => durakDeck(n as 24).length)).toEqual([24, 36, 52])
    expect(normalizeOptions({ deck: 24 }, 5).deck).toBe(36)
  })
})
