import type { Suit } from '../../../core/cards'
import { isRed } from '../ink'

/** The Ink deck has its own colours: they are part of its pictures. */
export const INK_PAPER = '#f8f7f3'
export const INK = '#15161a'
export const INK_RED = '#c22d20'
export const inkColor = (suit: Suit): string => (isRed(suit) ? INK_RED : INK)
