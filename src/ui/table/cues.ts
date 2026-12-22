import type { Cue } from '../../audio/sound'
import type { AnyView } from '../../games/registry'
import { isMyTurn, isOver, progress } from './turns'

/** How long a finished trick stays on the table; shorter than the server's pause after one (`trickPauseMs`). */
export const LINGER_MS = 1000

export interface TableSound {
  cue: Cue
  /** Seconds to wait. */
  after: number
  /** Who makes it; null for nobody in particular. */
  seat: number | null
  cards?: number
}

const count = <T>(list: readonly T[], test: (x: T) => boolean): number => list.reduce((n, x) => n + Number(test(x)), 0)

/** The seat whose number of cards has changed, if there is just one. */
function handChanged(a: AnyView, b: AnyView): number | null {
  const seats = b.handCounts.flatMap((n, i) => (n === a.handCounts[i] ? [] : [i]))
  return seats.length === 1 ? seats[0] : null
}

/** Cards going to the table, and what happens to them there. */
function cardSounds(a: AnyView, b: AnyView): TableSound[] {
  const out: TableSound[] = []
  const [before, now] = [progress(a), progress(b)]
  const cleared = now.cleared > before.cleared
  const sweep = LINGER_MS / 1000 - 0.1
  if (a.game === 'durak' && b.game === 'durak') {
    const pairs = cleared ? b.lastBout!.pairs : b.table
    const cards = pairs.length + count(pairs, p => p.defense !== null)
    if (cards > before.onTable) {
      const beaten = count(pairs, p => p.defense !== null) > count(a.table, p => p.defense !== null)
      out.push(beaten ? { cue: 'beat', after: 0, seat: a.defender } : { cue: 'card', after: 0, seat: pairs[pairs.length - 1].by })
    }
    if (cleared) out.push({ cue: b.lastBout!.taken ? 'take' : 'trick', after: sweep, seat: b.lastBout!.taken ? b.lastBout!.defender : null, cards })
    else if (b.taking && !a.taking) out.push({ cue: 'pass', after: 0, seat: b.defender })
    return out
  }
  if (a.game === 'durak' || b.game === 'durak') return out
  if (cleared) {
    const trick = b.tricks[b.tricks.length - 1]
    out.push({ cue: 'card', after: 0, seat: trick.plays[trick.plays.length - 1].seat }, { cue: 'trick', after: sweep, seat: trick.winner })
  } else if (now.onTable > before.onTable) out.push({ cue: 'card', after: 0, seat: b.trick[b.trick.length - 1].seat })
  // Cards that change hands without being played: the skat, a poverty.
  else if (b.handCounts.some((n, i) => n !== a.handCounts[i])) out.push({ cue: 'lift', after: 0, seat: handChanged(a, b) })
  return out
}

/** What the players say before and during the game. */
function spokenSounds(a: AnyView, b: AnyView): TableSound[] {
  if (a.game === 'skat' && b.game === 'skat') {
    if (Number(!!b.kontra) + Number(!!b.kontra?.re) > Number(!!a.kontra) + Number(!!a.kontra?.re)) return [{ cue: 'call', after: 0, seat: b.kontra!.re ? b.declarer : b.kontra!.by }]
    if ((b.ramsch?.passes ?? 0) > (a.ramsch?.passes ?? 0)) return [{ cue: 'pass', after: 0, seat: a.turn }]
    if (a.phase !== 'bidding') return []
    if (b.auction.passed.length > a.auction.passed.length || (b.ramsch && !a.ramsch)) return [{ cue: 'pass', after: 0, seat: a.turn }]
    return b.auction.said.some((v, i) => v !== a.auction.said[i]) ? [{ cue: 'bid', after: 0, seat: a.turn }] : []
  }
  if (a.game === 'doppelkopf' && b.game === 'doppelkopf') {
    // Everyone says at the same time whether they have a reservation; the last answer ends the phase.
    if (a.phase === 'reservations' && (b.phase !== 'reservations' || count(b.declared, Boolean) > count(a.declared, Boolean))) {
      const seat = b.declared.findIndex((d, i) => d && !a.declared[i])
      return [{ cue: 'bid', after: 0, seat: seat < 0 ? null : seat }]
    }
    if (a.phase === 'povertyOffer' && b.phase === 'povertyOffer' && a.turn !== b.turn) return [{ cue: 'pass', after: 0, seat: a.turn }]
  }
  return []
}

/** What is to be heard between two views; `before` is null for the first one. */
export function soundsBetween(before: AnyView | null, now: AnyView): TableSound[] {
  const { cleared, onTable } = progress(now)
  const mine = isMyTurn(now)
  const dealt = now.handCounts.reduce((a, b) => a + b, 0)
  const dealing = (after: number): TableSound[] => [
    { cue: 'deal', after, seat: null, cards: dealt / 3 },
    ...(mine ? [{ cue: 'turn', after: after + 1.6, seat: null } as const] : []),
  ]
  if (!before || before.game !== now.game) return cleared + onTable === 0 && !isOver(now) ? dealing(0) : []
  if (before === now) return []
  const told = (now.notice?.n ?? 0) > (before.notice?.n ?? 0) ? now.notice!.code : null
  if (now.round !== before.round) return isOver(now) ? [] : dealing(0)
  // Dealt again: whoever ended the old hand passed, or showed five nines.
  if (told === 'allPassed' || told === 'nines' || told === 'poverty') return [{ cue: 'pass', after: 0, seat: null }, ...dealing(0.5)]

  const out = [...spokenSounds(before, now), ...cardSounds(before, now)]
  if (told?.startsWith('bluff')) out.unshift({ cue: 'call', after: 0, seat: now.notice!.seat })
  const swept = cleared > progress(before).cleared
  if (isOver(now) && !isOver(before)) {
    const won = now.phase === 'gameOver' && now.scores[now.seat] === Math.max(...now.scores)
    out.push({ cue: won ? 'win' : 'round', after: swept ? LINGER_MS / 1000 + 0.25 : 0.2, seat: null })
  } else if (mine && (!isMyTurn(before) || swept)) out.push({ cue: 'turn', after: swept ? LINGER_MS / 1000 + 0.15 : out.length ? 0.22 : 0, seat: null })
  return out
}
