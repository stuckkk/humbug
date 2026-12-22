import { cardPoints, SUITS, type Card } from '../../core/cards'
import { skatDeck, skatRules } from './rules'
import type { Contract } from './types'

/**
 * Finds the best play for both sides when all three hands are known. The Sharp bot uses it on
 * imagined deals. Hands are bit masks: the cards of a group lie side by side, stronger ones higher.
 */

const TABLE_BITS = 16
const TABLE_SIZE = 1 << TABLE_BITS
/** Candidate cards of all levels of the search: 3 per trick, 10 tricks, at most 10 cards each. */
const LEVELS = 31
const WIDTH = 12
/** Hard positions are given up after this many tricks looked at; the answer is then an estimate. */
const EFFORT = 12_000

export class Solver {
  private index = new Map<string, number>()
  private group = new Uint8Array(32)
  private pts = new Uint8Array(32)
  /** All cards of the group a card belongs to. */
  private mask = new Int32Array(32)
  private isNull: boolean

  private h = new Int32Array(3)
  private solo = 0
  private rest = 0
  private effort = 0
  private moves = new Int32Array(LEVELS * WIDTH)
  private rates = new Int32Array(LEVELS * WIDTH)

  // Positions at the start of a trick, with what is known about the soloist's points from there on.
  private k0 = new Int32Array(TABLE_SIZE)
  private k1 = new Int32Array(TABLE_SIZE)
  private k2 = new Int32Array(TABLE_SIZE)
  private lo = new Uint8Array(TABLE_SIZE)
  private hi = new Uint8Array(TABLE_SIZE)
  /** Who leads (2 bits), who is alone (2 bits), best card (5 bits), used (1 bit). */
  private info = new Uint16Array(TABLE_SIZE)

