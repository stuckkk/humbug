import { randomFrom } from '../core/rng'
import type { Note, Section, Voice } from './notes'

/** Everything here counts four beats to the bar. */
export const BAR = 4

export interface Chord {
  at: number
  beats: number
  /** Pitch class of the root. */
  root: number
  /** Semitones above the root. */
  tones: number[]
  /** Notes a melody can pass through, as semitones above the root. */
  scale: number[]
  /** What a piano plays over a bass: the notes that give the chord its colour. */
  colour: number[]
}

const PITCH: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
const pitchClass = (letter: string, sign = ''): number => (PITCH[letter.toLowerCase()] + (sign === '#' || sign === 's' ? 1 : sign ? -1 : 0) + 12) % 12

const MAJOR = [0, 2, 4, 7, 9, 11]
const DORIAN = [0, 2, 3, 5, 7, 9, 10]
const DOMINANT = [0, 2, 4, 7, 9, 10]
const QUALITY: Record<string, Pick<Chord, 'tones' | 'scale' | 'colour'>> = {
  6: { tones: [0, 4, 7, 9], scale: MAJOR, colour: [4, 7, 9, 14] },
  maj7: { tones: [0, 4, 7, 11], scale: MAJOR, colour: [4, 7, 11, 14] },
  maj9: { tones: [0, 4, 7, 11, 2], scale: MAJOR, colour: [4, 7, 11, 14] },
  m6: { tones: [0, 3, 7, 9], scale: [0, 2, 3, 5, 7, 9], colour: [3, 7, 9, 14] },
  m7: { tones: [0, 3, 7, 10], scale: DORIAN, colour: [3, 7, 10, 14] },
  m9: { tones: [0, 3, 7, 10, 2], scale: DORIAN, colour: [3, 7, 10, 14] },
  m7b5: { tones: [0, 3, 6, 10], scale: [0, 3, 5, 6, 8, 10], colour: [3, 6, 10, 12] },
  7: { tones: [0, 4, 7, 10], scale: DOMINANT, colour: [4, 7, 10, 14] },
  9: { tones: [0, 4, 7, 10, 2], scale: DOMINANT, colour: [4, 7, 10, 14] },
  13: { tones: [0, 4, 7, 10, 2, 9], scale: DOMINANT, colour: [4, 9, 10, 14] },
  '7b9': { tones: [0, 4, 7, 10, 1], scale: [0, 1, 4, 5, 7, 8, 10], colour: [4, 7, 10, 13] },
}

