import type { MusicStyle } from '../settings/clientSettings'
import { sectionOf, type Theme } from './arrange'
import { CALM, composePhrase, PHRASE_BARS } from './compose'
import type { Section } from './notes'
import { bossa } from './themes/bossa'
import { jazz } from './themes/jazz'
import { lofi } from './themes/lofi'
import { noir } from './themes/noir'
import { swing } from './themes/swing'

export const THEMES: Record<Exclude<MusicStyle, 'calm'>, Theme> = { jazz, bossa, swing, lofi, noir }

export const tempoOf = (style: MusicStyle): number => (style === 'calm' ? CALM.tempo : THEMES[style].tempo)

/** The endless music of a style, one section at a time. */
export function musicSection(style: MusicStyle, seed: number, index: number): Section {
  return style === 'calm' ? { notes: composePhrase(seed, index), beats: PHRASE_BARS * CALM.beats } : sectionOf(THEMES[style], seed, index)
}
