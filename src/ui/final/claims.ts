import type { BaseRecord } from '../../core/game'
import type { DokoView } from '../../games/doppelkopf/types'
import type { DurakView } from '../../games/durak/types'
import type { AnyView } from '../../games/registry'
import type { SkatView } from '../../games/skat/types'
import { placesOf, type Add } from './titles'

const times = <T>(list: readonly T[], test: (x: T) => boolean): number => list.filter(test).length

/** The longest row of rounds that pass the test. */
function longest<T>(list: readonly T[], test: (x: T, i: number) => boolean): number {
  let best = 0
  let run = 0
  list.forEach((x, i) => (best = Math.max(best, (run = test(x, i) ? run + 1 : 0))))
  return best
}

/** Seats that have the highest count, if it reaches `least`. */
function most(counts: readonly number[], least: number): number[] {
  const top = Math.max(...counts)
  return top < least ? [] : counts.flatMap((n, i) => (n === top ? [i] : []))
}

const mean = (counts: readonly number[]) => counts.reduce((a, b) => a + b, 0) / counts.length

/** The one seat that is far above the others: at least `factor` times the average and at least `least`. */
function standout(counts: readonly number[], factor: number, least: number): number[] {
  const top = most(counts, Math.max(least, mean(counts) * factor))
  return top.length === 1 ? top : []
}

/** By seat, over all rounds, what the engine counted under a name. */
const total = (history: readonly BaseRecord[], code: string, seats: readonly number[]): number[] =>
  seats.map(s => history.reduce((n, r) => n + (r.tally?.[code]?.[s] ?? 0), 0))

/** 11, 22, 333 */
const isDouble = (n: number): boolean => n >= 11 && new Set(String(n)).size === 1

/** How the scores moved, in any game with points. */
export function courseClaims(view: AnyView, add: Add): void {
  const { scores } = view
  const history: readonly BaseRecord[] = view.history
  const rounds = history.length
  const seats = scores.map((_, i) => i)
  const places = history.map(r => placesOf(r.totals))
  const final = placesOf(scores)
  const last = Math.max(...final)
  const lowest = seats.length
  const ahead = (p: readonly number[], s: number) => p[s] === 1 && times(p, x => x === 1) === 1
  if (rounds >= 3) {
    const before = places[rounds - 2]
    const third = Math.ceil((rounds * 2) / 3) - 1
    for (const s of seats) {
      const bottom = places.findLastIndex(p => p[s] === lowest)
      if (final[s] === 1 && bottom >= 0) add('phoenix', s, 0.85, bottom + 1)
      if (places.every(p => ahead(p, s))) add('frontRunner', s, 0.85, rounds)
      if (ahead(final, s) && !ahead(before, s)) add('nickOfTime', s, 0.8, rounds)
      // Leading after the first deal or two is no great height to fall from.
      const lead = places.findLastIndex(p => ahead(p, s))
      if (lead + 1 >= rounds / 3 && final[s] > lowest / 2) add('fallingStar', s, 0.56 + 0.15 * (lead / rounds), lead + 1)
      if (before[s] < final[s] && (before[s] === 1 || final[s] - before[s] >= 2)) add('tripped', s, 0.74, before[s])
      if (rounds >= 5 && final[s] > 1 && places[third][s] - final[s] >= 2) add('lateBloomer', s, 0.76, third + 1)
      const run = longest(history, r => r.deltas[s] > 0)
      if (run >= 3) add('streak', s, 0.2 + 0.1 * run, run)
      const swings = longest(history, (r, i) => i > 0 && r.deltas[s] * history[i - 1].deltas[s] < 0) + 1
      if (swings >= 5) add('alternating', s, 0.36 + 0.06 * swings, swings)
      const moves = times(places.slice(1), p => p[s] !== places[places.indexOf(p) - 1][s])
      if (rounds >= 5 && moves >= rounds / 2) add('rollercoaster', s, 0.32 + 0.35 * (moves / rounds), moves)
      if (rounds >= 5 && final[s] > 1 && places.slice(1).every(p => p[s] === final[s])) add('superglue', s, 0.66, final[s])
      const second = times(places, p => p[s] === 2)
      if (rounds >= 4 && final[s] === 2 && second >= rounds * 0.6) add('bridesmaid', s, 0.3 + 0.45 * (second / rounds), second)
      const [plus, minus] = [times(history, r => r.deltas[s] > 0), times(history, r => r.deltas[s] < 0)]
      if (scores[s] === 0 && plus > 0) add('muchAdo', s, 0.8, rounds)
      if (isDouble(Math.abs(scores[s]))) add('doubles', s, 0.78, scores[s])
      if (rounds >= 4 && plus === 1) add('oneHit', s, 0.55, history.findIndex(r => r.deltas[s] > 0) + 1)
      if (rounds >= 5 && minus > rounds * 0.6) add('charity', s, 0.2 + 0.5 * (minus / rounds), minus)
    }
    const swing = seats.map(s => history.reduce((n, r) => n + Math.abs(r.deltas[s]), 0))
    for (const s of seats) if (swing[s] > 0 && swing[s] < mean(swing) * 0.4) add('tiptoe', s, 0.58, swing[s])
  }
  if (rounds >= 2) {
    const all = history.flatMap(r => r.deltas)
    const [high, low] = [Math.max(...all), Math.min(...all)]
    // Several with the same number: nothing special.
    const only = (x: number) => (times(all, d => d === x) === 1 ? 0.52 : 0.36)
    for (const s of seats) {
      if (high > 0 && history.some(r => r.deltas[s] === high)) add('jackpot', s, only(high), high)
      if (low < 0 && history.some(r => r.deltas[s] === low)) add('crash', s, only(low), -low)
    }
  }
  const second = seats.filter(s => final[s] === 2)
  if (times(final, p => p === 1) === 1 && second.length === 1) {
    const gap = Math.max(...scores) - scores[second[0]]
    if (gap <= (Math.max(...scores) - Math.min(...scores)) * 0.12) add('whisker', second[0], 0.72, gap)
  }
  for (const s of seats) {
    if (final[s] === 1) add('champion', s, 0.3, rounds)
    else if (final[s] === last && times(final, p => p === last) === 1) add('lantern', s, 0.32, rounds)
  }
}