/** Reads a chord chart: bars separated by "|", chords within a bar share it evenly. */
export function chart(text: string): Chord[] {
  return text.split('|').flatMap((bar, i) => {
    const names = bar.trim().split(/\s+/)
    return names.map((name, k) => {
      const m = /^([A-G])([b#]?)(.*)$/.exec(name)
      const quality = m && QUALITY[m[3]]
      if (!m || !quality) throw new Error(`not a chord: ${name}`)
      const beats = BAR / names.length
      return { at: i * BAR + k * beats, beats, root: pitchClass(m[1], m[2]), ...quality }
    })
  })
}

export interface Tone {
  at: number
  length: number
  midi: number
}

/** Reads a melody: "ef5:3" is an E flat held for three eighths, "-:2" a rest, "|" a bar line. */
export function tune(text: string): Tone[] {
  const out: Tone[] = []
  text.split('|').forEach((bar, i) => {
    let at = 0
    for (const word of bar.trim().split(/\s+/)) {
      const m = /^(?:-|([a-g])([fs]?)(\d)):(\d)$/.exec(word)
      if (!m) throw new Error(`not a note: ${word}`)
      const length = Number(m[4]) / 2
      if (m[1]) out.push({ at: i * BAR + at, length, midi: 12 * (Number(m[3]) + 1) + PITCH[m[1]] + (m[2] === 's' ? 1 : m[2] === 'f' ? -1 : 0) })
      at += length
    }
    if (at !== BAR) throw new Error(`bar ${i + 1} has ${at} beats: ${bar}`)
  })
  return out
}

export const chordAt = (chords: readonly Chord[], at: number): Chord => chords.findLast(c => c.at <= at + 1e-6) ?? chords[0]

const has = (c: Chord, steps: readonly number[], midi: number): boolean => steps.some(s => (c.root + s) % 12 === ((midi % 12) + 12) % 12)
export const inChord = (c: Chord, midi: number): boolean => has(c, c.tones, midi)

/** The lowest note of a pitch class from `low` up. */
export const from = (low: number, pc: number): number => low + ((((pc - low) % 12) + 12) % 12)

/** Voices a row of chords so that every hand moves as little as possible. */
export function voicings(chords: readonly Chord[], low: number): number[][] {
  let last: number[] | null = null
  return chords.map(c => {
    const shapes = Array.from({ length: 8 }, (_, i) => c.colour.map(t => from(low - 3 + i, c.root + t)).sort((a, b) => a - b))
    const centre = low + 6
    const cost = (v: number[]): number => {
      const middle = v.reduce((a, b) => a + b, 0) / v.length
      const move = last ? v.reduce((sum, p, i) => sum + Math.abs(p - last![i]), 0) : 0
      // Seconds at the bottom sound muddy.
      return move + Math.abs(middle - centre) * 0.8 + (v[1] - v[0] < 3 ? 2 : 0)
    }
    last = shapes.reduce((a, b) => (cost(b) < cost(a) ? b : a))
    return last
  })
}

const pickFrom = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)]

/** Four steady notes to the bar that walk through each chord and lead into the next one. */
export function walk(chords: readonly Chord[], next: Chord, low: number, random: () => number): Tone[] {
  const out: Tone[] = []
  let pitch = from(low, chords[0].root)
  chords.forEach((c, i) => {
    const target = chords[i + 1] ?? next
    const goal = [from(low, target.root), from(low, target.root) + 12].reduce((a, b) => (Math.abs(b - pitch) < Math.abs(a - pitch) ? b : a))
    const root = [from(low, c.root), from(low, c.root) + 12].reduce((a, b) => (Math.abs(b - pitch) < Math.abs(a - pitch) ? b : a))
    pitch = root
    const up = goal >= root
    for (let b = 0; b < c.beats; b++) {
      if (b > 0 && b === c.beats - 1) pitch = goal + (random() < 0.7 ? (up ? -1 : 1) : up ? -2 : 2)
      else if (b > 0) {
        const steps = [1, 2, 3, 4, 5].map(d => pitch + (up === (b === 1 || random() < 0.7) ? d : -d)).filter(p => p >= low && p <= low + 19)
        pitch = steps.find(p => has(c, c.tones.slice(0, 4), p)) ?? from(low, c.root + c.tones[2])
      }
      out.push({ at: c.at + b, length: 0.92, midi: pitch })
    }
    pitch = goal
  })
  return out
}

/** Rhythms for two bars of solo in eighths: x starts a note, - holds it, . rests. */
const PHRASES = [
  '.xxxxxxx x--.....',
  'x-xx-xxx xx--....',
  '..xxx-x- xxx--...',
  '.xx-xx-x x---....',
  'x--x--xx x-x-----',
  '...xxxxx xxxx----',
  '.x-x-x-x -xx-....',
]
const CALM_PHRASES = ['..x-x--- x-----..', '.x-x---- ..x-x---', 'x---x-x- x-------', '..xxx--- --x-----', '.x--x--x --------']

export interface SoloStyle {
  low: number
  high: number
  /** Sparse phrases with long notes. */
  calm?: boolean
}

/**
 * A solo over the chords. Rhythms come back like a question and its answer; notes on the beat belong to
 * the chord, and those between lead to the next one by step or from a half tone away.
 */
