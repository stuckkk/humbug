/** The instruments of `instruments.ts`. */
export type Voice =
  | 'pad' | 'bell' | 'pluck' | 'bass'
  | 'rhodes' | 'vibes' | 'upright' | 'nylon' | 'steel' | 'chug' | 'twang' | 'flute' | 'clarinet' | 'trumpet'
  | 'kick' | 'snare' | 'rim' | 'hat' | 'ride' | 'brush' | 'swish' | 'shaker' | 'crackle'

/** Times and lengths are in beats from the start of the section. Drums have a pitch too, but ignore it. */
export interface Note {
  at: number
  length: number
  midi: number
  voice: Voice
  gain: number
}

/** A stretch of music; the next one starts after `beats`. */
export interface Section {
  notes: Note[]
  beats: number
  /** Beats per minute. */
  tempo: number
}

export const play = (voice: Voice, gain: number, at: number, length: number, ...pitches: number[]): Note[] => pitches.map(midi => ({ at, length, midi, voice, gain }))

/** Several hits of a drum: the times in beats, all equally loud. */
export const hits = (voice: Voice, gain: number, ...times: number[]): Note[] => times.map(at => ({ at, length: 0.25, midi: 60, voice, gain }))
