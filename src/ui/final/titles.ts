import type { AnyView } from '../../games/registry'
import { courseClaims, foolClaims, gameClaims } from './claims'

/** Titles handed out at the end of a session; the texts are in `final.titles` and `final.why`. */
export const TITLES = [
  // Any game with points
  'phoenix', 'frontRunner', 'fallingStar', 'whisker', 'jackpot', 'crash', 'streak', 'rollercoaster', 'champion', 'lantern',
  'lateBloomer', 'nickOfTime', 'bridesmaid', 'superglue', 'muchAdo', 'doubles', 'alternating', 'oneHit', 'tiptoe', 'charity', 'tripped',
  // Doppelkopf
  'soloCrown', 'gloriousDefeat', 'oldLadies', 'rightSide',
  'foxThief', 'henhouse', 'charlie', 'kidnapper', 'fatCatch', 'bigMouth', 'calledIt', 'silence', 'secretAgent', 'justMarried', 'churchMouse',
  'samaritan', 'vacuum', 'trickless', 'trumpMagnet', 'grudge', 'freeRide',
  // Skat
  'oneShow', 'dare', 'grandManner', 'nothing', 'overbid', 'blindFlight', 'stillWaters',
  'boyBand', 'tailor', 'onTheDot', 'onePipShort', 'auctionFever', 'illPass', 'partyPooper', 'ownGoal', 'rubbish', 'openBook', 'brickWall',
  // Durak
  'foolsCap', 'encore', 'cleanSlate', 'firstOut', 'lastExit',
  'collector', 'bulkBuyer', 'returned', 'secondHelpings', 'bouncer', 'sledgehammer', 'hotPotato', 'lieDetector', 'criedHumbug', 'pinocchio', 'conArtist',
  // When nothing else fits
  'soul', 'salt', 'kibitzer', 'reserve', 'calm', 'scales', 'witness', 'snacks', 'supporting', 'radar', 'decoration',
] as const
export type Title = (typeof TITLES)[number]

/** Titles nobody has to earn: more than enough for a full table. */
export const FILLERS: readonly Title[] = ['soul', 'salt', 'kibitzer', 'reserve', 'calm', 'scales', 'witness', 'snacks', 'supporting', 'radar', 'decoration']

/** Teasing for those who lost; whoever won gets something else. */
const MOCKING: ReadonlySet<Title> = new Set<Title>(['crash', 'lantern', 'charity', 'tripped', 'bigMouth', 'grudge', 'dare', 'overbid', 'rubbish', 'foolsCap', 'encore', 'collector', 'bulkBuyer'])

export interface Award {
  seat: number
  title: Title
  /** The number in the explanation: rounds, points or times. */
  count: number
}

/** `strength` says how much a title tells about someone, roughly from 0 to 1. */
export type Add = (title: Title, seat: number, strength: number, count: number) => void

/** How far chance may move a strength up or down. */
const SWAY = 0.15

/** Titles that need no reason still win against a reason that says next to nothing. */
const FILLER = 0.22

/** A number from 0 to 1 that is always the same for the same text. */
function chance(text: string): number {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  // The last letters have to reach all bits.
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32
}

/** Places after each round; those with the same score share one. */
export const placesOf = (totals: readonly number[]): number[] => totals.map(s => 1 + totals.filter(x => x > s).length)

/** Steps in which the final sheet is told: everyone but a sole winner, the news, the headline. */
export const stepsOf = ({ scores }: { scores: readonly number[] }): number => scores.length + (placesOf(scores).filter(p => p === 1).length === 1 ? 1 : 2)

/**
 * One title for everyone, no title twice: the most telling ones are handed out first, with some chance so that
 * sessions differ. The chance comes from the scores, so the same session gives the same titles in every browser.
 */
export function awards(view: AnyView): Award[] {
  const session = view.history.map(r => r.totals.join()).join('/')
  const luck = (key: string) => chance(`${session}/${key}`)
  const places = placesOf(view.scores)
  const claims: (Award & { strength: number })[] = []
  const add: Add = (title, seat, strength, count) => {
    if (places[seat] === 1 && MOCKING.has(title)) return
    claims.push({ title, seat, strength: strength + (luck(title) - 0.5) * 2 * SWAY, count })
  }
  // Durak only counts who lost, so its scores make no story by themselves.
  if (view.game === 'durak') foolClaims(view, add)
  else courseClaims(view, add)
  gameClaims(view, add)
  for (const title of FILLERS) view.scores.forEach((_, seat) => add(title, seat, FILLER, view.history.length))
  // When several have earned the same title, nobody is preferred for sitting further up.
  const order = ({ title, seat }: Award) => luck(`${title}/${seat}`)
  claims.sort((a, b) => b.strength - a.strength || order(a) - order(b))
  const out: Award[] = []
  const given = new Set<Title>()
  for (const { seat, title, count } of claims) {
    if (out[seat] || given.has(title)) continue
    out[seat] = { seat, title, count }
    given.add(title)
  }
  return out
}
