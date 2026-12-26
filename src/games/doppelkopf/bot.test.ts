import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cardOf, type Card } from '../../core/cards'
import type { BotLevel } from '../../core/game'
import { randomFrom } from '../../core/rng'
import { beats, winningPlay } from '../../core/trick'
import { chooseBotAction, THINKING } from './bot'
import { apply, createGame } from './engine'
import { DEFAULT_OPTIONS, dokoDeck, dokoRules, normalizeOptions } from './rules'
import type { DokoAction, DokoState } from './types'
import { viewFor } from './view'

const cards = (codes: string): Card[] => codes.split(' ').filter(Boolean).map(cardOf)
const must = (s: DokoState, seat: number, a: DokoAction): DokoState => {
  const r = apply(s, seat, a)
  if (!r.ok) throw new Error(`${JSON.stringify(a)}: ${r.error}`)
  return r.state
}

/** A normal game without pigs, the given cards in the first hands, seat 0 to lead; then the given moves. */
function position(hands: string[], moves: [number, DokoAction][] = []): DokoState {
  let s = createGame(normalizeOptions({ ...DEFAULT_OPTIONS, pigs: false }), 1)
  const given = hands.map(cards)
  const rest = dokoDeck(s.options).filter(c => !given.flat().some(g => g.id === c.id))
  s.hands = [0, 1, 2, 3].map(i => [...(given[i] ?? []), ...rest.splice(0, 12 - (given[i]?.length ?? 0))])
  s.dealer = 3
  s = [0, 1, 2, 3].reduce((st, i) => must(st, i, { type: 'declare', reservation: 'healthy' }), s)
  return moves.reduce((st, [seat, a]) => must(st, seat, a), s)
}
const play = (seat: number, card: string): [number, DokoAction] => [seat, { type: 'play', card }]

const LEVELS: BotLevel[] = ['relaxed', 'sharp']
// The same number of imagined rounds however busy the machine is.
const usual = { ...THINKING }
beforeAll(() => Object.assign(THINKING, { ms: Infinity, samples: 500 }))
afterAll(() => Object.assign(THINKING, usual))
const choice = (s: DokoState, level: BotLevel, seed = 1) => {
  const a = chooseBotAction(viewFor(s, s.turn), level, randomFrom(seed))
  return a?.type === 'play' ? a.card : a?.type
}

describe.each(LEVELS)('%s bots', level => {
  it('take a cheap trick with the cheapest trump, not the ten of hearts', () => {
    const s = position(['DJ-1', 'D9-1', 'DK-1', 'H10-1 CQ-2 HJ-1 S9-1 S9-2 C9-1 C9-2 H9-1 H9-2 SK-1 SK-2 CK-1'], [play(0, 'DJ-1'), play(1, 'D9-1'), play(2, 'DK-1')])
    for (let seed = 0; seed < 5; seed++) expect(choice(s, level, seed)).toBe('HJ-1')
  })

  it('give points to a partner who has the trick for sure', () => {
    const partner = 'CQ-1 H10-1 DQ-1 DJ-1 DK-1 D9-1 CA-1 C10-1 CK-1 HA-1 HK-1 H9-1'
    const s = position(['S9-1', partner, 'SK-1', 'CQ-2 SA-1 S9-2 C9-1 C9-2 H9-2 HK-2 DJ-2 D9-2 DK-2 HQ-1 HQ-2'], [
      [1, { type: 'announce', level: 1 }],
      play(0, 'S9-1'),
      play(1, 'H10-1'),
      play(2, 'SK-1'),
    ])
    for (let seed = 0; seed < 5; seed++) expect(choice(s, level, seed)).toBe('SA-1')
  })

  it('bring the fox home when it takes the trick in last place', () => {
    const s = position(['D9-1', 'DK-1', 'D10-1', 'DA-1 HJ-1 SQ-1 S9-1 S9-2 C9-1 C9-2 H9-1 H9-2 SK-1 SK-2 CK-1'], [play(0, 'D9-1'), play(1, 'DK-1'), play(2, 'D10-1')])
    for (let seed = 0; seed < 5; seed++) expect(choice(s, level, seed)).toBe('DA-1')
  })

  it('use the ten of hearts when only it wins a rich trick', () => {
    const s = position(['SQ-1', 'D10-1', 'DA-1', 'H10-1 DJ-1 S9-1 S9-2 C9-1 C9-2 H9-1 H9-2 SK-1 SK-2 CK-1 CK-2'], [play(0, 'SQ-1'), play(1, 'D10-1'), play(2, 'DA-1')])
    for (let seed = 0; seed < 5; seed++) expect(choice(s, level, seed)).toBe('H10-1')
  })

  it('lead a fresh ace before anything else', () => {
    const s = position(['CA-1 C9-1 CK-1 H10-1 DQ-1 HJ-1 DJ-1 D9-1 DK-1 S9-1 SK-1 HK-1'])
    for (let seed = 0; seed < 5; seed++) expect(choice(s, level, seed)).toBe('CA-1')
  })

  it('do not lead an ace from so long a suit that somebody must be out of it', () => {
    const s = position(['HA-1 HK-1 HK-2 H9-1 H10-1 CQ-1 SQ-1 DQ-1 CJ-1 SJ-1 D9-1 D9-2'])
    for (let seed = 0; seed < 5; seed++) expect(choice(s, 'relaxed', seed)).not.toBe('HA-1')
  })

  it('throw no queen under a card they cannot beat', () => {
    const s = position(['H10-1', 'D9-1', 'DJ-1', 'DQ-1 SQ-1 HJ-1 S9-1 S9-2 C9-1 C9-2 H9-1 H9-2 SK-1 SK-2 CK-1'], [play(0, 'H10-1'), play(1, 'D9-1'), play(2, 'DJ-1')])
    for (let seed = 0; seed < 5; seed++) expect(choice(s, level, seed)).toBe('HJ-1')
  })

  it('give an opponent a queen rather than a full card', () => {
    const s = position(['H10-1 CQ-1', 'D9-1', 'DJ-1', 'DQ-1 DA-1 D10-1 S9-1 S9-2 C9-1 C9-2 H9-1 H9-2 SK-1 SK-2 CK-1'], [
      [0, { type: 'announce', level: 1 }],
      play(0, 'H10-1'),
      play(1, 'D9-1'),
      play(2, 'DJ-1'),
    ])
    for (let seed = 0; seed < 5; seed++) expect(choice(s, level, seed)).toBe('DQ-1')
  })

  it('do not lead the ten of hearts into the first trick', () => {
    const s = position(['H10-1 DQ-1 DJ-1 D9-1 CA-1 C9-1 SA-1 S9-1 HA-1 HK-1 CK-1 SK-1'])
    for (let seed = 0; seed < 5; seed++) expect(choice(s, level, seed)).not.toBe('H10-1')
  })
})

