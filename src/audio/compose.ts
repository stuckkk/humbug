import { randomFrom } from '../core/rng'
import type { Note, Section, Voice } from './notes'

export const PHRASE_BARS = 4

interface Chord {
  bass: number
  /** Semitones above the bass note. */
  tones: number[]
}

/** When the notes of a bar start and how long they last. */
type Rhythm = [at: number, length: number][]

interface Score {
  /** Beats per minute. */
  tempo: number
  beats: number
  /** Where the second eighth of a beat falls; more than a half swings. */
  swing: number
  /** Volume against the first piece. */
  level: number
  /** Pitch classes the melody may use. */
  scale: number[]
  /** The chords of a phrase, one per bar. */
  parts: Record<'a' | 'b', Chord[]>
  melody: { voice: Voice; gain: number; low: number; high: number; rests: number; rhythms: Rhythm[] }
  /** What is played under the melody. */
  backing(chord: Chord, bar: number, next: Chord, random: () => number): Note[]
}

const chord = (bass: number, ...tones: number[]): Chord => ({ bass, tones })
const MAJ7 = [0, 4, 7, 11]
const MIN7 = [0, 3, 7, 10]

/** The chord's notes, each in the first octave above `low`. */
function voicing(c: Chord, low: number): number[] {
  return c.tones.map(t => low + ((((c.bass + t - low) % 12) + 12) % 12)).sort((a, b) => a - b)
}

const notes = (voice: Voice, gain: number, at: number, length: number, pitches: number[]): Note[] => pitches.map(midi => ({ at, length, midi, voice, gain }))

/** The first calm piece: slow and open, in D. Calm music is made up as it goes; the other styles are in `themes/`. */
export const CALM: Score = {
  tempo: 64,
  level: 1,
  beats: 4,
  swing: 0.5,
  scale: [2, 4, 6, 9, 11],
  parts: {
    a: [chord(38, 0, 7, 11, 14), chord(35, ...MIN7), chord(43, ...MAJ7), chord(45, 0, 5, 7, 14)],
    b: [chord(40, ...MIN7), chord(43, ...MAJ7), chord(42, 0, 3, 8), chord(45, 0, 5, 7, 10)],
  },
  melody: {
    voice: 'bell',
    gain: 0.17,
    low: 74,
    high: 93,
    rests: 0.22,
    rhythms: [
      [[0, 2], [2.5, 1.5]],
      [[1, 1], [2, 1], [3, 1]],
      [[0.5, 1.5], [2, 2]],
      [[0, 3]],
    ],
  },
  backing: (c, _bar, _next, random) => {
    const v = voicing(c, 57)
    return [
      ...notes('pad', 0.07, 0, 4.2, v),
      ...notes('bass', 0.2, 0, 3.6, [c.bass]),
      ...[0, 1, 2, 3].flatMap(i => (random() < 0.8 ? notes('pluck', 0.07, i + 0.5, 1, [v[(i * 2 + 1) % v.length] + 12]) : [])),
    ]
  },
}

const SUS = [0, 5, 7, 14]
const SUS7 = [0, 5, 7, 10]

/** An evening on the water, in F: flute over an electric piano. */
const HARBOUR: Score = {
  tempo: 58,
  level: 1.13,
  beats: 4,
  swing: 0.5,
  scale: [5, 7, 9, 0, 2],
  parts: {
    a: [chord(41, ...MAJ7), chord(38, ...MIN7), chord(34, ...MAJ7), chord(36, ...SUS)],
    b: [chord(33, ...MIN7), chord(38, ...MIN7), chord(43, ...MIN7), chord(36, ...SUS7)],
  },
  melody: {
    voice: 'flute',
    gain: 0.085,
    low: 69,
    high: 86,
    rests: 0.15,
    rhythms: [
      [[0, 3], [3, 1]],
      [[1, 1.5], [2.5, 1.5]],
      [[0, 1.5], [1.5, 0.5], [2, 2]],
      [[0, 3.5]],
    ],
  },
  backing: (c, _bar, _next, random) => {
    const v = voicing(c, 53)
    return [
      ...v.flatMap((p, i) => notes('rhodes', 0.06, i * 0.12, 3.6, [p])),
      ...(random() < 0.6 ? notes('rhodes', 0.04, 2.5, 1.4, [v[1] + 12, v[3] + 12]) : []),
      ...notes('bass', 0.2, 0, 3.4, [c.bass]),
      ...notes('pad', 0.03, 0, 4.2, v.slice(0, 3)),
    ]
  },
}

