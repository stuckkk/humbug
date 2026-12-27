import { describe, expect, it } from 'vitest'
import { RANKS, SUITS } from '../../../core/cards'
import de from '../../../i18n/de.json'
import en from '../../../i18n/en.json'
import { CARD_STYLES, parseSettings } from '../../../settings/clientSettings'
import { isCourt } from '../shapes'
import { courtPicture, picture } from './pictures'
import { STANDARD_LAYOUT, STANDARD_LETTER } from './standardShapes'
import { GLYPH } from './stitchMaps'
import { SCRIPT } from './strokes'

describe('card styles', () => {
  it('can write every index of both languages', () => {
    for (const label of [de, en].flatMap(l => Object.values(l.cards.index))) {
      expect(STANDARD_LETTER[label], label).toBeTruthy()
      for (const c of label) {
        expect(GLYPH[c], c).toBeTruthy()
        expect(SCRIPT[c], c).toBeTruthy()
      }
    }
  })
  it('has a picture for every court of the painted decks', () => {
    for (const suit of SUITS) {
      for (const rank of RANKS.filter(isCourt)) {
        expect(courtPicture('brush', { suit, rank })).toBeTruthy()
        expect(courtPicture('standard', { suit, rank })).toBeTruthy()
        expect(courtPicture('quiet', { suit, rank })).toBeUndefined()
      }
    }
    expect(picture('standard-back')).toBeTruthy()
  })
  it('prints as many signs as the rank says', () => {
    for (const rank of RANKS.filter(r => !isCourt(r))) expect(STANDARD_LAYOUT[rank]).toHaveLength(rank === 'A' ? 1 : Number(rank))
  })
  it('is remembered, and falls back to the woodcut', () => {
    for (const cardStyle of CARD_STYLES) expect(parseSettings(JSON.stringify({ cardStyle })).cardStyle).toBe(cardStyle)
    expect(parseSettings(null).cardStyle).toBe('woodcut')
    expect(parseSettings('{"cardStyle":"line"}').cardStyle).toBe('woodcut')
  })
})