/** Who was the Durak, and who was not. */
export function foolClaims({ history: h, scores }: DurakView, add: Add): void {
  const seats = scores.map((_, i) => i)
  const rounds = h.length
  placesOf(scores).forEach((p, s) => p === 1 && add('champion', s, 0.25, rounds))
  const fool = seats.map(s => times(h, r => r.durak === s))
  for (const s of most(fool, 2)) add('foolsCap', s, 0.31 + 0.04 * fool[s], fool[s])
  const early = seats.map(s => times(h, r => r.order[0] === s))
  for (const s of standout(early, 1.5, 2)) add('firstOut', s, 0.22 + 0.04 * early[s], early[s])
  // With two at the table the winner is both the first and the last to get away.
  const late = seats.map(s => times(h, r => r.durak !== null && r.order[r.order.length - 1] === s))
  if (seats.length > 2) for (const s of standout(late, 1.5, 2)) add('lastExit', s, 0.24 + 0.05 * late[s], late[s])
  for (const s of seats) {
    const row = longest(h, r => r.durak === s)
    // The fewer there are, the easier it is to lose twice running.
    if (row >= (seats.length < 4 ? 3 : 2)) add('encore', s, 0.38 + 0.05 * row, row)
    if (rounds >= 3 && fool[s] === 0) add('cleanSlate', s, 0.12 + 0.02 * rounds + 0.3 / seats.length, rounds)
  }
}

