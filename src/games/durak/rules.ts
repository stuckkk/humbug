import { buildDeck, RANKS, type Card, type Suit } from '../../core/cards'
import { asObject, boolOr, intOr } from '../../core/game'
import type { DurakOptions } from './types'

export const HAND_SIZE = 6
export const DEFAULT_OPTIONS: DurakOptions = { passing: false, neighbours: false, deck: 36, firstFive: false, bluffing: false, durakDefends: false, rounds: 5 }

export const BLUFF_OPTIONS: DurakOptions = { ...DEFAULT_OPTIONS, bluffing: true }

export function normalizeOptions(raw: unknown, seats = 2): DurakOptions {
  const o = asObject(raw)
  const d = DEFAULT_OPTIONS
  const deck = o.deck === 24 || o.deck === 52 ? o.deck : 36
  return {
    passing: boolOr(o.passing, d.passing),
    neighbours: boolOr(o.neighbours, d.neighbours),
    // Six cards each: 24 are enough for four players only.
    deck: deck === 24 && seats > 4 ? 36 : deck,
    firstFive: boolOr(o.firstFive, d.firstFive),
    bluffing: boolOr(o.bluffing, d.bluffing),
    durakDefends: boolOr(o.durakDefends, d.durakDefends),
    rounds: intOr(o.rounds, 1, 30, d.rounds),
  }
}

export const durakDeck = (size: DurakOptions['deck']): Card[] => buildDeck(RANKS.slice(RANKS.length - size / 4))

export const rankValue = (c: Card): number => RANKS.indexOf(c.rank)

export function canBeat(defense: Card, attack: Card, trump: Suit): boolean {
  if (defense.suit === attack.suit) return rankValue(defense) > rankValue(attack)
  return defense.suit === trump
}
