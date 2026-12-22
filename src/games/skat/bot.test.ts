import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Card } from '../../core/cards'
import type { BotLevel } from '../../core/game'
import { randomFrom } from '../../core/rng'
import { playSession } from '../../testing/simulate'
import { chooseBotAction, THINKING } from './bot'
import { apply, createGame } from './engine'
import { DEFAULT_OPTIONS, skatDeck } from './rules'
import type { SkatAction, SkatState } from './types'
import { viewFor } from './view'

const saved = { ...THINKING }
// A fixed amount of thought, so results do not depend on the speed of the machine.
beforeAll(() => Object.assign(THINKING, { ms: Infinity, samples: 20 }))
afterAll(() => Object.assign(THINKING, saved))

const cards = (codes: string): Card[] => codes.split(' ').map(id => skatDeck().find(c => c.id === id)!)

/** Seat 0 is forehand with these cards; the others share the rest. */
function dealt(hand: string, skat: string): SkatState {
  const s = createGame(3, DEFAULT_OPTIONS, 3)
  const mine = cards(hand)
  const away = cards(skat)
  const rest = skatDeck().filter(c => ![...mine, ...away].some(o => o.id === c.id))
  s.dealer = 2
  s.active = [0, 1, 2]
  s.auction = { bidder: 1, holder: 0, value: 0, asked: false, passed: [], said: [0, 0, 0], refused: [0, 0, 0] }
  s.turn = 1
  s.hands = [mine, rest.filter((_, i) => i % 2 === 0), rest.filter((_, i) => i % 2 === 1)]
  s.skat = away
  return s
}

const must = (s: SkatState, a: SkatAction): SkatState => {
  const r = apply(s, s.turn, a)
  if (!r.ok) throw new Error(r.error)
  return r.state
}
const choose = (s: SkatState, level: BotLevel = 'sharp', seed = 1) => chooseBotAction(viewFor(s, s.turn), level, randomFrom(seed))!

/** Middlehand asks for `value`. */
const asked = (s: SkatState, value: number) => must(s, { type: 'bid', value })

describe('the Sharp Skat bot', () => {
  it('notes who said and refused what', () => {
    let s = asked(dealt('CJ SJ HJ CA C10 CK C9 SA HA H7', 'D7 D8'), 18)
    s = must(must(s, { type: 'hold' }), { type: 'pass' })
    expect(s.auction).toMatchObject({ said: [18, 18, 0], refused: [0, 20, 0] })
  })
  it('holds with a strong hand and passes with a weak one', () => {
    expect(choose(asked(dealt('CJ SJ HJ CA C10 CK C9 SA HA H7', 'D7 D8'), 18))).toEqual({ type: 'hold' })
    expect(choose(asked(dealt('C9 CQ CK S9 SQ H9 HQ HK D9 DQ', 'D7 D8'), 18))).toEqual({ type: 'pass' })
  })
  it('gives the same answer to the same bid', () => {
    const s = asked(dealt('CJ HJ CA CK C9 C8 SA S10 H8 D9', 'D7 HK'), 24)
    expect(new Set([1, 2, 3, 4].map(seed => choose(s, 'sharp', seed).type)).size).toBe(1)
  })
  it('bids beyond 23 on a safe Null and declares it Ouvert', () => {
    let s = asked(dealt('C7 C8 C9 S7 S8 S9 H7 H8 H9 D7', 'DA SA'), 33)
    expect(choose(s)).toEqual({ type: 'hold' })
    s = must(must(must(s, { type: 'hold' }), { type: 'pass' }), { type: 'pass' })
    while (s.phase !== 'playing') s = must(s, choose(s))
    expect(s.declaration).toMatchObject({ contract: 'null', ouvert: true })
  })
  it('announces Schwarz when nothing can go wrong', () => {
    let s = dealt('CJ SJ HJ DJ CA C10 CK CQ C9 C8', 'S7 H7')
    s = must(must(s, { type: 'pass' }), { type: 'pass' })
    s = must(s, { type: 'bid', value: 18 })
    const a = choose(s)
    expect(a).toMatchObject({ type: 'declare', declaration: { hand: true, schwarz: true } })
  })
  it('plays whole sessions, also under pub rules', () => {
    Object.assign(THINKING, { samples: 4 })
    const pub = { kontra: true, ramsch: true, passSkat: true, bock: true, seegerFabian: true, rounds: 3 }
    for (let seed = 0; seed < 4; seed++) playSession('skat', 3 + (seed % 2), seed < 2 ? pub : { rounds: 3 }, seed, () => 'sharp')
  })
})
