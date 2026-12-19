export const GAME_IDS = ['doppelkopf', 'skat', 'durak'] as const
export type GameId = (typeof GAME_IDS)[number]
