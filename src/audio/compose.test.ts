import { describe, expect, it } from 'vitest'
import { MUSIC_STYLES, parseSettings } from '../settings/clientSettings'
import { composePhrase, PHRASE_BARS, SCORES } from './compose'

describe('composed music', () => {
  it.each(MUSIC_STYLES)('%s: every note is playable and starts inside its phrase', style => {
    const end = PHRASE_BARS * SCORES[style].beats
    const { low, high } = SCORES[style].melody
    for (let seed = 1; seed <= 20; seed++) {
      for (let phrase = 0; phrase < 16; phrase++) {
        const notes = composePhrase(style, seed, phrase)
        expect(notes.length).toBeGreaterThan(8)
        for (const [i, n] of notes.entries()) {
          if (i > 0) expect(n.at).toBeGreaterThanOrEqual(notes[i - 1].at)
          expect(n.at >= 0 && n.at < end && n.length > 0 && n.gain > 0 && n.gain < 0.4).toBe(true)
          expect(Number.isInteger(n.midi) && n.midi >= 28 && n.midi <= Math.max(high + 12, 96) && low < high).toBe(true)
        }
      }
    }
  })
  it('gives the same notes for the same numbers, and other tunes for others', () => {
    expect(composePhrase('lounge', 5, 3)).toEqual(composePhrase('lounge', 5, 3))
    expect(composePhrase('lounge', 5, 3)).not.toEqual(composePhrase('lounge', 6, 3))
  })
})

describe('settings', () => {
  it('starts without music and ignores what it does not know', () => {
    expect(parseSettings(null)).toMatchObject({ sound: true, music: false, musicStyle: 'calm', musicVolume: 'medium' })
    expect(parseSettings('{"music":"yes","musicStyle":"polka","musicVolume":11}')).toMatchObject({ music: false, musicStyle: 'calm', musicVolume: 'medium' })
    expect(parseSettings('{"music":true,"musicStyle":"tavern","musicVolume":"high"}')).toMatchObject({ music: true, musicStyle: 'tavern', musicVolume: 'high' })
  })
})