export function solo(chords: readonly Chord[], beats: number, style: SoloStyle, random: () => number): Tone[] {
  const bank = style.calm ? CALM_PHRASES : PHRASES
  const [ask, answer] = [pickFrom(bank, random), pickFrom(bank, random)]
  const plan = [ask, answer, ask, pickFrom(bank, random)]
  const starts: { at: number; length: number }[] = []
  for (let cell = 0; cell * 2 * BAR < beats; cell++) {
    const rhythm = plan[cell % plan.length].replace(' ', '')
    for (let i = 0; i < rhythm.length; i++) {
      if (rhythm[i] !== 'x') continue
      let length = 1
      while (rhythm[i + length] === '-') length++
      const at = cell * 2 * BAR + i / 2
      if (at < beats) starts.push({ at, length: Math.min(length / 2, beats - at) })
    }
  }
  const { low, high } = style
  const heavy = (n: { at: number; length: number }) => n.at % 1 === 0 || n.length >= 1
  let pitch = Math.round(low + (high - low) * (0.35 + random() * 0.3))
  let up = random() < 0.5
  const line: Tone[] = starts.map(n => ({ ...n, midi: 0 }))
  for (const n of line) {
    if (!heavy(n)) continue
    const c = chordAt(chords, n.at)
    if (pitch > high - 4) up = false
    else if (pitch < low + 4) up = true
    else if (random() < 0.28) up = !up
    const reach = [1, 2, 3, 4, 5, 6, 7].map(d => pitch + (up ? d : -d)).filter(p => inChord(c, p) && p >= low && p <= high)
    pitch = reach[random() < 0.75 ? 0 : Math.min(1, reach.length - 1)] ?? nearest(c, c.tones, pitch, low, high)
    n.midi = pitch
  }
  line.forEach((n, i) => {
    if (n.midi) return
    const c = chordAt(chords, n.at)
    const before = line[i - 1]?.midi
    const target = line.slice(i).find(t => t.midi)?.midi ?? pitch
    const gap = before ? target - before : 0
    const side = gap === 0 ? (random() < 0.5 ? 1 : -1) : -Math.sign(gap)
    if (random() < 0.25 && target + side >= low && target + side <= high) n.midi = target + side
    else {
      const steps = [1, 2, 3].map(d => target + side * d).filter(p => has(c, c.scale, p) && p !== before && p >= low && p <= high)
      n.midi = steps[0] ?? nearest(c, c.scale, target, low, high)
    }
  })
  return line
}

function nearest(c: Chord, steps: readonly number[], midi: number, low: number, high: number): number {
  for (let d = 0; d < 12; d++) for (const p of [midi + d, midi - d]) if (p >= low && p <= high && has(c, steps, p)) return p
  return midi
}

/** Plays a written melody a little more freely: some long notes come late or are led into. */
export function loosen(line: readonly Tone[], chords: readonly Chord[], random: () => number): Tone[] {
  return line.flatMap((n, i) => {
    const r = random()
    if (n.length >= 1.5 && r < 0.18) return [{ ...n, at: n.at + 0.5, length: n.length - 0.5 }]
    const before = line[i - 1]
    const free = before ? n.at - before.at >= 1 : n.at >= 0.5
    if (n.length >= 1 && n.at % 1 === 0 && free && r > 0.8) {
      const c = chordAt(chords, n.at - 0.5)
      const lead = [1, 2].map(d => n.midi - d).find(p => has(c, c.scale, p)) ?? n.midi - 1
      return [{ at: n.at - 0.5, length: 0.45, midi: lead }, n]
    }
    return [n]
  })
}

/** Keeps a line from overlapping itself, as on a wind instrument. */
export const single = (line: readonly Tone[]): Tone[] => line.map((n, i) => (line[i + 1] ? { ...n, length: Math.max(0.2, Math.min(n.length, line[i + 1].at - n.at)) } : n))