  constructor(contract: Contract) {
    this.isNull = contract === 'null'
    const rules = skatRules(contract)
    const number = (c: Card) => {
      const g = rules.group(c)
      return g === 'trump' ? 4 : SUITS.indexOf(g)
    }
    const deck = skatDeck().sort((a, b) => number(a) - number(b) || rules.power(a) - rules.power(b))
    deck.forEach((c, i) => {
      this.index.set(c.id, i)
      this.group[i] = number(c)
      this.pts[i] = this.isNull ? 0 : cardPoints(c)
    })
    for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) if (this.group[i] === this.group[j]) this.mask[i] |= 1 << j
  }

  /**
   * What the soloist still takes with best play, once `first` is played by the player to move:
   * card points including the current trick, or for Null 1 if they get through without a trick, else 0.
   * Seats are 0 to 2 in play order; `guess` is where the answer is likely to be. Hard positions are
   * only estimated unless `exact` is set.
   */
  solve(hands: readonly (readonly Card[])[], trick: readonly Card[], turn: number, solo: number, first: Card | null, guess: number, exact = false): number {
    this.solo = solo
    this.rest = 0
    for (let s = 0; s < 3; s++) {
      let m = 0
      for (const c of hands[s]) {
        const i = this.index.get(c.id)!
        m |= 1 << i
        this.rest += this.pts[i]
      }
      this.h[s] = m
    }
    const cards = trick.map(c => this.index.get(c.id)!)
    let level = 3 * hands[turn].length
    let seat = turn
    if (first) {
      const i = this.index.get(first.id)!
      this.h[turn] &= ~(1 << i)
      this.rest -= this.pts[i]
      cards.push(i)
      seat = (turn + 1) % 3
      level--
    }
    const run = (need: number): number => {
      if (cards.length === 0) return this.lead(seat, need, level)
      if (cards.length === 1) return this.second(seat, cards[0], need, level)
      if (cards.length === 2) return this.third(seat, cards[0], cards[1], need, level)
      return this.finish(seat, cards[0], cards[1], cards[2], need, level)
    }
    this.effort = exact ? Infinity : EFFORT
    if (this.isNull) return run(1)
    // Close in on the exact number with yes/no searches.
    let low = 0
    let high = this.rest
    for (const c of cards) high += this.pts[c]
    let need = Math.max(1, Math.min(high, guess))
    while (low < high) {
      const v = run(need)
      if (this.effort < 0) return Math.round((low + high) / 2)
      if (v >= need) {
        low = v
        need = v + 1
      } else {
        high = v
        need = v
      }
    }
    return low
  }

  /** Lists the cards worth trying: one of each run of equal ones, the most promising first. */
  private list(seat: number, legal: number, table: number, level: number, c0: number, c1: number, hint: number): number {
    const at = level * WIDTH
    const { moves, rates, pts, group, h } = this
    const live = h[0] | h[1] | h[2] | table
    const others = live & ~h[seat]
    const alone = seat === this.solo
    let best = c0
    let bestSeat = c1 >= 0 ? (seat + 1) % 3 : (seat + 2) % 3
    if (c1 >= 0 && this.beats(c1, c0)) {
      best = c1
      bestSeat = (seat + 2) % 3
    }
    let n = 0
    let prev = -1
    let left = legal
    while (left) {
      const c = 31 - Math.clz32(left)
      left &= ~(1 << c)
      if (prev >= 0 && group[prev] === group[c] && pts[prev] === pts[c]) {
        const between = ((1 << prev) - 1) & ~((1 << c) - 1)
        if (!(others & between)) {
          prev = c
          continue
        }
      }
      prev = c
      let rate: number
      if (c === hint) rate = 1000
      else if (this.isNull) {
        if (c0 < 0) rate = alone ? c % 8 : -(c % 8)
        else if (alone) rate = this.beats(c, best) ? -50 : c % 8
        else rate = bestSeat === this.solo ? (this.beats(c, best) ? -50 : c % 8) : c % 8
        if (c0 < 0 && alone) rate = -rate
      } else if (c0 < 0) {
        const top = !(others & this.mask[c] & ~((1 << c) - 1) & ~(1 << c))
        rate = top ? 40 + pts[c] + (group[c] === 4 && alone ? 20 : 0) : group[c] === 4 ? (alone ? 5 : -10) : -pts[c]
      } else {
        const takes = this.beats(c, best)
        const ours = takes || (bestSeat !== this.solo) === !alone
        // Take with a card that does not have to be strong; give points only to your own side.
        rate = ours ? 20 + pts[c] - (takes && group[c] === 4 && group[c0] !== 4 ? 3 : 0) : -pts[c]
      }
      let i = n++
      while (i > 0 && rates[at + i - 1] < rate) {
        rates[at + i] = rates[at + i - 1]
        moves[at + i] = moves[at + i - 1]
        i--
      }
      rates[at + i] = rate
      moves[at + i] = c
    }
    return n
  }

  private beats(next: number, best: number): boolean {
    return this.group[next] === this.group[best] ? next > best : this.group[next] === 4
  }

  private lead(seat: number, need: number, level: number): number {
    const { h, rest } = this
    if (!h[seat]) return this.isNull ? 1 : 0
    if (!this.isNull) {
      if (need <= 0) return 0
      if (need > rest) return rest
    }
    // Out of effort: any answer will do, and nothing is stored.
    if (--this.effort < 0) return this.isNull ? 1 : Math.min(rest, need)
    const h0 = h[0]
    const h1 = h[1]
    const h2 = h[2]
    let slot = Math.imul(h0, 0x9e3779b1) ^ Math.imul(h1, 0x85ebca6b) ^ Math.imul(h2, 0xc2b2ae35) ^ Math.imul(seat * 3 + this.solo + 1, 0x27d4eb2f)
    slot = (slot ^ (slot >>> 15)) >>> 0
    slot = (Math.imul(slot, 0x2c1b3c6d) >>> 0) >>> (32 - TABLE_BITS)
    const who = 1 | (seat << 1) | (this.solo << 3)
    const hit = this.k0[slot] === h0 && this.k1[slot] === h1 && this.k2[slot] === h2 && (this.info[slot] & 31) === who
    let hint = -1
    if (hit) {
      if (this.lo[slot] >= need) return this.lo[slot]
      if (this.hi[slot] < need) return this.hi[slot]
      hint = this.info[slot] >> 5
    }
    const max = seat === this.solo
    const n = this.list(seat, h[seat], 0, level, -1, -1, hint)
    const at = level * WIDTH
    let value = max ? -1 : 999
    let best = 0
    for (let i = 0; i < n; i++) {
      const c = this.moves[at + i]
      h[seat] &= ~(1 << c)
      this.rest -= this.pts[c]
      const v = this.second((seat + 1) % 3, c, need, level - 1)
      h[seat] |= 1 << c
      this.rest += this.pts[c]
      if (max ? v > value : v < value) {
        value = v
        best = c
        if (max ? v >= need : v < need) break
      }
    }
    if (this.effort < 0) return value
    if (!hit || this.k0[slot] !== h0 || this.k1[slot] !== h1 || this.k2[slot] !== h2 || (this.info[slot] & 31) !== who) {
      this.k0[slot] = h0
      this.k1[slot] = h1
      this.k2[slot] = h2
      this.lo[slot] = 0
      this.hi[slot] = 255
    }
    this.info[slot] = who | (best << 5)
    if (value >= need) this.lo[slot] = value
    else this.hi[slot] = value
    return value
  }

  private legal(seat: number, c0: number): number {
    return this.h[seat] & this.mask[c0] || this.h[seat]
  }

  private second(seat: number, c0: number, need: number, level: number): number {
    const { h } = this
    const max = seat === this.solo
    const n = this.list(seat, this.legal(seat, c0), 1 << c0, level, c0, -1, -1)
    const at = level * WIDTH
    let value = max ? -1 : 999
    for (let i = 0; i < n; i++) {
      const c = this.moves[at + i]
      h[seat] &= ~(1 << c)
      this.rest -= this.pts[c]
      const v = this.third((seat + 1) % 3, c0, c, need, level - 1)
      h[seat] |= 1 << c
      this.rest += this.pts[c]
      if (max ? v > value : v < value) {
        value = v
        if (max ? v >= need : v < need) break
      }
    }
    return value
  }

  private third(seat: number, c0: number, c1: number, need: number, level: number): number {
    const { h } = this
    const max = seat === this.solo
    const n = this.list(seat, this.legal(seat, c0), (1 << c0) | (1 << c1), level, c0, c1, -1)
    const at = level * WIDTH
    let value = max ? -1 : 999
    for (let i = 0; i < n; i++) {
      const c = this.moves[at + i]
      h[seat] &= ~(1 << c)
      this.rest -= this.pts[c]
      const v = this.finish((seat + 1) % 3, c0, c1, c, need, level - 1)
      h[seat] |= 1 << c
      this.rest += this.pts[c]
      if (max ? v > value : v < value) {
        value = v
        if (max ? v >= need : v < need) break
      }
    }
    return value
  }

  /** Three cards lie on the table; `leader` played the first. */
  private finish(leader: number, c0: number, c1: number, c2: number, need: number, level: number): number {
    let winner = leader
    let best = c0
    if (this.beats(c1, best)) {
      best = c1
      winner = (leader + 1) % 3
    }
    if (this.beats(c2, best)) winner = (leader + 2) % 3
    if (winner !== this.solo) return this.lead(winner, need, level)
    if (this.isNull) return 0
    const won = this.pts[c0] + this.pts[c1] + this.pts[c2]
    return won + this.lead(winner, need - won, level)
  }
}
