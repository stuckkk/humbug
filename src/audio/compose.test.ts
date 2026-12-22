import { describe, expect, it } from 'vitest'
import { randomFrom } from '../core/rng'
import { MUSIC_STYLES, parseSettings } from '../settings/clientSettings'
import { BAR, chart, chordAt, closing, inChord, locate, pieceSeconds, sectionOf, solo, tune, voicings, walk } from './arrange'
import { CALM_PIECES, calmSection, composePhrase } from './compose'
import { pluckString } from './instruments'
import { musicSection, THEMES } from './styles'

const themes = Object.entries(THEMES)

describe('every style', () => {
  it.each(MUSIC_STYLES)('%s: notes are playable, in order and start inside their section', style => {
    for (let seed = 1; seed <= 12; seed++) {
      for (let index = 0; index < 90; index++) {
        const { notes, beats, tempo } = musicSection(style, seed, index)
        expect(notes.length).toBeGreaterThan(3)
        expect(tempo >= 50 && tempo <= 210).toBe(true)
        for (const [i, n] of notes.entries()) {
          if (i > 0) expect(n.at).toBeGreaterThanOrEqual(notes[i - 1].at)
          if (!(n.at >= 0 && n.at < beats && n.length > 0 && n.gain > 0 && n.gain < 0.45)) throw new Error(JSON.stringify(n))
          if (!(Number.isInteger(n.midi) && n.midi >= 28 && n.midi <= 105)) throw new Error(JSON.stringify(n))
        }
      }
    }
  })
  it.each(MUSIC_STYLES)('%s: gives the same notes for the same numbers, and others for others', style => {
    expect(musicSection(style, 5, 5)).toEqual(musicSection(style, 5, 5))
    expect(musicSection(style, 5, 5)).not.toEqual(musicSection(style, 6, 5))
  })
})

/** A fingerprint of a text (FNV-1a). */
const print = (text: string): number => {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return h >>> 0
}

describe('calm', () => {
  it('plays all its pieces before one comes back, each lasting two to five minutes', () => {
    for (let seed = 0; seed < 40; seed++) {
      const tempos: number[] = []
      let seconds = 0
      for (let i = 0; tempos.length < CALM_PIECES.length; i++) {
        const { beats, tempo } = calmSection(seed, i)
        seconds += (beats * 60) / tempo
        if (calmSection(seed, i + 1).tempo === tempo) continue
        expect(seconds).toBeGreaterThan(120)
        expect(seconds).toBeLessThan(300)
        tempos.push(tempo)
        seconds = 0
      }
      expect(new Set(tempos).size).toBe(CALM_PIECES.length)
    }
  })
  it('still has its first piece as it always was', () => {
    const all = []
    for (let seed = 1; seed <= 20; seed++) for (let i = 0; i < 24; i++) all.push(composePhrase(seed, i).map(n => [n.at, n.length, n.midi, n.voice, n.gain]))
    expect(print(JSON.stringify(all))).toBe(824590286)
  })
})

describe('themes', () => {
  it.each(themes)('%s: plays its five pieces in turn before one comes back', (_, theme) => {
    expect(theme.tunes).toHaveLength(5)
    for (let seed = 0; seed < 40; seed++) {
      const heard: unknown[] = []
      for (let i = 0; heard.length < 10; i++) {
        const { step, written } = locate(theme, seed, i)
        if (step === 0) heard.push(written)
      }
      expect(new Set(heard.slice(0, 5)).size).toBe(5)
      expect(heard.slice(5)).toEqual(heard.slice(0, 5))
    }
  })
  it.each(themes)('%s: a piece lasts two to five minutes', (_, theme) => {
    for (let i = 0; i < theme.tunes.length; i++) {
      expect(pieceSeconds(theme, i)).toBeGreaterThanOrEqual(120)
      expect(pieceSeconds(theme, i)).toBeLessThanOrEqual(300)
    }
  })
  it.each(themes)('%s: the written melodies fit their chords', (_, theme) => {
    for (const written of theme.tunes) {
      for (const [name, { chords, melody }] of Object.entries(written.parts)) {
        const changes = chart(chords)
        const line = tune(melody)
        expect(melody.split('|')).toHaveLength(chords.split('|').length)
        for (const n of line) {
          // Notes that start a half bar and stay, and all long ones, have to be part of the harmony.
          if ((n.at % 2 === 0 && n.length >= 1) || n.length >= 2) {
            const at = n.length >= 2 && n.at % 1 !== 0 ? n.at + 0.5 : n.at
            if (!inChord(chordAt(changes, at), n.midi)) throw new Error(`${name}, bar ${Math.floor(n.at / BAR) + 1}, beat ${(n.at % BAR) + 1}: ${n.midi}`)
          }
        }
      }
    }
  })
  it.each(themes)('%s: makes up new solos when a piece comes back', (_, theme) => {
    const at = (nth: number) => {
      for (let i = 0, seen = 0; ; i++) {
        const { step, written } = locate(theme, 3, i)
        if (written === theme.tunes[0] && (written.form ?? theme.form)[step][1] === 'solo' && seen++ === nth) return sectionOf(theme, 3, i).notes
      }
    }
    const solos = (theme.tunes[0].form ?? theme.form).filter(([, role]) => role === 'solo').length
    expect(at(0)).not.toEqual(at(solos))
  })
})

