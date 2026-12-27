import type { BaseRecord } from '../../core/game'
import type { AnyView } from '../../games/registry'

/** Titles handed out at the end of a session; the texts are in `final.titles`. */
export const TITLES = [
  // Any game
  'phoenix', 'frontRunner', 'fallingStar', 'whisker', 'jackpot', 'crash', 'streak', 'rollercoaster', 'champion', 'lantern',
  // Doppelkopf
  'soloCrown', 'gloriousDefeat', 'oldLadies', 'rightSide',
  // Skat
  'oneShow', 'dare', 'grandManner', 'nothing', 'overbid', 'blindFlight', 'stillWaters',
  // Durak
  'foolsCap', 'encore', 'cleanSlate', 'firstOut', 'lastExit',
  // When nothing else fits
  'soul', 'salt', 'kibitzer', 'reserve', 'calm', 'scales',
] as const
export type Title = (typeof TITLES)[number]

/** Titles nobody has to earn: enough for a full table. */
const FILLERS: readonly Title[] = ['soul', 'salt', 'kibitzer', 'reserve', 'calm', 'scales']

export interface Award {
  seat: number
  title: Title
  /** The number in the explanation: rounds, points or times. */
  count: number
}

/** `strength` says how much a title tells about someone, roughly from 0 to 1. */
interface Claim extends Award {
  strength: number
}

const times = <T>(list: readonly T[], test: (x: T) => boolean): number => list.filter(test).length

/** Places after each round; those with the same score share one. */
export const placesOf = (totals: readonly number[]): number[] => totals.map(s => 1 + times(totals, x => x > s))

/** Steps in which the final sheet is told: everyone but a sole winner, the news, the headline. */
export const stepsOf = ({ scores }: { scores: readonly number[] }): number => scores.length + (times(placesOf(scores), p => p === 1) === 1 ? 1 : 2)

/** The longest row of rounds that pass the test. */
function longest(history: readonly BaseRecord[], test: (r: BaseRecord) => boolean): number {
  let best = 0
  let run = 0
  for (const r of history) best = Math.max(best, (run = test(r) ? run + 1 : 0))
  return best
}

/** Seats that have the highest count, if it reaches `least`. */
function most(counts: readonly number[], least: number): number[] {
  const top = Math.max(...counts)
  return top < least ? [] : counts.flatMap((n, i) => (n === top ? [i] : []))
}

type Add = (title: Title, seat: number, strength: number, count: number) => void

/** How the scores moved, in any game with points. */
function courseClaims(view: AnyView, add: Add): void {
  const { history, scores } = view
  const rounds = history.length
  const seats = scores.map((_, i) => i)
  const places = history.map(r => placesOf(r.totals))
  const final = placesOf(scores)
  const last = Math.max(...final)
  const leaders = times(final, p => p === 1)
  if (rounds >= 3) {
    for (const s of seats) {
      const bottom = places.findLastIndex(p => p[s] === seats.length)
      if (final[s] === 1 && bottom >= 0) add('phoenix', s, 1, bottom + 1)
      const ahead = (p: number[]) => p[s] === 1 && times(p, x => x === 1) === 1
      if (places.every(ahead)) add('frontRunner', s, 0.95, rounds)
      // Leading after the first deal or two is no great height to fall from.
      const lead = places.findLastIndex(ahead)
      if (lead + 1 >= rounds / 3 && final[s] > seats.length / 2) add('fallingStar', s, 0.8 + 0.15 * (lead / rounds), lead + 1)
      const run = longest(history, r => r.deltas[s] > 0)
      if (run >= 3) add('streak', s, 0.35 + 0.1 * run, run)
      const moves = times(places.slice(1), p => p[s] !== places[places.indexOf(p) - 1][s])
      if (rounds >= 5 && moves >= rounds / 2) add('rollercoaster', s, 0.4 + 0.3 * (moves / rounds), moves)
    }
  }
  if (rounds >= 2) {
    const all = history.flatMap(r => r.deltas)
    const [high, low] = [Math.max(...all), Math.min(...all)]
    for (const s of seats) {
      if (high > 0 && history.some(r => r.deltas[s] === high)) add('jackpot', s, 0.62, high)
      if (low < 0 && history.some(r => r.deltas[s] === low)) add('crash', s, 0.6, -low)
    }
  }
  const second = seats.filter(s => final[s] === 2)
  const spread = Math.max(...scores) - Math.min(...scores)
  if (leaders === 1 && second.length === 1) {
    const gap = Math.max(...scores) - scores[second[0]]
    if (gap <= spread * 0.12) add('whisker', second[0], 0.78, gap)
  }
  for (const s of seats) {
    if (final[s] === 1) add('champion', s, 0.3, rounds)
    else if (final[s] === last && times(final, p => p === last) === 1) add('lantern', s, 0.3, rounds)
  }
}

