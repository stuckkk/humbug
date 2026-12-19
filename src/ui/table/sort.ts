import { RANKS, type Card, type Suit } from '../../core/cards'
import type { TrickRules } from '../../core/trick'

/** Trumps first, then the plain suits with red and black taking turns; strong cards on the left. */
export function sortHand(cards: readonly Card[], rules: TrickRules): Card[] {
  const present = (suit: Suit) => cards.some(c => rules.group(c) === suit)
  const black = (['clubs', 'spades'] as const).filter(present)
  const red = (['hearts', 'diamonds'] as const).filter(present)
  const [first, second] = red.length > black.length ? [red, black] : [black, red]
  const order: string[] = ['trump']
  for (let i = 0; i < 2; i++) order.push(...[first[i], second[i]].filter(Boolean))
  return [...cards].sort(
    (a, b) => order.indexOf(rules.group(a)) - order.indexOf(rules.group(b)) || rules.power(b) - rules.power(a) || a.id.localeCompare(b.id),
  )
}

/** Durak has no tricks, but the same idea of trumps and ranks. */
export const durakOrder = (trump: Suit): TrickRules => ({
  group: c => (c.suit === trump ? 'trump' : c.suit),
  power: c => RANKS.indexOf(c.rank),
})