describe('announcements', () => {
  // Two trumps short of a good hand, but with an ace to lead: far too little against a chosen solo.
  it('sharp bots say no Kontra against a solo with an average hand', () => {
    const solo = 'H10-1 CQ-1 CQ-2 SQ-1 SQ-2 CJ-1 CA-1 C10-1 CK-1 C9-1 SA-1 HA-1'
    const mine = 'H10-2 HQ-1 DQ-1 HJ-1 CK-2 C9-2 DA-1 D10-1 SK-1 S9-1 HK-1 H9-1'
    let s = createGame(normalizeOptions({ ...DEFAULT_OPTIONS, pigs: false }), 1)
    const given = [cards(mine), cards(solo)]
    const rest = dokoDeck(s.options).filter(c => !given.flat().some(g => g.id === c.id))
    s.hands = [0, 1, 2, 3].map(i => given[i] ?? rest.splice(0, 12))
    s.dealer = 3
    s = [0, 1, 2, 3].reduce((st, i) => must(st, i, { type: 'declare', reservation: i === 1 ? 'soloClubs' : 'healthy' }), s)
    expect(s.turn).toBe(0)
    for (let seed = 0; seed < 5; seed++) expect(choice(s, 'sharp', seed)).not.toBe('announce')
  })

  it('relaxed bots need more for Kontra than for Re', () => {
    const hand = 'H10-1 SQ-1 HQ-1 CJ-1 SJ-1 D9-1 DK-1 D10-1 SA-1 S9-1 HK-1'
    expect(choice(position([`${hand} CQ-1`]), 'relaxed')).toBe('announce')
    expect(choice(position([`${hand} HK-2`]), 'relaxed')).not.toBe('announce')
  })
})

describe('over many rounds', () => {
  it('never wastes the ten of hearts in last place when a lower trump takes the trick', () => {
    const random = randomFrom(11)
    for (let seed = 0; seed < 40; seed++) {
      let s = createGame(normalizeOptions({ ...DEFAULT_OPTIONS, rounds: 2 }), seed)
      while (s.phase !== 'gameOver') {
        const seat = s.phase === 'reservations' || s.phase === 'roundEnd' ? [0, 1, 2, 3].find(i => (s.phase === 'roundEnd' ? !s.ready[i] : s.reservations[i] === null))! : s.turn
        const view = viewFor(s, seat)
        const action = chooseBotAction(view, 'relaxed', random)!
        if (action.type === 'play' && view.trick.length === 3 && view.hand.length > 1 && action.card.startsWith('H10')) {
          const rules = dokoRules(view.kind, view.options, view.pigs !== null, view.superPigs !== null)
          const best = winningPlay(rules, view.trick).card
          const cheaper = view.hand.filter(c => view.legal.includes(c.id) && rules.group(c) === 'trump' && rules.power(c) < 50 && beats(rules, c, best))
          if (cheaper.length) throw new Error(`seed ${seed}: ♥10 on ${view.trick.map(p => p.card.id)} holding ${cheaper.map(c => c.id)}`)
        }
        s = must(s, seat, action)
      }
    }
  })
})
