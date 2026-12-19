import type { Suit } from '../../core/cards'

export const isRed = (suit: Suit): boolean => suit === 'hearts' || suit === 'diamonds'
export const suitColor = (suit: Suit): string => (isRed(suit) ? 'var(--red)' : 'var(--ink)')