function dokoClaims({ history: h, scores }: DokoView, add: Add): void {
  const rounds = h.length
  const seats = scores.map((_, i) => i)
  const sum = (code: string) => total(h, code, seats)
  const each = (counts: readonly number[], least: number, claim: (s: number, n: number) => void) => counts.forEach((n, s) => n >= least && claim(s, n))
  const won = (r: (typeof h)[number], s: number) => r.deltas[s] > 0
  const said = (r: (typeof h)[number], s: number) => (r.tally?.said[s] ?? 0) > 0
  const plus = seats.map(s => times(h, r => won(r, s)))

  for (const s of seats) {
    const solos = h.filter(r => r.solo && r.soloist === s)
    const loud = solos.filter(r => r.game.startsWith('solo'))
    const [good, bad] = [times(loud, r => won(r, s)), times(loud, r => r.deltas[s] < 0)]
    if (good) add('soloCrown', s, 0.55 + 0.15 * good, good)
    if (bad) add('gloriousDefeat', s, 0.5 + 0.15 * bad, bad)
    const silent = solos.length - loud.length
    if (silent) add('secretAgent', s, 0.75 + 0.1 * silent, silent)
    const re = times(h, r => r.parties[s] === 're')
    if (rounds >= 4 && re > rounds * 0.6) add('oldLadies', s, 0.2 + 0.5 * (re / rounds), re)
    if (rounds >= 4 && plus[s] > rounds * 0.6) add('rightSide', s, 0.2 + 0.45 * (plus[s] / rounds), plus[s])
    const hit = times(h, r => said(r, s) && won(r, s))
    const miss = times(h, r => said(r, s) && r.deltas[s] < 0)
    if (hit >= 3) add('calledIt', s, 0.34 + 0.07 * hit, hit)
    if (miss >= 2) add('bigMouth', s, 0.5 + 0.1 * miss, miss)
    if (rounds >= 5 && plus[s] >= 3 && h.every(r => r.tally && !said(r, s))) add('silence', s, 0.62, plus[s])
    const empty = times(h, r => won(r, s) && r.tally?.tricks[s] === 0)
    if (empty) add('trickless', s, 0.5 + 0.12 * empty, empty)
  }
  each(sum('foxCaught'), 2, (s, n) => add('foxThief', s, 0.46 + 0.1 * n, n))
  each(sum('foxLost'), 2, (s, n) => add('henhouse', s, 0.44 + 0.1 * n, n))
  each(sum('charlie'), 1, (s, n) => add('charlie', s, 0.46 + 0.12 * n, n))
  each(sum('charlieCaught'), 1, (s, n) => add('kidnapper', s, 0.6 + 0.12 * n, n))
  each(sum('fat'), 1, (s, n) => add('fatCatch', s, 0.5 + 0.12 * n, n))
  each(sum('wedding'), 1, (s, n) => add('justMarried', s, 0.42 + 0.15 * n, n))
  each(sum('poor'), 1, (s, n) => add('churchMouse', s, 0.48 + 0.15 * n, n))
  each(sum('rich'), 1, (s, n) => add('samaritan', s, 0.52 + 0.15 * n, n))
  if (rounds < 3) return
  const points = sum('points')
  for (const s of standout(points, 1.3, 100)) add('vacuum', s, 0.6, points[s])
  for (const s of seats) if (points[s] < mean(points) * 0.8 && plus[s] >= rounds / 2 && points[s] > 0) add('freeRide', s, 0.64, plus[s])
  const trumps = sum('trumps')
  for (const s of standout(trumps, 1.2, 12)) add('trumpMagnet', s, 0.56, trumps[s])
  const fewest = Math.min(...trumps)
  if (trumps.every(n => n > 0) && fewest < mean(trumps) * 0.82) add('grudge', trumps.indexOf(fewest), 0.56, fewest)
}