/** A slow waltz in G: guitar, and a vibraphone thinking aloud. */
const WALTZ: Score = {
  tempo: 84,
  level: 1.44,
  beats: 3,
  swing: 0.5,
  scale: [7, 9, 11, 2, 4],
  parts: {
    a: [chord(43, ...MAJ7), chord(40, ...MIN7), chord(36, ...MAJ7), chord(38, ...SUS)],
    b: [chord(35, ...MIN7), chord(40, ...MIN7), chord(45, ...MIN7), chord(38, 0, 4, 7, 10)],
  },
  melody: {
    voice: 'vibes',
    gain: 0.13,
    low: 67,
    high: 88,
    rests: 0.12,
    rhythms: [
      [[0, 2], [2, 1]],
      [[0, 1], [1, 1], [2, 1]],
      [[0, 1.5], [1.5, 0.5], [2, 1]],
      [[0, 3]],
    ],
  },
  backing: (c, _bar, _next, random) => {
    const v = voicing(c, 55)
    return [
      ...notes('bass', 0.19, 0, 2.6, [c.bass]),
      ...[0.5, 1, 1.5, 2, 2.5].flatMap((at, i) => (random() < 0.85 ? notes('nylon', at % 1 ? 0.09 : 0.12, at, 1.4, [v[[0, 2, 1, 3, 2][i]]]) : [])),
      ...notes('pad', 0.025, 0, 3.1, v.slice(0, 3)),
    ]
  },
}

/** Snow at night, in A minor: single notes on a guitar, far apart. */
const SNOW: Score = {
  tempo: 54,
  level: 1.33,
  beats: 4,
  swing: 0.5,
  scale: [9, 0, 2, 4, 7],
  parts: {
    a: [chord(33, ...MIN7), chord(41, ...MAJ7), chord(36, ...MAJ7), chord(43, 0, 4, 7, 9)],
    b: [chord(38, ...MIN7), chord(33, ...MIN7), chord(41, ...MAJ7), chord(40, ...MIN7)],
  },
  melody: {
    voice: 'nylon',
    gain: 0.22,
    low: 64,
    high: 81,
    rests: 0.2,
    rhythms: [
      [[0, 1.5], [1.5, 2.5]],
      [[0.5, 1], [1.5, 1], [2.5, 1.5]],
      [[1, 3]],
      [[0, 4]],
    ],
  },
  backing: (c, bar, _next, random) => {
    const v = voicing(c, 52)
    return [
      ...notes('pad', 0.06, 0, 4.4, v),
      ...notes('bass', 0.17, 0, 3.8, [c.bass]),
      ...(bar % 2 === 1 || random() < 0.4 ? notes('bell', 0.05, 2 + Math.floor(random() * 3) / 2, 2, [v[Math.floor(random() * 4)] + 24]) : []),
    ]
  },
}

/** First light, in E flat: a music box over slowly rocking chords. */
const MORNING: Score = {
  tempo: 70,
  level: 1.5,
  beats: 4,
  swing: 0.5,
  scale: [3, 5, 7, 10, 0],
  parts: {
    a: [chord(39, ...MAJ7), chord(36, ...MIN7), chord(44, ...MAJ7), chord(34, ...SUS)],
    b: [chord(43, ...MIN7), chord(36, ...MIN7), chord(41, ...MIN7), chord(34, ...SUS7)],
  },
  melody: {
    voice: 'rhodes',
    gain: 0.13,
    low: 70,
    high: 87,
    rests: 0.18,
    rhythms: [
      [[0, 1], [1, 1], [2, 2]],
      [[0, 2], [2, 1], [3, 1]],
      [[0.5, 0.5], [1, 1], [2.5, 1.5]],
      [[0, 4]],
    ],
  },
  backing: (c, _bar, _next, random) => {
    const v = voicing(c, 58)
    return [
      ...notes('bass', 0.19, 0, 1.8, [c.bass]),
      ...notes('bass', 0.13, 2, 1.8, [c.bass + 7]),
      ...[0, 1, 2, 3].flatMap(i => notes('pluck', i % 2 ? 0.05 : 0.065, i, 0.9, i % 2 ? v.slice(2) : v.slice(0, 2))),
      ...(random() < 0.35 ? notes('bell', 0.05, 3.5, 1.5, [v[3] + 12]) : []),
      ...notes('pad', 0.03, 0, 4.2, v.slice(0, 3)),
    ]
  },
}