function gameClaims(view: AnyView, add: Add): void {
  const rounds = view.history.length
  const seats = view.scores.map((_, i) => i)
  if (view.game === 'doppelkopf') {
    const h = view.history
    for (const s of seats) {
      const solos = h.filter(r => r.solo && r.soloist === s)
      const won = times(solos, r => r.deltas[s] > 0)
      const lost = times(solos, r => r.deltas[s] < 0)
      if (won) add('soloCrown', s, 0.6 + 0.15 * won, won)
      if (lost) add('gloriousDefeat', s, 0.55 + 0.15 * lost, lost)
      const re = times(h, r => r.parties[s] === 're')
      if (rounds >= 4 && re > rounds * 0.6) add('oldLadies', s, 0.4 + 0.3 * (re / rounds), re)
      const plus = times(h, r => r.deltas[s] > 0)
      if (rounds >= 4 && plus > rounds * 0.6) add('rightSide', s, 0.35 + 0.3 * (plus / rounds), plus)
    }
  } else if (view.game === 'skat') {
    const games = view.history.filter(r => r.kind === 'game')
    const own = (s: number) => games.filter(r => r.declarer === s)
    for (const s of seats) {
      const won = own(s).filter(r => r.won)
      const grands = times(won, r => r.declaration!.contract === 'grand')
      const nulls = times(won, r => r.declaration!.contract === 'null')
      const hands = times(won, r => r.declaration!.hand)
      const over = times(own(s), r => r.overbid)
      if (grands) add('grandManner', s, 0.58 + 0.12 * grands, grands)
      if (nulls) add('nothing', s, 0.66 + 0.12 * nulls, nulls)
      if (hands) add('blindFlight', s, 0.64 + 0.12 * hands, hands)
      if (over) add('overbid', s, 0.75 + 0.1 * over, over)
      if (rounds >= 3 && games.length > 0 && own(s).length === 0) add('stillWaters', s, 0.65, rounds)
    }
    const won = seats.map(s => times(own(s), r => r.won))
    for (const s of most(won, 2)) add('oneShow', s, 0.5 + 0.08 * won[s], won[s])
    const lost = seats.map(s => times(own(s), r => !r.won))
    for (const s of most(lost, 2)) add('dare', s, 0.5 + 0.1 * lost[s], lost[s])
  } else {
    const h = view.history
    const fool = seats.map(s => times(h, r => r.durak === s))
    for (const s of most(fool, 2)) add('foolsCap', s, 0.65 + 0.05 * fool[s], fool[s])
    const early = seats.map(s => times(h, r => r.order[0] === s))
    for (const s of most(early, 1)) add('firstOut', s, 0.45 + 0.08 * early[s], early[s])
    // With two at the table the winner is both the first and the last to get away.
    const late = seats.map(s => times(h, r => r.durak !== null && r.order[r.order.length - 1] === s))
    if (seats.length > 2) for (const s of most(late, 1)) add('lastExit', s, 0.42 + 0.08 * late[s], late[s])
    for (const s of seats) {
      const row = longest(h, r => r.deltas[s] < 0)
      if (row >= 2) add('encore', s, 0.7 + 0.08 * row, row)
      if (rounds >= 3 && fool[s] === 0) add('cleanSlate', s, 0.6 + 0.03 * rounds, rounds)
    }
  }
}

/**
 * One title for everyone, no title twice: the most telling ones are handed out first. The same session
 * gives the same titles in every browser.
 */
export function awards(view: AnyView): Award[] {
  const claims: Claim[] = []
  const add: Add = (title, seat, strength, count) => claims.push({ title, seat, strength, count })
  // Durak only counts who lost, so its scores make no story by themselves.
  if (view.game !== 'durak') courseClaims(view, add)
  else {
    const places = placesOf(view.scores)
    places.forEach((p, s) => p === 1 && add('champion', s, 0.3, view.history.length))
  }
  gameClaims(view, add)
  claims.sort((a, b) => b.strength - a.strength || TITLES.indexOf(a.title) - TITLES.indexOf(b.title) || a.seat - b.seat)
  const out: (Award | undefined)[] = view.scores.map(() => undefined)
  const given = new Set<Title>()
  for (const { seat, title, count } of claims) {
    if (out[seat] || given.has(title)) continue
    out[seat] = { seat, title, count }
    given.add(title)
  }
  return out.map((a, seat) => a ?? { seat, title: FILLERS[seat % FILLERS.length], count: view.history.length })
}
