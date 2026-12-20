import type { GameId } from '../core/ids'
import { DDV_OPTIONS, DEFAULT_OPTIONS as DOKO } from '../games/doppelkopf/rules'
import { BLUFF_OPTIONS, DEFAULT_OPTIONS as DURAK } from '../games/durak/rules'
import { DEFAULT_OPTIONS as SKAT, PUB_OPTIONS } from '../games/skat/rules'

export type RawOptions = Record<string, unknown>

/** How the options of each game are shown; `needs` names switches that must be on. */
export interface Field {
  key: string
  choices?: number[]
  needs?: string[]
}

export const FIELDS: Record<GameId, Field[]> = {
  doppelkopf: [
    { key: 'rounds', choices: [4, 8, 12, 16, 24] },
    { key: 'nines' },
    { key: 'secondTenWins' },
    { key: 'lastTrickFirstTen', needs: ['secondTenWins'] },
    { key: 'charlieCaught' },
    { key: 'pigs' },
    { key: 'superPigs', needs: ['pigs', 'nines'] },
    { key: 'poverty' },
    { key: 'throwNines', needs: ['nines'] },
    { key: 'bock' },
    { key: 'mandatorySolo' },
  ],
  skat: [
    { key: 'rounds', choices: [3, 6, 9, 12, 18, 36] },
    { key: 'kontra' },
    { key: 'ramsch' },
    { key: 'passSkat', needs: ['ramsch'] },
    { key: 'bock' },
    { key: 'seegerFabian' },
  ],
  durak: [
    { key: 'rounds', choices: [1, 3, 5, 10, 15] },
    { key: 'deck', choices: [24, 36, 52] },
    { key: 'passing' },
    { key: 'neighbours' },
    { key: 'bluffing' },
    { key: 'firstFive' },
    { key: 'durakDefends' },
  ],
}

export const PRESETS: Record<GameId, { id: string; options: RawOptions }[]> = {
  doppelkopf: [
    { id: 'house', options: { ...DOKO } },
    { id: 'ddv', options: { ...DDV_OPTIONS } },
  ],
  skat: [
    { id: 'isko', options: { ...SKAT } },
    { id: 'pub', options: { ...PUB_OPTIONS } },
  ],
  durak: [
    { id: 'throwIn', options: { ...DURAK } },
    { id: 'passing', options: { ...DURAK, passing: true } },
    { id: 'humbug', options: { ...BLUFF_OPTIONS } },
  ],
}

/** The preset these options equal (the number of rounds aside), if any. */
export function presetOf(game: GameId, options: RawOptions): string | null {
  const match = PRESETS[game].find(p => Object.entries(p.options).every(([k, v]) => k === 'rounds' || options[k] === v))
  return match?.id ?? null
}
