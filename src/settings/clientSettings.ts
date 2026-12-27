import { useSyncExternalStore } from 'react'

export const MUSIC_STYLES = ['calm', 'jazz', 'bossa', 'swing', 'lofi', 'noir'] as const
export type MusicStyle = (typeof MUSIC_STYLES)[number]
/** Styles of the first version and what took their place. */
const FORMER_STYLES: Record<string, MusicStyle> = { lounge: 'jazz', tavern: 'swing', suspense: 'noir' }
export const MUSIC_VOLUMES = ['low', 'medium', 'high'] as const

/** How the cards look; the drawings are in src/ui/cards/decks. */
export const CARD_STYLES = ['woodcut', 'standard', 'brush', 'quiet', 'club', 'stitch'] as const
export type CardStyle = (typeof CARD_STYLES)[number]

/** Per-browser preferences (nothing here is sent to the server). */
export interface ClientSettings {
  cardStyle: CardStyle
  /** 'system' follows prefers-reduced-motion. */
  motion: 'system' | 'on' | 'off'
  sound: boolean
  /** Background music at the table. */
  music: boolean
  musicStyle: MusicStyle
  musicVolume: (typeof MUSIC_VOLUMES)[number]
  /** Vibrate on phones when it becomes your move. */
  vibrate: boolean
  /** Tap to raise a card, tap again to play it. Off: a single tap plays. */
  confirmPlay: boolean
}

const STORAGE_KEY = 'humbug-settings'

/** On touch screens a slip of the finger is easy, so cards are confirmed there unless turned off. */
const isTouch = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches

export function parseSettings(raw: string | null, touch = false): ClientSettings {
  let s: Partial<ClientSettings> = {}
  try {
    s = (JSON.parse(raw ?? '{}') ?? {}) as Partial<ClientSettings>
  } catch {
    // Unreadable: start over with the defaults.
  }
  const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)
  const oneOf = <T,>(v: unknown, all: readonly T[], fallback: T): T => (all.includes(v as T) ? (v as T) : fallback)
  return {
    cardStyle: oneOf(s.cardStyle, CARD_STYLES, 'woodcut'),
    motion: s.motion === 'on' || s.motion === 'off' ? s.motion : 'system',
    sound: bool(s.sound, true),
    music: bool(s.music, false),
    musicStyle: oneOf(FORMER_STYLES[String(s.musicStyle)] ?? s.musicStyle, MUSIC_STYLES, 'calm'),
    musicVolume: oneOf(s.musicVolume, MUSIC_VOLUMES, 'medium'),
    vibrate: bool(s.vibrate, true),
    confirmPlay: bool(s.confirmPlay, touch),
  }
}

function load(): ClientSettings {
  try {
    return parseSettings(localStorage.getItem(STORAGE_KEY), isTouch())
  } catch {
    return parseSettings(null, isTouch())
  }
}

let current = load()
const listeners = new Set<() => void>()

function applyMotion(): void {
  // CSS reads this attribute; 'system' leaves it to the media query.
  document.documentElement.dataset.motion = current.motion
}
if (typeof document !== 'undefined') applyMotion()

export const getSettings = (): ClientSettings => current

export function updateSettings(patch: Partial<ClientSettings>): void {
  current = { ...current, ...patch }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
    // Not remembered then; still applies to this page.
  }
  applyMotion()
  listeners.forEach(l => l())
}

/** Calls `listener` after every change; returns how to stop that. */
export function onSettingsChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSettings = (): ClientSettings => useSyncExternalStore(onSettingsChange, getSettings)

/** Whether animations should run (setting, or the system preference). */
export function motionEnabled(): boolean {
  if (current.motion !== 'system') return current.motion === 'on'
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