function skatClaims({ history: h, scores }: SkatView, add: Add): void {
  const rounds = h.length
  const seats = scores.map((_, i) => i)
  const sum = (code: string) => total(h, code, seats)
  const games = h.filter(r => r.kind === 'game')
  const own = (s: number) => games.filter(r => r.declarer === s)
  for (const s of seats) {
    const won = own(s).filter(r => r.won)
    const grands = times(won, r => r.declaration!.contract === 'grand')
    const nulls = times(won, r => r.declaration!.contract === 'null')
    const hands = times(won, r => r.declaration!.hand)
    const open = times(won, r => r.declaration!.ouvert)
    const over = times(own(s), r => r.overbid)
    const tailored = times(won, r => r.steps.includes('schneider'))
    const suits = own(s).filter(r => r.declaration!.contract !== 'null')
    if (grands) add('grandManner', s, 0.42 + 0.12 * grands, grands)
    if (nulls) add('nothing', s, 0.56 + 0.12 * nulls, nulls)
    if (hands) add('blindFlight', s, 0.46 + 0.12 * hands, hands)
    if (open) add('openBook', s, 0.75 + 0.1 * open, open)
    if (over) add('overbid', s, 0.65 + 0.1 * over, over)
    if (tailored) add('tailor', s, 0.34 + 0.1 * tailored, tailored)
    if (suits.some(r => r.won && r.points[s] === 61)) add('onTheDot', s, 0.82, 61)
    if (suits.some(r => !r.won && r.points[s] === 60)) add('onePipShort', s, 0.86, 60)
    const spoiled = times(games, r => r.tally?.kontra[s] === 1 && !r.won)
    const helped = times(games, r => r.tally?.kontra[s] === 1 && r.won)
    if (spoiled) add('partyPooper', s, 0.6 + 0.1 * spoiled, spoiled)
    if (helped) add('ownGoal', s, 0.66 + 0.1 * helped, helped)
  }
  const won = seats.map(s => times(own(s), r => r.won))
  for (const s of most(won, 2)) add('oneShow', s, 0.36 + 0.06 * won[s], won[s])
  const lost = seats.map(s => times(own(s), r => !r.won))
  for (const s of most(lost, 2)) add('dare', s, 0.42 + 0.1 * lost[s], lost[s])
  const idle = seats.filter(s => own(s).length === 0)
  if (rounds >= 3 && idle.length === 1) add('stillWaters', idle[0], 0.54, rounds)
  const swept = seats.map(s => times(h, r => r.kind === 'ramsch' && r.deltas[s] < 0))
  for (const s of standout(swept, 1.5, 1)) add('rubbish', s, 0.34 + 0.06 * swept[s], swept[s])
  if (rounds < 3) return
  const jacks = sum('jacks')
  for (const s of standout(jacks, 1.3, 5)) add('boyBand', s, 0.62, jacks[s])
  const bids = seats.map(s => Math.max(...h.map(r => r.tally?.outbid[s] ?? 0)))
  for (const s of standout(bids, 1, 30)) add('auctionFever', s, 0.66, bids[s])
  const [passed, played] = [sum('passed'), sum('played')]
  for (const s of seats) if (played[s] >= 4 && passed[s] >= played[s] * 0.75 && passed[s] === Math.max(...passed)) add('illPass', s, 0.44, passed[s])
  // Points taken from others who played alone.
  const wall = seats.map(s => games.filter(r => r.declarer !== s && r.declaration!.contract !== 'null').reduce((n, r) => n + r.points[s], 0))
  for (const s of standout(wall, 1.25, 60)) add('brickWall', s, 0.6, wall[s])
}

function durakClaims({ history: h, scores, unnoticed }: DurakView, add: Add): void {
  const seats = scores.map((_, i) => i)
  const sum = (code: string) => total(h, code, seats)
  // With two at the table nobody can be far above the average.
  const factor = seats.length === 2 ? 1.1 : seats.length < 5 ? 1.2 : 1.35
  /** Whoever has clearly the most; the further above the others, the more it tells. */
  const top = (title: Parameters<Add>[0], counts: readonly number[], least: number, strength: number) => {
    for (const s of standout(counts, factor, least)) add(title, s, strength + 0.1 * Math.min(2, counts[s] / mean(counts) - 1), counts[s])
  }
  const picked = sum('picked')
  top('collector', picked, 6, 0.43)
  if (h.length >= 3 && h.every(r => r.tally)) picked.forEach((n, s) => n === 0 && add('returned', s, 0.75, h.length))
  const piles = seats.map(s => Math.max(0, ...h.map(r => r.tally?.pile[s] ?? 0)))
  for (const s of standout(piles, 1, 7)) add('bulkBuyer', s, 0.36 + 0.015 * piles[s], piles[s])
  top('secondHelpings', sum('added'), 3, 0.42)
  top('bouncer', sum('beaten'), 5, 0.41)
  top('sledgehammer', sum('ruffed'), 3, 0.42)
  top('hotPotato', sum('passedOn'), 2, 0.46)
  top('lieDetector', sum('right'), 2, 0.48)
  top('criedHumbug', sum('wrong'), 1, 0.56)
  top('pinocchio', sum('caught'), 2, 0.48)
  if (unnoticed) top('conArtist', unnoticed, 2, 0.52)
}

/** What happened in the rounds of a game, beyond the scores. */
export function gameClaims(view: AnyView, add: Add): void {
  if (view.game === 'doppelkopf') dokoClaims(view, add)
  else if (view.game === 'skat') skatClaims(view, add)
  else durakClaims(view, add)
}