export const CALM_PIECES: readonly Score[] = [CALM, HARBOUR, WALTZ, SNOW, MORNING]

/** The pitch closest to `midi` that belongs to one of the pitch classes. */
function snap(midi: number, classes: readonly number[]): number {
  for (let d = 0; d < 12; d++) {
    if (classes.includes((midi + d) % 12)) return midi + d
    if (classes.includes((midi - d) % 12)) return midi - d
  }
  return midi
}

function melody(score: Score, chords: Chord[], random: () => number): Note[] {
  const { voice, gain, low, high, rests, rhythms } = score.melody
  const pick = () => rhythms[Math.floor(random() * (rhythms.length - 1))]
  // Two bars of rhythm, the first one again, then a long note to breathe on.
  const first = pick()
  const bars = [first, pick(), first, rhythms[rhythms.length - 1]]
  let pitch = Math.round(low + (high - low) * (0.3 + random() * 0.4))
  return bars.flatMap((rhythm, bar) =>
    rhythm.flatMap(([at, length], i) => {
      pitch += Math.round(random() * 8 - 4)
      if (pitch > high) pitch -= 5
      if (pitch < low) pitch += 5
      // Notes on the beat belong to the chord, those between may pass through the scale.
      const classes = i === 0 || at % 2 === 0 ? chords[bar].tones.map(t => (chords[bar].bass + t) % 12) : score.scale
      pitch = snap(pitch, classes)
      return i > 0 && random() < rests ? [] : notes(voice, gain * (0.85 + random() * 0.3), bar * score.beats + at, length, [pitch])
    }),
  )
}

/**
 * Four bars of endless music: the same numbers always give the same notes. Phrases follow the form
 * A A B A, so a tune comes back before the next one is made up; now and then the melody rests.
 */
export function composePhrase(seed: number, phrase: number, score: Score = CALM): Note[] {
  const verse = Math.floor(phrase / 4)
  const part = phrase % 4 === 2 ? 'b' : 'a'
  const chords = score.parts[part]
  const tune = randomFrom((seed + verse * 7919 + (part === 'b' ? 104729 : 0)) >>> 0)
  const detail = randomFrom((seed + phrase * 15485863) >>> 0)
  const backing = chords.flatMap((c, bar) =>
    score.backing(c, bar, chords[(bar + 1) % PHRASE_BARS], detail).map(n => ({ ...n, at: bar * score.beats + n.at })),
  )
  const resting = phrase === 0 || (verse % 3 === 2 && phrase % 4 === 1)
  const all = resting ? backing : [...backing, ...melody(score, chords, tune)]
  // Swing moves what lies between the beats.
  return all.map(n => (n.at % 1 === 0.5 ? { ...n, at: Math.floor(n.at) + score.swing } : n)).sort((a, b) => a.at - b.at)
}

/** Phrases of a calm piece (three to five minutes), before its last chord. */
const PIECE_PHRASES = 16

/** The endless calm music: the pieces take turns, each made up afresh. */
export function calmSection(seed: number, index: number): Section {
  const piece = Math.floor(index / (PIECE_PHRASES + 1))
  const phrase = index % (PIECE_PHRASES + 1)
  const n = CALM_PIECES.length
  const score = CALM_PIECES[(seed + (piece % n) * (1 + (Math.floor(seed / n) % (n - 1)))) % n]
  const section = (all: Note[], beats: number): Section => ({ notes: all.map(n => ({ ...n, gain: n.gain * score.level })).sort((a, b) => a.at - b.at), beats, tempo: score.tempo })
  if (phrase < PIECE_PHRASES) return section(composePhrase((seed + piece * 6997) >>> 0, phrase, score), PHRASE_BARS * score.beats)
  // Home, and a breath before the next piece.
  const home = score.parts.a[0]
  const v = voicing(home, 57)
  const last = [
    ...notes('bass', 0.18, 0, 6, [home.bass]),
    ...notes('pad', 0.05, 0, 7, v),
    ...[...v, v[0] + 12].flatMap((p, i) => notes(score.melody.voice, score.melody.gain * 0.7, i * 0.5, 5 - i * 0.5, [p + 12])),
  ]
  return section(last, 12)
}
