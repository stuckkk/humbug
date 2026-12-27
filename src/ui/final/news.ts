import type { BaseRecord } from '../../core/game'
import type { AnyView } from '../../games/registry'
import { placesOf, type Award, type Title } from './titles'

/** What is reported from single rounds; the texts are in `final.news`. */
export const NEWS = [
  'lead', 'bigWin', 'bigLoss', 'opening', 'finale',
  // Doppelkopf
  'soloWon', 'soloLost', 'silentWon', 'silentLost', 'split', 'oneEye', 'noTrick', 'fox', 'charlie', 'charlieCaught', 'fat', 'poverty', 'boast',
  // Skat
  'grand', 'nullWon', 'overbid', 'half', 'march',
  // Durak
  'again', 'draw', 'firstFool', 'lastFool', 'pile', 'exposed', 'falseAlarm',
] as const
export type NewsCode = (typeof NEWS)[number]

export interface News {
  code: NewsCode
  round: number
  /** Whom it is about; null for nobody in particular. */
  seat: number | null
  count: number
}

/** What a title already tells about someone is not reported a second time. */
const SAID: Partial<Record<NewsCode, readonly Title[]>> = {
  lead: ['frontRunner'],
  bigWin: ['jackpot'],
  bigLoss: ['crash'],
  soloWon: ['soloCrown'],
  soloLost: ['gloriousDefeat'],
  grand: ['grandManner'],
  nullWon: ['nothing'],
  overbid: ['overbid'],
  again: ['encore'],
  fox: ['foxThief'],
  charlie: ['charlie'],
  charlieCaught: ['kidnapper'],
  fat: ['fatCatch'],
  poverty: ['churchMouse'],
  boast: ['bigMouth'],
  pile: ['bulkBuyer'],
  exposed: ['pinocchio'],
  falseAlarm: ['criedHumbug'],
}

type Add = (code: NewsCode, weight: number, round: number, seat?: number | null, count?: number) => void

function fromScores(history: readonly BaseRecord[], add: Add): void {
  const places = history.map(r => placesOf(r.totals))
  const first = (p: number[]) => (p.filter(x => x === 1).length === 1 ? p.indexOf(1) : null)
  const winner = first(places[places.length - 1])
  if (winner !== null) {
    const kept = places.findLastIndex(p => first(p) !== winner) + 1
    if (kept > 0) add('lead', 0.9, history[kept].round, winner)
  }
  const all = history.flatMap(r => r.deltas)
  const [high, low] = [Math.max(...all), Math.min(...all)]
  for (const r of history) {
    const only = (x: number) => (r.deltas.filter(d => d === x).length === 1 ? r.deltas.indexOf(x) : null)
    const [best, worst] = [only(high), only(low)]
    if (high > 0 && best !== null) add('bigWin', 0.6, r.round, best, high)
    if (low < 0 && worst !== null) add('bigLoss', 0.65, r.round, worst, -low)
    const top = only(Math.max(...r.deltas))
    if (top !== null && r.deltas[top] > 0) {
      if (r === history[0]) add('opening', 0.2, r.round, top)
      if (r === history[history.length - 1]) add('finale', 0.25, r.round, top)
    }
  }
}

/** Things the engine counted in single rounds; `least` keeps out what happens all the time. */
function fromTally(history: readonly BaseRecord[], add: Add, codes: readonly [NewsCode, string, number, number][]): void {
  for (const r of history) {
    for (const [code, counted, weight, least] of codes) r.tally?.[counted]?.forEach((n, s) => n >= least && add(code, weight, r.round, s, n))
  }
}