describe('arranging', () => {
  it('rejects bars that do not add up and chords it does not know', () => {
    expect(() => tune('c5:4 d5:3')).toThrow()
    expect(() => chart('Hm7')).toThrow()
  })
  it('swaps the last bars of a part', () => {
    const a = { chords: 'C6 | Am7 | Dm7 | G7', melody: 'c5:8 | a4:8 | d5:8 | b4:8' }
    expect(closing(a, 'G7 | C6', 'b4:8 | c5:8')).toEqual({ chords: 'C6 | Am7 | G7 | C6', melody: 'c5:8 | a4:8 | b4:8 | c5:8' })
  })
  it('moves chords by small steps', () => {
    const v = voicings(chart('Dm7 | G7 | Cmaj7 | Am7'), 54)
    for (let i = 1; i < v.length; i++) v[i].forEach((p, k) => expect(Math.abs(p - v[i - 1][k])).toBeLessThanOrEqual(5))
  })
  it('keeps bass and solo in range, with chord tones on the beat', () => {
    const changes = chart('Dm7 | G7 | Cmaj7 | Em7b5 A7b9')
    for (let seed = 0; seed < 200; seed++) {
      const bass = walk(changes, changes[0], 31, randomFrom(seed))
      expect(bass).toHaveLength(16)
      for (const n of bass) expect(n.midi >= 28 && n.midi <= 56).toBe(true)
      for (const c of changes) expect((bass.find(n => n.at === c.at)!.midi - c.root) % 12).toBe(0)
      for (const n of solo(changes, 16, { low: 62, high: 84 }, randomFrom(seed))) {
        expect(n.midi >= 62 && n.midi <= 84).toBe(true)
        if (n.at % 1 === 0) expect(inChord(chordAt(changes, n.at), n.midi)).toBe(true)
      }
    }
  })
  it('tunes its strings', () => {
    // The strongest repetition of the sound must match the pitch within a few cents.
    const rate = 48000
    for (const freq of [110, 220, 440, 880]) {
      const s = pluckString(rate, freq, { seconds: 0.5, bright: 0.4, ring: 2 }, randomFrom(3))
      const likeness = (lag: number) => {
        const [whole, part] = [Math.floor(lag), lag % 1]
        let sum = 0
        for (let i = 4000; i < 16000; i++) sum += s[i] * (s[i + whole] * (1 - part) + s[i + whole + 1] * part)
        return sum
      }
      const turns = 10
      let best = 0
      let top = -Infinity
      for (let cents = -40; cents <= 40; cents += 2) {
        const v = likeness((rate / (freq * 2 ** (cents / 1200))) * turns)
        if (v > top) [top, best] = [v, cents]
      }
      expect(Math.abs(best)).toBeLessThanOrEqual(8)
    }
  })
})

describe('settings', () => {
  it('starts without music and ignores what it does not know', () => {
    expect(parseSettings(null)).toMatchObject({ sound: true, music: false, musicStyle: 'calm', musicVolume: 'medium' })
    expect(parseSettings('{"music":"yes","musicStyle":"polka","musicVolume":11}')).toMatchObject({ music: false, musicStyle: 'calm', musicVolume: 'medium' })
    expect(parseSettings('{"music":true,"musicStyle":"noir","musicVolume":"high"}')).toMatchObject({ music: true, musicStyle: 'noir', musicVolume: 'high' })
  })
  it('carries over the styles of the first version', () => {
    expect(['lounge', 'tavern', 'suspense'].map(m => parseSettings(JSON.stringify({ musicStyle: m })).musicStyle)).toEqual(['jazz', 'swing', 'noir'])
  })
})
