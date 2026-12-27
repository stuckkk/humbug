import { describe, expect, it } from 'vitest'
import { SUITS } from '../../../core/cards'
import de from '../../../i18n/de.json'
import en from '../../../i18n/en.json'
import { CARD_STYLES, parseSettings } from '../../../settings/clientSettings'
import { INK_LETTER } from './inkLetters'
import { cardPicture, picture } from './pictures'
import { GLYPH } from './stitchMaps'

describe('card styles', () => {
  it('can write every index of both languages', () => {
    for (const label of [de, en].flatMap(l => Object.values(l.cards.index))) {
      expect(INK_LETTER[label], label).toBeTruthy()
      for (const c of label) expect(GLYPH[c], c).toBeTruthy()
    }
  })
  it('has every picture the painted decks need', () => {
    for (const style of ['window', 'ink'] as const) {
      expect(picture(`${style}-back`)).toBeTruthy()
      for (const suit of SUITS) {
        expect(picture(`${style}-${suit}`)).toBeTruthy()
        for (const rank of ['J', 'Q', 'K', 'A'] as const) expect(cardPicture(style, { suit, rank })).toBeTruthy()
      }
    }
  })
  it('is remembered, and falls back to the woodcut', () => {
    for (const cardStyle of CARD_STYLES) expect(parseSettings(JSON.stringify({ cardStyle })).cardStyle).toBe(cardStyle)
    expect(parseSettings(null).cardStyle).toBe('woodcut')
    // Styles that were taken out again.
    for (const cardStyle of ['standard', 'brush']) expect(parseSettings(JSON.stringify({ cardStyle })).cardStyle).toBe('woodcut')
  })
})
