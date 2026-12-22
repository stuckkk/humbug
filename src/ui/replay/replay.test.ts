import { describe, expect, it } from 'vitest'
import type { Card } from '../../core/cards'
import { randomFrom } from '../../core/rng'
import type { GameId } from '../../core/ids'
import type { DurakState, DurakView } from '../../games/durak/types'
import { gameOf, type AnyView } from '../../games/registry'
import { apply, createGame } from '../../games/skat/engine'
import { DEFAULT_OPTIONS, skatDeck } from '../../games/skat/rules'
import type { SkatState, SkatView } from '../../games/skat/types'
import { viewFor } from '../../games/skat/view'
import { playSession, randomOptions } from '../../testing/simulate'
import { replayOf } from './replay'

const ids = (cards: readonly Card[]) => cards.map(c => c.id).sort()

/** The views of seat 0 at the end of every round of some bot sessions under random rules. */
function roundEnds(id: GameId, seats: (seed: number) => number, sessions: number): AnyView[] {
  const random = randomFrom(11)
  const game = gameOf(id)
  const out: AnyView[] = []
  for (let seed = 0; seed < sessions; seed++) {
    let round = 0
    const options = { ...randomOptions(game.defaultOptions as object, random), rounds: 4 }
    playSession(id, seats(seed), options, seed, undefined, state => {
      const view = game.viewFor(state, 0) as AnyView
      const over = state.phase === 'roundEnd' || state.phase === 'gameOver'
      if (!over) {
        if (replayOf(view)) throw new Error('a replay while the round runs')
      } else if (state.round !== round) {
        round = state.round
        out.push(view)
      }
    })
  }
  return out
}

describe('replay of trick games', () => {
  it.each(['doppelkopf', 'skat'] as const)('%s: starts with full hands and ends with the result', id => {
    for (const view of roundEnds(id, seed => (id === 'skat' ? 3 + (seed % 2) : 4), 40)) {
      if (view.game === 'durak') throw new Error('wrong game')
      const replay = replayOf(view)!
      const size = view.game === 'skat' ? 10 : view.options.nines ? 12 : 10
      const start = replay.at(0)
      expect(start.chapter).toBe(-1)
      expect(start.trick).toEqual([])
      if (!(view.game === 'skat' && view.idle)) expect(start.hands[0].seat).toBe(0)
      for (const h of start.hands) expect(h.cards).toHaveLength(size)
      const all = [...start.hands.flatMap(h => h.cards), ...((view as SkatView).skat ?? [])]
      expect(new Set(all.map(c => c.id)).size).toBe(view.game === 'skat' ? 32 : size * 4)

      const end = replay.at(replay.last)
      expect(end.finished).toBe(true)
      expect(end.tricks).toHaveLength(view.tricks.length)
      const left = end.hands.flatMap(h => h.cards.filter(c => !h.gone.has(c.id) && !h.onTable.has(c.id)))
      const lostNull = view.game === 'skat' && view.history.at(-1)!.declaration?.contract === 'null' && !view.history.at(-1)!.won
      if (!lostNull) expect(left).toEqual([])
    }
  })

  it('shows the cards a lost Null leaves over', () => {
    let s: SkatState = createGame(3, DEFAULT_OPTIONS, 5)
    const declarer = s.active[0]
    const deck = skatDeck()
    // The declarer has to win the first trick with an ace.
    const suits = (suit: string) => deck.filter(c => c.suit === suit)
    const [a, b, c] = [declarer, s.active[1], s.active[2]]
    const hands: Card[][] = [[], [], []]
    hands[a] = [...suits('clubs').filter(x => ['A', 'K'].includes(x.rank)), ...suits('spades')]
    hands[b] = [...suits('clubs').filter(x => ['7', '8', '9'].includes(x.rank)), ...suits('hearts').slice(0, 7)]
    hands[c] = [...suits('clubs').filter(x => ['10', 'J', 'Q'].includes(x.rank)), ...suits('diamonds').slice(0, 7)]
    const skat = [suits('hearts')[7], suits('diamonds')[7]]
    s = { ...s, hands, skat, fullHand: [...hands[a], ...skat], phase: 'playing', turn: a, declarer: a, declaration: { contract: 'null', hand: false, schneider: false, schwarz: false, ouvert: false } }
    for (const seat of [a, b, c]) {
      const r = apply(s, seat, { type: 'play', card: viewFor(s, seat).legal.find(x => seat !== a || x.startsWith('CA'))! })
      if (!r.ok) throw new Error(r.error)
      s = r.state
    }
    expect(s.phase).toBe('roundEnd')
    const replay = replayOf(viewFor(s, b))!
    expect(replay.last).toBe(3)
    for (const h of replay.at(3).hands) {
      expect(h.cards).toHaveLength(10)
      expect(h.onTable.size).toBe(3)
      expect(h.cards.filter(x => h.onTable.has(x.id))).toHaveLength(1)
    }
  })

  it('plays one card per step and jumps to whole tricks', () => {
    const [view] = roundEnds('doppelkopf', () => 4, 1)
    const replay = replayOf(view)!
    if (view.game !== 'doppelkopf') throw new Error('wrong game')
    for (let step = 1; step <= replay.last; step++) {
      const m = replay.at(step)
      expect(m.trick).toEqual(view.tricks[m.chapter].plays.slice(0, ((step - 1) % 4) + 1))
      expect(m.finished).toBe(step % 4 === 0)
    }
    expect(replay.stepOf(2)).toBe(12)
    expect(replay.at(12).chapter).toBe(2)
    expect(replay.at(replay.last).hands.reduce((n, h) => n + h.points!, 0)).toBe(240)
  })
})

describe('replay of Durak', () => {
  it('shows every bout with the hands it began with', () => {
    for (const view of roundEnds('durak', seed => 2 + (seed % 5), 40) as DurakView[]) {
      const replay = replayOf(view)!
      expect(replay.chapters).toBe(view.bouts)
      for (const h of replay.at(0).hands) expect(h.cards).toHaveLength(6)
      view.log!.forEach((bout, i) => {
        // Nobody holds a card twice, and whatever was played came from the right hand.
        const held = bout.hands.flat()
        expect(new Set(ids(held)).size).toBe(held.length)
        for (const p of bout.pairs) {
          expect(ids(bout.hands[p.by])).toContain(p.attack.id)
          if (p.defense) expect(ids(bout.hands[bout.defender])).toContain(p.defense.id)
        }
        // What a player kept or picked up is still there in the next bout.
        const next = view.log![i + 1]
        if (!next) return
        const table = bout.pairs.flatMap(p => (p.defense ? [p.attack, p.defense] : [p.attack]))
        bout.hands.forEach((hand, s) => {
          const kept = hand.filter(c => !table.some(o => o.id === c.id))
          const expected = bout.taken && s === bout.defender ? [...kept, ...table] : kept
          expect(ids(next.hands[s])).toEqual(expect.arrayContaining(ids(expected)))
        })
      })
    }
  })

  it('is missing for a round that was saved before bouts were kept', () => {
    let saved: DurakState | null = null
    playSession('durak', 3, { rounds: 1 }, 1, undefined, s => (saved = s as DurakState))
    const old = { ...saved!, log: undefined } as unknown as DurakState
    expect(replayOf(gameOf('durak').viewFor(old, 0) as AnyView)).toBeNull()
  })
})
