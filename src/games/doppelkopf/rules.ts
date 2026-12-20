import { buildDeck, type Card, type Rank, type Suit } from '../../core/cards'
import { asObject, boolOr, intOr } from '../../core/game'
import type { TrickRules } from '../../core/trick'
import type { DokoGame, DokoOptions, Level, Party, Reservation, ScoreItem, Solo } from './types'

export const SEATS = 4

export const DEFAULT_OPTIONS: DokoOptions = {
  nines: true,
  secondTenWins: true,
  lastTrickFirstTen: false,
  charlieCaught: true,
  pigs: true,
  superPigs: false,
  poverty: true,
  throwNines: false,
  bock: false,
  mandatorySolo: false,
  rounds: 8,
}

export const DDV_OPTIONS: DokoOptions = {
  nines: true,
  secondTenWins: false,
  lastTrickFirstTen: false,
  charlieCaught: false,
  pigs: false,
  superPigs: false,
  poverty: false,
  throwNines: false,
  bock: false,
  mandatorySolo: true,
  rounds: 24,
}

export function normalizeOptions(raw: unknown): DokoOptions {
  const o = asObject(raw)
  const d = DEFAULT_OPTIONS
  const nines = boolOr(o.nines, d.nines)
  const secondTenWins = boolOr(o.secondTenWins, d.secondTenWins)
  const pigs = boolOr(o.pigs, d.pigs)
  const mandatorySolo = boolOr(o.mandatorySolo, d.mandatorySolo)
  return {
    nines,
    secondTenWins,
    lastTrickFirstTen: secondTenWins && boolOr(o.lastTrickFirstTen, d.lastTrickFirstTen),
    charlieCaught: boolOr(o.charlieCaught, d.charlieCaught),
    pigs,
    superPigs: pigs && nines && boolOr(o.superPigs, d.superPigs),
    poverty: boolOr(o.poverty, d.poverty),
    throwNines: nines && boolOr(o.throwNines, d.throwNines),
    bock: boolOr(o.bock, d.bock),
    mandatorySolo,
    rounds: intOr(o.rounds, mandatorySolo ? SEATS : 1, 48, d.rounds),
  }
}

export function dokoDeck(options: DokoOptions): Card[] {
  return buildDeck(options.nines ? ['9', '10', 'J', 'Q', 'K', 'A'] : ['10', 'J', 'Q', 'K', 'A'], 2)
}

const SOLO_SUIT: Partial<Record<DokoGame, Suit>> = {
  soloClubs: 'clubs',
  soloSpades: 'spades',
  soloHearts: 'hearts',
  soloDiamonds: 'diamonds',
}
const SUIT_POWER: Record<Suit, number> = { diamonds: 0, hearts: 1, spades: 2, clubs: 3 }
const PLAIN: Partial<Record<Rank, number>> = { '9': 0, J: 1, Q: 2, K: 3, '10': 4, A: 5 }

export const isSolo = (g: DokoGame | Reservation): g is Solo => g.startsWith('solo')

/** Games with the ordinary trumps, in which pigs count. */
export const isNormalTrump = (g: DokoGame): boolean => g === 'normal' || g === 'wedding' || g === 'poverty'

export function dokoRules(game: DokoGame, options: DokoOptions, pigs = false, superPigs = false): TrickRules {
  if (game === 'soloQueens' || game === 'soloJacks' || game === 'soloNone') {
    const trumpRank = game === 'soloQueens' ? 'Q' : game === 'soloJacks' ? 'J' : null
    return {
      group: c => (c.rank === trumpRank ? 'trump' : c.suit),
      power: c => (c.rank === trumpRank ? SUIT_POWER[c.suit] : PLAIN[c.rank]!),
    }
  }
  const trumpSuit = SOLO_SUIT[game] ?? 'diamonds'
  const isTen = (c: Card) => c.suit === 'hearts' && c.rank === '10'
  return {
    group: c => (c.suit === trumpSuit || c.rank === 'Q' || c.rank === 'J' || isTen(c) ? 'trump' : c.suit),
    power: c => {
      if (isTen(c)) return 50
      if (c.rank === 'Q') return 40 + SUIT_POWER[c.suit]
      if (c.rank === 'J') return 30 + SUIT_POWER[c.suit]
      if (c.suit === 'diamonds' && pigs && c.rank === 'A') return 60
      if (c.suit === 'diamonds' && superPigs && c.rank === '9') return 70
      return PLAIN[c.rank]!
    },
    secondWins: (c, last) => options.secondTenWins && isTen(c) && !(last && options.lastTrickFirstTen),
  }
}

