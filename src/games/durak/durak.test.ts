import { describe, expect, it } from 'vitest'
import { cardOf, type Card } from '../../core/cards'
import { randomFrom } from '../../core/rng'
import { playSession, randomOptions } from '../../testing/simulate'
import { chooseBotAction } from './bot'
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

describe('bluffing', () => {
  const on = { bluffing: true }
  const attack = (seat: number, card: string): [number, DurakAction] => [seat, { type: 'attack', card }]
  const call = (seat: number, card: string): [number, DurakAction] => [seat, { type: 'call', card }]
  const refused = (s: DurakState, [seat, a]: [number, DurakAction]) => {
    const r = apply(s, seat, a)
    return r.ok ? null : r.error
  }
  const table = (s: DurakState) => s.table.map(p => p.attack.id)

  it('is refused unless the option is on', () => {
    expect(refused(run(setup(['S6 C9', 'S7 D9 D10', 'D8 CA'], ''), attack(0, 'S6')), attack(2, 'D8'))).toBe('CANNOT_ADD')
  })
  it('gives a caught card back and allows no second bluff before the next deal', () => {
    let s = run(setup(['S6 C9 C10', 'S7 D9 D10', 'D8 D6 CA'], '', on), attack(0, 'S6'), attack(2, 'D8'))
    expect(table(s)).toEqual(['S6', 'D8'])
    expect(refused(s, call(2, 'D8'))).toBe('CANNOT_CALL')
    expect(refused(s, call(1, 'S6'))).toBe('CANNOT_CALL')
    s = run(s, call(0, 'D8'))
    expect(table(s)).toEqual(['S6'])
    expect(ids(s.hands[2])).toContain('D8')
    expect(ids(s.known[2])).toEqual(['D8'])
    expect(s.calls).toMatchObject([{ caller: 0, by: 2, card: { id: 'D8' }, right: true }])
    expect(refused(s, attack(2, 'CA'))).toBe('CANNOT_ADD')
    // Proper cards are still fine, and so are the bluffs of others.
    s = run(s, attack(2, 'D6'), attack(0, 'C9'), [1, { type: 'take' }])
    expect(s.bouts).toBe(1)
    expect(s.caught).toEqual([false, false, true])
    s.phase = 'roundEnd'
    for (const i of [0, 1, 2]) act(s, i, { type: 'ready' })
    expect(s.caught).toEqual([false, false, false])
  })
  it('silences a wrong caller for this attack only', () => {
    let s = run(setup(['S6 C9 C10', 'S7 D9 D10', 'D8 D6 CA'], '', on), attack(0, 'S6'), attack(2, 'D6'), call(1, 'D6'))
    expect(table(s)).toEqual(['S6', 'D6'])
    expect(s.calls).toMatchObject([{ caller: 1, by: 2, right: false }])
    s = run(s, attack(2, 'D8'))
    expect(refused(s, call(1, 'D8'))).toBe('CANNOT_CALL')
    s = run(s, [1, { type: 'take' }])
    expect(s).toMatchObject({ bouts: 1, wrongCall: [false, false, false] })
  })
  it('works once the card is beaten', () => {
    const s = run(setup(['S6 C9 C10', 'S7 D9 D10', 'D8 CK CA'], '', on), attack(0, 'S6'), attack(2, 'D8'), [1, { type: 'defend', card: 'D9', target: 'D8' }])
    expect(refused(s, call(0, 'D8'))).toBe('CANNOT_CALL')
  })
  it('judges a card by the moment it was played', () => {
    // The 8 only fits after the defender has beaten the 6 with one.
    const s = run(setup(['S6 C9 C10', 'S8 D9 D10', 'D8 CK CA'], '', on), attack(0, 'S6'), attack(2, 'D8'), [1, { type: 'defend', card: 'S8', target: 'S6' }], call(0, 'D8'))
    expect(table(s)).toEqual(['S6'])
  })
  it('leaves cards that others added because of the bluff, but they can be called too', () => {
    const s = run(setup(['S6 C8 C10', 'S7 D9 D10', 'D8 CK CA'], '', on), attack(0, 'S6'), attack(2, 'D8'), attack(0, 'C8'), call(1, 'D8'))
    expect(table(s)).toEqual(['S6', 'C8'])
    const both = run(s, call(1, 'C8'))
    expect(table(both)).toEqual(['S6'])
    expect(both.caught).toEqual([true, false, true])
  })
  it('counts a second card on an open bluff as a bluff, called first or last', () => {
    const s = run(setup(['S6 C8 C10', 'S7 D9 D10 DJ', 'D8 H8 CA'], '', on), attack(0, 'S6'), attack(2, 'D8'), attack(0, 'C8'))
    // Nobody is warned: the app treats the second 8 like any card that fits.
    expect(viewFor(s, 2)).toMatchObject({ canAttack: ['H8'] })
    const last = run(s, call(1, 'C8'))
    expect(table(last)).toEqual(['S6', 'D8'])
    expect(last.calls).toMatchObject([{ by: 0, right: true }])
    expect(run(last, call(1, 'D8')).caught).toEqual([true, false, true])
    expect(run(s, call(1, 'D8'), call(2, 'C8')).calls.map(c => c.right)).toEqual([true, true])
  })
  it('keeps a card that went back in hand while its rank only rests on a bluff', () => {
    const start = run(setup(['S6 C8 C10', 'S7 D9 D10 DJ', 'D8 H8 CA'], '', on), attack(0, 'S6'), attack(2, 'D8'), attack(0, 'C8'))
    const s = run(start, call(1, 'C8'))
    expect(s.calls).toMatchObject([{ by: 0, right: true, resting: true }])
    expect(refused(s, attack(0, 'C8'))).toBe('CANNOT_ADD')
    expect(viewFor(s, 0)).toMatchObject({ canAttack: [], canBluff: [] })
    // Its owner may add it again as soon as an 8 lies there by right.
    const beaten = run(s, [1, { type: 'defend', card: 'D9', target: 'D8' }], attack(0, 'C8'), call(1, 'C8'))
    expect(beaten.calls[1]).toMatchObject({ right: false, resting: false })
    // The first bluff rested on nothing.
    expect(run(start, call(1, 'D8')).calls).toMatchObject([{ by: 2, right: true, resting: false }])
    // The next attack starts afresh.
    expect(run(s, [1, { type: 'take' }], [2, { type: 'done' }])).toMatchObject({ bouts: 1, returned: [], resting: [] })
  })
  it('accepts the rank of a bluff once that is beaten', () => {
    const s = run(setup(['S6 C8 C10', 'S7 D9 D10', 'D8 CK CA'], '', on), attack(0, 'S6'), attack(2, 'D8'), [1, { type: 'defend', card: 'D9', target: 'D8' }], attack(0, 'C8'), call(1, 'C8'))
    expect(s.calls).toMatchObject([{ caller: 1, right: false }])
  })
  it('lets bots spot both cards, and never a proper one', () => {
    const s = run(setup(['S6 C8 C10', 'S7 D9 D10 DJ', 'D8 H6 CA'], '', on), attack(0, 'S6'), attack(2, 'D8'), attack(0, 'C8'), attack(2, 'H6'))
    const said = Array.from({ length: 60 }, (_, i) => chooseBotAction(viewFor(s, 1), 'sharp', randomFrom(i))).flatMap(a => (a?.type === 'call' ? [a.card] : []))
    expect(said.length).toBeGreaterThan(30)
    expect(said).not.toContain('H6')
  })
  it('lets players bluff who are not next to the defender', () => {
    const s = run(setup(['S6 C9', 'S7 D9 D10', 'D8 CA', 'D6 CK'], '', { ...on, neighbours: true }), attack(0, 'S6'), attack(3, 'D6'))
    expect(run(s, call(1, 'D6')).caught).toEqual([false, false, false, true])
  })
  it('asks someone picking up about every card added after that', () => {
    let s = run(setup(['S6 C9 C10', 'S7 D9 D10', 'D8 CK CA'], '', on), attack(0, 'S6'), [1, { type: 'take' }])
    expect(seatsToAct(s)).toEqual([0, 2])
    s = run(s, attack(2, 'D8'), [0, { type: 'done' }], [2, { type: 'done' }])
    expect(seatsToAct(s)).toEqual([1])
    expect(run(s, [1, { type: 'done' }]).hands[1]).toHaveLength(5)
    const caught = run(s, call(1, 'D8'))
    expect(table(caught)).toEqual(['S6'])
    expect(seatsToAct(caught)).toEqual([0])
  })
  it('can be passed on and then called by the new defender', () => {
    const s = run(setup(['S6 C9', 'D6 D9 D10', 'S9 CA SK DK', 'D8 CK'], '', { ...on, passing: true }), attack(0, 'S6'), attack(3, 'D8'))
    expect(ids(passOnCards(s, 1))).toEqual(['D6'])
    expect(table(run(s, [1, { type: 'passOn', card: 'D6' }], call(2, 'D8')))).toEqual(['S6', 'D6'])
  })
  it('never tells anyone that a card is a bluff', () => {
    // The same play, proper once and a bluff once: the others may do the same in both.
    const after = (card: string) => run(setup(['S6 C9 C10', 'S7 D9 D10', 'D6 D8 CA'], '', on), attack(0, 'S6'), attack(2, card))
    for (const seat of [0, 1]) {
      const [proper, bluff] = ['D6', 'D8'].map(card => viewFor(after(card), seat))
      expect(proper.canCall).toEqual(['D6'])
      expect(bluff.canCall).toEqual(['D8'])
      const same = ({ handCounts, caught, calls, canTake, canDone }: typeof bluff) => ({ handCounts, caught, calls, canTake, canDone })
      expect(same(bluff)).toEqual(same(proper))
      expect(Object.keys(bluff)).toEqual(Object.keys(proper))
      expect(JSON.stringify(bluff)).not.toContain('"bluffs"')
    }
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
    const right = new Set<string>()
    const wrong = new Set<string>()
    for (let seed = 0; seed < 400; seed++) {
      const seats = 2 + (seed % 5)
      const raw = { ...randomOptions(DEFAULT_OPTIONS, random), deck: [24, 36, 52][seed % 3], rounds: 4 }
      const size = normalizeOptions(raw, seats).deck
      const { state } = playSession('durak', seats, raw, seed, undefined, x => {
        const s = x as DurakState
        const all = [...s.hands.flat(), ...s.stock, ...s.discard, ...s.table.flatMap(p => (p.defense ? [p.attack, p.defense] : [p.attack]))]
        if (all.length !== size || new Set(all.map(c => c.id)).size !== size) throw new Error(`cards lost (${all.length})`)
        const last = s.calls[s.calls.length - 1]
        if (last) (last.right ? right : wrong).add(`${seed}/${s.round}/${s.calls.length}`)
        if (s.table.length > s.limit) throw new Error('too many attack cards')
        // A caught card may come back once its rank fits, but it is a bluff only once per attack.
        if (new Set(s.returned).size !== s.returned.length) throw new Error('the same card caught twice in one attack')
        for (let i = 0; i < seats; i++) for (const k of s.known[i]) if (!s.hands[i].some(c => c.id === k.id)) throw new Error('wrong knowledge')
      })
      draws += (state as DurakState).history.filter(r => r.durak === null).length
    }
    expect(draws).toBeGreaterThan(0)
    expect(right.size).toBeGreaterThan(0)
    // Bots only call what cannot be proper.
    expect(wrong.size).toBe(0)
  })
  it('never shows a seat what it may not know', () => {
    const random = randomFrom(8)
    for (let seed = 0; seed < 30; seed++) {
      playSession('durak', 2 + (seed % 5), { ...randomOptions(DEFAULT_OPTIONS, random), rounds: 2 }, seed, undefined, x => {
        const s = x as DurakState
        // Once a round is over its cards are open.
        if (s.phase !== 'playing') return
        for (let seat = 0; seat < s.hands.length; seat++) {
          const view = viewFor(s, seat)
          if (view.log !== null) throw new Error('the bouts are open too early')
          const text = JSON.stringify(view)
          const open = new Set([...s.known.flat().map(c => c.id), s.trumpCard.id])
          const hidden = [...s.stock, ...s.hands.filter((_, i) => i !== seat).flat()].filter(c => !open.has(c.id))
          for (const c of hidden) if (text.includes(`"${c.id}"`)) throw new Error(`seat ${seat} sees ${c.id}`)
          if (text.includes('"rng"') || text.includes('"stock"') || text.includes('"passed"') || text.includes('"bluffs"') || text.includes('"wrongCall"') || !text.includes('"unnoticed":null')) throw new Error('secret field')
        }
      })
    }
  })
  it('counts what everyone did in a round', () => {
    for (let seed = 0; seed < 60; seed++) {
      const seats = 2 + (seed % 5)
      const unnoticed: number[] = []
      const { state } = playSession('durak', seats, { ...DEFAULT_OPTIONS, bluffing: true, passing: true, rounds: 3 }, seed, undefined, x => {
        const s = x as DurakState
        const told = s.hands.map((_, i) => viewFor(s, i).unnoticed)
        if (s.phase !== 'gameOver') {
          for (const n of told) expect(n).toBeNull()
        } else unnoticed.push(...told[0]!)
        if (s.phase === 'playing') return
        const tally = s.history[s.history.length - 1].tally!
        const sum = (code: string) => tally[code].reduce((a, b) => a + b, 0)
        const all = s.log!.flatMap(b => b.pairs)
        expect(sum('beaten')).toBe(all.filter(p => p.defense).length)
        expect(sum('added')).toBe(all.length - s.log!.length)
        expect(sum('picked') + s.discard.length).toBe(all.length + sum('beaten'))
        expect(sum('right')).toBe(sum('caught'))
        expect(sum('right') + sum('wrong')).toBe(s.calls.length)
        tally.pile.forEach((n, i) => expect(n).toBeLessThanOrEqual(tally.picked[i]))
        tally.ruffed.forEach((n, i) => expect(n).toBeLessThanOrEqual(tally.beaten[i]))
      })
      expect(unnoticed).toHaveLength(seats)
      expect((state as DurakState).history).toHaveLength(3)
    }
  })
  it('counts a bluff nobody called, and not one that was', () => {
    const start = setup(['S6 D8 C10', 'S7 D9 D10', 'H6 H7 CA'], 'C9 C7', { bluffing: true })
    const bluffed = run(start, [0, { type: 'attack', card: 'S6' }], [1, { type: 'defend', card: 'S7', target: 'S6' }], [0, { type: 'attack', card: 'D8' }])
    const beaten = run(bluffed, [1, { type: 'defend', card: 'D9', target: 'D8' }])
    let done = beaten
    for (let i = 0; done.bouts === 0 && i < 6; i++) for (const s of seatsToAct(done)) done = apply(done, s, { type: 'done' }).ok ? run(done, [s, { type: 'done' }]) : done
    expect(done).toMatchObject({ bouts: 1, unnoticed: [1, 0, 0] })
    expect(run(bluffed, [2, { type: 'call', card: 'D8' }]).calls).toHaveLength(1)
    expect(viewFor(done, 1).unnoticed).toBeNull()
  })
  it('uses the right deck sizes', () => {
    expect([24, 36, 52].map(n => durakDeck(n as 24).length)).toEqual([24, 36, 52])
    expect(normalizeOptions({ deck: 24 }, 5).deck).toBe(36)
  })
})
