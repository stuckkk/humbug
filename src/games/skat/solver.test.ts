import { describe, expect, it } from 'vitest'
import { sumPoints, type Card } from '../../core/cards'
import { randomFrom, shuffle } from '../../core/rng'
import { legalCards, winningPlay, type Play } from '../../core/trick'
import { skatDeck, skatRules } from './rules'
import { Solver } from './solver'
import { CONTRACTS, type Contract } from './types'

/** The same answer the slow way: every legal card, no shortcuts. */
function byHand(contract: Contract, hands: Card[][], trick: Play[], turn: number, solo: number): number {
  const rules = skatRules(contract)
  if (trick.length === 3) {
    const { seat } = winningPlay(rules, trick)
    if (contract === 'null') return seat === solo ? 0 : byHand(contract, hands, [], seat, solo)
    return (seat === solo ? sumPoints(trick.map(p => p.card)) : 0) + byHand(contract, hands, [], seat, solo)
  }
  if (!hands[turn].length) return contract === 'null' ? 1 : 0
  const results = legalCards(rules, hands[turn], trick).map(card =>
    byHand(contract, hands.map((h, s) => (s === turn ? h.filter(c => c !== card) : h)), [...trick, { seat: turn, card }], (turn + 1) % 3, solo),
  )
  return turn === solo ? Math.max(...results) : Math.min(...results)
}

describe('solver', () => {
  it.each(CONTRACTS)('agrees with trying everything: %s', contract => {
    const solver = new Solver(contract)
    const random = randomFrom(5)
    for (let round = 0; round < 60; round++) {
      const [deck] = shuffle(skatDeck(), Math.floor(random() * 2 ** 31))
      const size = 2 + (round % 3)
      const onTable = Math.floor(random() * 3)
      const leader = Math.floor(random() * 3)
      const solo = Math.floor(random() * 3)
      const hands = [0, 1, 2].map(s => deck.slice(s * size, (s + 1) * size))
      const trick: Play[] = []
      for (let i = 0; i < onTable; i++) {
        const seat = (leader + i) % 3
        const card = legalCards(skatRules(contract), hands[seat], trick)[0]
        hands[seat] = hands[seat].filter(c => c !== card)
        trick.push({ seat, card })
      }
      const turn = (leader + onTable) % 3
      for (const card of legalCards(skatRules(contract), hands[turn], trick)) {
        const rest = hands.map((h, s) => (s === turn ? h.filter(c => c !== card) : h))
        const slow = byHand(contract, rest, [...trick, { seat: turn, card }], (turn + 1) % 3, solo)
        expect(solver.solve(hands, trick.map(p => p.card), turn, solo, card, 20, true)).toBe(slow)
      }
      expect(solver.solve(hands, trick.map(p => p.card), turn, solo, null, 20, true)).toBe(byHand(contract, hands, trick, turn, solo))
    }
  })
})