export const voiced = (line: readonly Tone[], voice: Voice, gain: number): Note[] => line.map(n => ({ ...n, voice, gain }))

/* ---- Pieces ------------------------------------------------------------------------------------ */

export type Part = 'intro' | 'a' | 'a2' | 'b' | 'end'
export type Role = 'intro' | 'head' | 'solo' | 'end'

/** Chords and melody. */
export interface Written {
  chords: string
  melody: string
}

export type Form = readonly (readonly [Part, Role])[]

export interface Tune {
  /** `a2` is the A part with its closing bars. */
  parts: Record<'a' | 'a2' | 'b', Written>
  intro: string
  /** The last chord rings out. */
  end: string
  /** What sets this piece apart from the others of its style. */
  tempo?: number
  form?: Form
  /** Who plays the written melody. */
  voice?: keyof typeof LEADS
  /** Softer: the rhythm section holds back. */
  soft?: boolean
  /** Volume against the other pieces, to make up for fewer or quieter instruments. */
  level?: number
}

/** Instruments that can carry a melody, and how loud they are to sound alike. */
const LEADS = { vibes: 0.15, rhodes: 0.15, nylon: 0.24, steel: 0.25, twang: 0.2, flute: 0.105, clarinet: 0.1, trumpet: 0.1 } as const

/** A part with other last bars. */
export function closing(part: Written, chords: string, melody: string): Written {
  const swap = (text: string, tail: string) => [...text.split('|').slice(0, -tail.split('|').length), tail].map(s => s.trim()).join(' | ')
  return { chords: swap(part.chords, chords), melody: swap(part.melody, melody) }
}

/** Theme, a full round of solos, theme and solo again: for the quicker pieces. */
export const LONG_FORM: Form = [
  ['intro', 'intro'],
  ['a', 'head'], ['a2', 'head'], ['b', 'head'], ['a2', 'head'],
  ['a', 'solo'], ['a2', 'solo'], ['b', 'solo'], ['a2', 'solo'],
  ['b', 'head'], ['a2', 'head'],
  ['a', 'solo'], ['a2', 'solo'],
  ['b', 'head'], ['a2', 'head'],
  ['end', 'end'],
]

/** One short solo in the middle: for the slow ones. */
export const SHORT_FORM: Form = [
  ['intro', 'intro'],
  ['a', 'head'], ['a2', 'head'], ['b', 'head'], ['a2', 'head'],
  ['a', 'solo'], ['b', 'head'], ['a2', 'head'],
  ['end', 'end'],
]

export interface Moment {
  part: Part
  role: Role
  chords: Chord[]
  /** The chord after this section. */
  next: Chord
  bars: number
  /** 0 to 1: how far into the piece; arrangements build up with it. */
  progress: number
  /** Which time round within the piece, for swapping instruments. */
  turn: number
  soft: boolean
  random: () => number
}

export interface Theme {
  tempo: number
  /** Volume of the whole band, so that all styles sound about as loud. */
  level: number
  /** Where the middle of a beat (or of half a beat, see `fine`) falls; more than a half swings. */
  swing: number
  /** Swing the sixteenths instead of the eighths. */
  fine?: boolean
  tunes: Tune[]
  /** A piece from start to end. */
  form: Form
  /** Silence after a piece, in bars. */
  pause: number
  /** Rhythm section. */
  backing(m: Moment): Note[]
  /** Who plays the melody, and how. */
  lead(line: Tone[], m: Moment): Note[]
  /** Range of the solos. */
  soloing(m: Moment): SoloStyle
}

/** Moves what lies between the beats. */
function swung(at: number, theme: Theme): number {
  const unit = theme.fine ? 0.5 : 1
  const whole = Math.floor(at / unit + 1e-9)
  const f = at / unit - whole
  const g = f <= 0.5 ? f * 2 * theme.swing : theme.swing + (f - 0.5) * 2 * (1 - theme.swing)
  return (whole + g) * unit
}