export const isFox = (c: Card): boolean => c.suit === 'diamonds' && c.rank === 'A'
export const isClubQueen = (c: Card): boolean => c.suit === 'clubs' && c.rank === 'Q'
export const isCharlie = (c: Card): boolean => c.suit === 'clubs' && c.rank === 'J'

/** Cards a player must still hold to announce `level`. */
export function cardsNeeded(level: Level, options: DokoOptions, clarifiedIn: number | null): number {
  return (options.nines ? 12 : 10) - level - Math.max(0, (clarifiedIn ?? 1) - 1)
}

/** Points a side may not exceed for each step after Re/Kontra: no 90, no 60, no 30. */
const STEP = [90, 60, 30]

export interface Outcome {
  points: Record<Party, number>
  tricks: Record<Party, number>
  announced: Record<Party, Level>
  solo: boolean
  /** Special points won by each side (normal games). */
  specials: { code: string; side: Party }[]
}

const other = (p: Party): Party => (p === 're' ? 'kontra' : 're')

function reachedGoal(side: Party, o: Outcome): boolean {
  const mine = o.announced[side]
  const theirs = o.announced[other(side)]
  if (mine === 5) return o.tricks[other(side)] === 0
  if (mine >= 2) return o.points[side] > 240 - STEP[mine - 2]
  if (theirs === 5) return o.tricks[side] > 0
  if (theirs >= 2) return o.points[side] >= STEP[theirs - 2]
  const onlyKontra = o.announced.kontra > 0 && o.announced.re === 0
  return o.points[side] >= ((side === 're') === onlyKontra ? 120 : 121)
}

/** The whole score sheet of a round (TSR 7.1 and 7.2). `value` is positive if Re did better. */
export function scoreRound(o: Outcome): { winner: Party | null; items: ScoreItem[]; value: number } {
  const winner = reachedGoal('re', o) ? 're' : reachedGoal('kontra', o) ? 'kontra' : null
  const items: ScoreItem[] = []
  const add = (side: Party, code: string, points = 1) => items.push({ code, side, points })

  if (winner) add(winner, 'won')
  for (const side of ['re', 'kontra'] as const) {
    const low = other(side)
    const to = winner ?? side
    STEP.forEach(limit => o.points[low] < limit && add(to, `under${limit}`))
    if (o.tricks[low] === 0) add(to, 'schwarz')
  }
  if (winner) {
    for (const side of ['re', 'kontra'] as const) {
      const level = o.announced[side]
      if (level >= 1) add(winner, side === 're' ? 'saidRe' : 'saidKontra', 2)
      ;['said90', 'said60', 'said30', 'saidSchwarz'].forEach((code, i) => level >= i + 2 && add(winner, code))
    }
  }
  for (const side of ['re', 'kontra'] as const) {
    const against = o.announced[other(side)]
    ;[120, 90, 60, 30].forEach((reach, i) => against >= i + 2 && o.points[side] >= reach && add(side, `reached${reach}`))
  }
  if (!o.solo) {
    if (winner === 'kontra') add('kontra', 'againstQueens')
    for (const s of o.specials) add(s.side, s.code)
  }
  const value = items.reduce((sum, i) => sum + (i.side === 're' ? i.points : -i.points), 0)
  return { winner, items, value }
}