function fromGame(view: AnyView, add: Add): void {
  if (view.game === 'doppelkopf') {
    fromTally(view.history, add, [['charlieCaught', 'charlieCaught', 0.68, 1], ['fat', 'fat', 0.66, 1], ['poverty', 'poor', 0.62, 1], ['fox', 'foxCaught', 0.52, 1], ['charlie', 'charlie', 0.5, 1]])
    for (const r of view.history) {
      r.tally?.said.forEach((n, s) => n >= 1 && r.deltas[s] < 0 && add('boast', 0.48 + 0.05 * n, r.round, s))
      const { re } = r.points
      if (r.solo && r.soloist !== null && r.winner) {
        const won = r.winner === 're'
        const silent = !r.game.startsWith('solo')
        add(silent ? (won ? 'silentWon' : 'silentLost') : won ? 'soloWon' : 'soloLost', silent ? 0.85 : won ? 0.8 : 0.75, r.round, r.soloist, Math.abs(r.deltas[r.soloist]))
      } else if (re === 120 && r.winner === 'kontra') add('split', 0.95, r.round)
      else if ((re === 121 && r.winner === 're') || (re === 119 && r.winner === 'kontra')) add('oneEye', 0.7, r.round)
      else if (r.items.some(i => i.code === 'schwarz')) add('noTrick', 0.92, r.round)
    }
  } else if (view.game === 'skat') {
    for (const r of view.history) {
      if (r.kind === 'ramsch') {
        if (r.won) add('march', 0.97, r.round, r.declarer)
        continue
      }
      const seat = r.declarer!
      const { contract } = r.declaration!
      if (r.overbid) add('overbid', 0.88, r.round, seat, r.bid)
      else if (contract !== 'null' && r.points[seat] === 60) add('half', 0.95, r.round, seat)
      else if (r.won && contract === 'grand') add('grand', 0.7, r.round, seat, r.deltas[seat])
      else if (r.won && contract === 'null') add('nullWon', 0.72, r.round, seat)
    }
  } else {
    const h = view.history
    fromTally(h, add, [['falseAlarm', 'wrong', 0.62, 1], ['exposed', 'caught', 0.5, 1]])
    // Only the first of the biggest piles, or every session would be full of them.
    const pile = Math.max(8, ...h.flatMap(r => r.tally?.pile ?? []))
    fromTally(h.filter(r => r.tally?.pile.includes(pile)).slice(0, 1), add, [['pile', 'pile', 0.6, pile]])
    h.forEach((r, i) => {
      if (r.durak === null) add('draw', 0.9, r.round)
      else if (i > 0 && h[i - 1].durak === r.durak) add('again', 0.7, r.round, r.durak)
      else if (i === 0) add('firstFool', 0.3, r.round, r.durak)
      else if (i === h.length - 1) add('lastFool', 0.35, r.round, r.durak)
    })
  }
}

/** The moments of a session most worth telling, at most one from each round and none told twice, in the order they happened. */
export function newsOf(view: AnyView, awards: readonly Award[], most = 4): News[] {
  const found: (News & { weight: number })[] = []
  const add: Add = (code, weight, round, seat = null, count = 1) => {
    if (seat !== null && SAID[code]?.includes(awards[seat].title)) return
    found.push({ code, weight, round, seat, count })
  }
  if (view.history.length === 0) return []
  // Durak only counts who lost, so its scores make no news by themselves.
  if (view.game !== 'durak') fromScores(view.history, add)
  fromGame(view, add)
  found.sort((a, b) => b.weight - a.weight || a.round - b.round || NEWS.indexOf(a.code) - NEWS.indexOf(b.code))
  const out: News[] = []
  for (const { code, round, seat, count } of found) {
    if (out.length === most) break
    if (out.some(n => n.round === round || n.code === code)) continue
    out.push({ code, round, seat, count })
  }
  return out.sort((a, b) => a.round - b.round)
}

export type Weather = 'storm' | 'clouds' | 'sun'

/** How close it was at the top. */
export function weatherOf(scores: readonly number[]): Weather {
  const [first, second] = [...scores].sort((a, b) => b - a)
  const gap = (first - second) / Math.max(1, first - Math.min(...scores))
  return gap <= 0.15 ? 'storm' : gap < 0.5 ? 'clouds' : 'sun'
}