const formOf = (theme: Theme, written: Tune): Form => written.form ?? theme.form

/** Which piece a section belongs to. All pieces are heard before the first one returns, in an order that depends on the seed. */
export function locate(theme: Theme, seed: number, index: number): { piece: number; step: number; written: Tune } {
  const n = theme.tunes.length
  // Steps of any size visit every piece, since there are five.
  const stride = 1 + (Math.floor(seed / n) % Math.max(1, n - 1))
  const tuneOf = (piece: number) => theme.tunes[(seed + (piece % n) * stride) % n]
  const cycle = theme.tunes.reduce((sum, t) => sum + formOf(theme, t).length, 0)
  let piece = Math.floor(index / cycle) * n
  let step = index % cycle
  while (step >= formOf(theme, tuneOf(piece)).length) step -= formOf(theme, tuneOf(piece++)).length
  return { piece, step, written: tuneOf(piece) }
}

const DRUMS: ReadonlySet<Voice> = new Set<Voice>(['kick', 'snare', 'rim', 'hat', 'ride', 'brush', 'swish', 'shaker'])

/** One section of an endless row of pieces: the same numbers always give the same notes. */
export function sectionOf(theme: Theme, seed: number, index: number): Section {
  const { piece, step, written } = locate(theme, seed, index)
  const form = formOf(theme, written)
  const [part, role] = form[step]
  const source = (p: Part) => chart(p === 'intro' || p === 'end' ? written[p] : written.parts[p].chords)
  const chords = source(part)
  const following = form[step + 1]
  const random = randomFrom((seed * 31 + index * 15485863 + 7) >>> 0)
  const bars = chords.reduce((n, c) => Math.max(n, c.at + c.beats), 0) / BAR
  const moment: Moment = {
    part,
    role,
    chords,
    next: following ? source(following[0])[0] : chords[chords.length - 1],
    bars,
    progress: step / (form.length - 1),
    turn: piece + form.slice(1, step + 1).filter(([, r], i) => r !== form[i][1]).length,
    soft: written.soft ?? false,
    random,
  }
  let line: Tone[] = []
  if (role === 'head' && (part === 'a' || part === 'a2' || part === 'b')) {
    const melody = tune(written.parts[part].melody)
    line = moment.progress > 0.5 ? loosen(melody, chords, random) : melody
  } else if (role === 'solo') line = solo(chords, bars * BAR, theme.soloing(moment), random)
  const beats = bars * BAR
  // Some solos begin with the drummer sitting out.
  const quiet = role === 'solo' && random() < 0.35 ? beats / 2 : 0
  const lead = role === 'head' && written.voice ? voiced(single(line), written.voice, LEADS[written.voice]) : theme.lead(single(line), moment)
  const notes = [...theme.backing(moment).filter(n => n.at >= quiet || !DRUMS.has(n.voice)), ...lead]
    .map(n => {
      // Nobody is exactly on time or equally loud twice.
      const at = swung(n.at, theme) + (random() - 0.5) * 0.024
      return { ...n, at: Math.min(beats - 0.01, Math.max(0, at)), gain: n.gain * theme.level * (written.level ?? 1) * (0.88 + random() * 0.24) }
    })
    .sort((a, b) => a.at - b.at)
  return { notes, beats: beats + (part === 'end' ? theme.pause * BAR : 0), tempo: written.tempo ?? theme.tempo }
}

/** Seconds from the first note of a piece to the end of its last chord. */
export function pieceSeconds(theme: Theme, tune: number): number {
  const only = { ...theme, tunes: [theme.tunes[tune]] }
  const sections = formOf(theme, theme.tunes[tune]).map((_, i) => sectionOf(only, 0, i))
  return ((sections.reduce((n, s) => n + s.beats, 0) - theme.pause * BAR) * 60) / sections[0].tempo
}
