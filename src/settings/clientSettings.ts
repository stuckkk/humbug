import { useSyncExternalStore } from 'react'

/** Per-browser preferences (nothing here is sent to the server). */
export interface ClientSettings {
  /** 'system' follows prefers-reduced-motion. */
  motion: 'system' | 'on' | 'off'
  sound: boolean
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
  return {
    motion: s.motion === 'on' || s.motion === 'off' ? s.motion : 'system',
    sound: bool(s.sound, true),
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

export function useSettings(): ClientSettings {
  return useSyncExternalStore(l => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, getSettings)
}

/** Whether animations should run (setting, or the system preference). */
export function motionEnabled(): boolean {
  if (current.motion !== 'system') return current.motion === 'on'
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
