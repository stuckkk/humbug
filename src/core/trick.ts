import type { Card, Suit } from './cards'

export interface Play {
  seat: number
  card: Card
}

export interface CompletedTrick {
  plays: Play[]
  winner: number
  points: number
}

/** What a card counts as when following: all trumps are one suit of their own. */
export type Group = Suit | 'trump'

/** The card ranking of one concrete game (e.g. "Grand" or "queens solo"). */
export interface TrickRules {
  group(card: Card): Group
  /** Strength within its group; equal power means equal cards. */
  power(card: Card): number
  /** For two equal cards: whether the second one beats the first. Normally it does not. */
  secondWins?(card: Card, lastTrick: boolean): boolean
}

/** Whether `next`, played after `best`, takes the trick from it. */
export function beats(rules: TrickRules, next: Card, best: Card, lastTrick = false): boolean {
  const g = rules.group(next)
  const b = rules.group(best)
  if (g !== b) return g === 'trump'
  const diff = rules.power(next) - rules.power(best)
  return diff > 0 || (diff === 0 && !!rules.secondWins?.(next, lastTrick))
}

/** The play currently winning a non-empty trick. */
export function winningPlay(rules: TrickRules, plays: readonly Play[], lastTrick = false): Play {
  let best = plays[0]
  for (let i = 1; i < plays.length; i++) if (beats(rules, plays[i].card, best.card, lastTrick)) best = plays[i]
  return best
}

/** Cards that may be played: follow the led group if possible, otherwise anything. */
export function legalCards(rules: TrickRules, hand: readonly Card[], trick: readonly Play[]): Card[] {
  if (trick.length === 0) return [...hand]
  const led = rules.group(trick[0].card)
  const follow = hand.filter(c => rules.group(c) === led)
  return follow.length > 0 ? follow : [...hand]
}

/** For each seat the groups it has shown to be out of, read from the tricks so far. */
export function shownVoids(rules: TrickRules, seats: number, tricks: readonly (readonly Play[])[]): Set<Group>[] {
  const voids = Array.from({ length: seats }, () => new Set<Group>())
  for (const plays of tricks) {
    if (plays.length === 0) continue
    const led = rules.group(plays[0].card)
    for (const p of plays) if (rules.group(p.card) !== led) voids[p.seat].add(led)
  }
  return voids
}
