import { randomFrom } from '../core/rng'
import type { MusicStyle } from '../settings/clientSettings'

export type Voice = 'pad' | 'bell' | 'pluck' | 'keys' | 'reed' | 'bass' | 'brush'

/** Times and lengths are in beats from the start of the phrase. */
export interface Note {
  at: number
  length: number
  midi: number
  voice: Voice
  gain: number
}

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
  /** Pitch classes the melody may use. */
  scale: number[]
  /** The chords of a phrase, one per bar. */
  parts: Record<'a' | 'b', Chord[]>
  melody: { voice: Voice; gain: number; low: number; high: number; rests: number; rhythms: Rhythm[] }
  /** What is played under the melody. */
  backing(chord: Chord, bar: number, next: Chord, random: () => number): Note[]
}

const chord = (bass: number, ...tones: number[]): Chord => ({ bass, tones })
const [MAJ7, MIN7, DOM9] = [
  [0, 4, 7, 11],
  [0, 3, 7, 10],
  [0, 4, 10, 14],
]

/** The chord's notes, each in the first octave above `low`. */
function voicing(c: Chord, low: number): number[] {
  return c.tones.map(t => low + ((((c.bass + t - low) % 12) + 12) % 12)).sort((a, b) => a - b)
}

const notes = (voice: Voice, gain: number, at: number, length: number, pitches: number[]): Note[] => pitches.map(midi => ({ at, length, midi, voice, gain }))

export const SCORES: Record<MusicStyle, Score> = {
  // Slow and open, in D.
  calm: {
    tempo: 64,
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
  },
  // A small bar late in the evening, in F.
  lounge: {
    tempo: 96,
    beats: 4,
    swing: 0.64,
    scale: [5, 7, 9, 10, 0, 2, 4],
    parts: {
      a: [chord(43, ...MIN7), chord(36, ...DOM9), chord(41, ...MAJ7), chord(38, ...MIN7)],
      b: [chord(46, ...MAJ7), chord(45, ...MIN7), chord(43, ...MIN7), chord(36, ...DOM9)],
    },
    melody: {
      voice: 'keys',
      gain: 0.15,
      low: 69,
      high: 86,
      rests: 0.2,
      rhythms: [
        [[0.5, 0.5], [1, 1], [2.5, 1.5]],
        [[0, 1], [1.5, 0.5], [2, 0.5], [2.5, 1]],
        [[1, 0.5], [1.5, 1.5], [3.5, 0.5]],
        [[0, 2.5]],
      ],
    },
    backing: (c, _bar, next, random) => {
      const v = voicing(c, 55)
      // The bass walks through the chord and steps into the next one.
      const walk = [c.bass, c.bass + c.tones[1], c.bass + 7, next.bass + (random() < 0.5 ? 1 : -1)]
      const comp = random() < 0.5 ? [1.5, 3] : [0, 2.5]
      return [
        ...walk.flatMap((p, i) => notes('bass', 0.22, i, 0.9, [p])),
        ...comp.flatMap(at => notes('keys', 0.06, at, 0.8, v)),
        ...[0, 1, 1.5, 2, 3, 3.5].flatMap(at => notes('brush', at % 2 === 1 ? 0.07 : 0.035, at, 0.2, [90])),
      ]
    },
  },
  // A waltz on the accordion, in G.
  tavern: {
    tempo: 138,
    beats: 3,
    swing: 0.5,
    scale: [7, 9, 11, 0, 2, 4, 6],
    parts: {
      a: [chord(43, 0, 4, 7), chord(48, 0, 4, 7), chord(38, 0, 4, 7, 10), chord(43, 0, 4, 7)],
      b: [chord(40, 0, 3, 7), chord(45, 0, 3, 7), chord(38, 0, 4, 7, 10), chord(43, 0, 4, 7)],
    },
    melody: {
      voice: 'reed',
      gain: 0.085,
      low: 67,
      high: 84,
      rests: 0.06,
      rhythms: [
        [[0, 1], [1, 1], [2, 1]],
        [[0, 2], [2, 1]],
        [[0, 1.5], [1.5, 0.5], [2, 1]],
        [[0, 0.5], [0.5, 0.5], [1, 1], [2, 1]],
      ],
    },
    backing: (c, bar) => [
      ...notes('bass', 0.26, 0, 0.8, [bar % 2 ? c.bass + 7 - (c.bass > 43 ? 12 : 0) : c.bass]),
      ...[1, 2].flatMap(at => notes('pluck', 0.1, at, 0.4, voicing(c, 59))),
    ],
  },
  // Somebody is bluffing, in A minor.
  suspense: {
    tempo: 104,
    beats: 4,
    swing: 0.5,
    scale: [9, 11, 0, 2, 4, 5, 8],
    parts: {
      a: [chord(45, 0, 3, 7), chord(41, ...MAJ7), chord(38, 0, 3, 7, 9), chord(40, 0, 4, 7, 10)],
      b: [chord(38, 0, 3, 7), chord(45, 0, 3, 7), chord(47, 0, 3, 6, 9), chord(40, 0, 4, 7, 10)],
    },
    melody: {
      voice: 'bell',
      gain: 0.11,
      low: 69,
      high: 88,
      rests: 0.3,
      rhythms: [
        [[0, 1.5], [1.5, 0.5], [2, 2]],
        [[2, 0.5], [2.5, 0.5], [3, 1]],
        [[0, 0.5], [0.5, 1.5], [3, 1]],
        [[0, 4]],
      ],
    },
    backing: (c, _bar, _next, random) => [
      ...notes('pad', 0.05, 0, 4.1, voicing(c, 52)),
      ...Array.from({ length: 8 }, (_, i) => i / 2).flatMap(at => notes('pluck', at % 2 === 0 ? 0.17 : 0.09, at, 0.4, [c.bass + (at === 3.5 ? 7 : 0)])),
      ...[1, 3].flatMap(at => (random() < 0.7 ? notes('brush', 0.04, at, 0.1, [96]) : [])),
    ],
  },
}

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
export function composePhrase(style: MusicStyle, seed: number, phrase: number): Note[] {
  const score = SCORES[style]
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
