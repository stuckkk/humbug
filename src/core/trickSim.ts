import { cardPoints, SUITS, type Card } from './cards'
import type { TrickRules } from './trick'

/**
 * A quick trick-play simulator for the bots. Cards carry their precomputed rank in the current
 * game, and a simple policy plays a whole round in well under a millisecond.
 */
export interface SimCard {
  card: Card
  /** 0 trump, 1–4 plain suits. */
  g: number
  p: number
  /** Position among the different powers of its group, 0 for the lowest. */
  r: number
  pts: number
  /** Rough chance to hold the trick when others still play after it. */
  s: number
  /** Equal cards: the second one wins. */
  second: boolean
}

export interface SimPlay {
  seat: number
  c: SimCard
}

/** Points: take as many as possible for your side. Null: the soloist avoids tricks. Ramsch: everyone avoids points. */
export type SimMode = 'points' | 'null' | 'ramsch'

export function simDeck(deck: readonly Card[], rules: TrickRules): Map<string, SimCard> {
  const all: SimCard[] = deck.map(card => {
    const group = rules.group(card)
    return { card, g: group === 'trump' ? 0 : 1 + SUITS.indexOf(group), p: rules.power(card), r: 0, pts: cardPoints(card), s: 0, second: !!rules.secondWins?.(card, false) }
  })
  const trumps = all.filter(c => c.g === 0)
  for (const c of all) {
    const higher = all.filter(o => o.g === c.g && o.p > c.p).length
    c.r = new Set(all.filter(o => o.g === c.g && o.p < c.p).map(o => o.p)).size
    if (c.g === 0) {
      const f = 1 - higher / trumps.length
      c.s = 0.1 + 0.9 * f * f
    } else {
      const safe = trumps.length ? 0.72 : 0.92
      c.s = higher === 0 ? safe : higher <= 2 ? 0.3 : 0.06
    }
  }
  return new Map(all.map(c => [c.card.id, c]))
}

export function simBeats(next: SimCard, best: SimCard, secondAllowed: boolean): boolean {
  if (next.g !== best.g) return next.g === 0
  return next.p > best.p || (next.p === best.p && next.second && secondAllowed)
}

export function simWinner(trick: readonly SimPlay[], secondAllowed: boolean): SimPlay {
  let best = trick[0]
  for (let i = 1; i < trick.length; i++) if (simBeats(trick[i].c, best.c, secondAllowed)) best = trick[i]
  return best
}

export function simLegal(hand: readonly SimCard[], trick: readonly SimPlay[]): readonly SimCard[] {
  if (trick.length === 0) return hand
  const g = trick[0].c.g
  let any = false
  for (const c of hand) if (c.g === g) any = true
  return any ? hand.filter(c => c.g === g) : hand
}

export interface PolicyContext {
  seat: number
  seats: number
  /** Playing alone (declarer or soloist). */
  alone: boolean
  /** The soloist, if there is one. */
  soloist: number | null
  mate(seat: number): boolean
  mode: SimMode
  secondAllowed: boolean
}

/** The card a decent player would pick without much thought. */
export function quickPlay(hand: readonly SimCard[], trick: readonly SimPlay[], x: PolicyContext): SimCard {
  const legal = simLegal(hand, trick)
  if (legal.length === 1) return legal[0]
  if (x.mode === 'null') return nullPlay(legal, trick, x)
  const left = x.seats - 1 - trick.length
  const best = trick.length ? simWinner(trick, x.secondAllowed) : null
  let onTable = 0
  for (const p of trick) onTable += p.c.pts
  let choice = legal[0]
  let top = -Infinity
  for (const c of legal) {
    const takes = !best || simBeats(c, best.c, x.secondAllowed)
    const hold = left === 0 ? 1 : c.s
    let v: number
    if (x.mode === 'ramsch') {
      // Get rid of dangerous cards when somebody else takes the trick.
      const p = takes ? (left === 0 ? 1 : Math.min(1, c.s + 0.1)) : 0
      v = -p * (onTable + c.pts + left * 4 + 4) + (1 - p) * (c.pts * 0.6 + c.s * 8)
    } else {
      const pts = onTable + c.pts
      if (takes) v = (2 * hold - 1) * pts + hold * (2 + left * 3)
      else if (best && x.mate(best.seat)) v = (2 * (left === 0 ? 1 : best.c.s) - 1) * pts
      else v = -pts
      // Strong cards are worth keeping; a soloist leads them to draw the others' trumps.
      if (c.g === 0) v -= 1.5 + 7 * c.s * c.s - (!best && x.alone ? 8 * c.s : 0)
      else if (c.s > 0.7 && !takes) v -= 4
      if (!best && !x.alone && c.g === 0) v -= 2
    }
    if (v > top) {
      top = v
      choice = c
    }
  }
  return choice
}

function nullPlay(legal: readonly SimCard[], trick: readonly SimPlay[], x: PolicyContext): SimCard {
  const low = legal.reduce((a, c) => (c.p < a.p ? c : a))
  const high = legal.reduce((a, c) => (c.p > a.p ? c : a))
  if (!trick.length) return low
  const best = simWinner(trick, false)
  const losing = legal.filter(c => !simBeats(c, best.c, false))
  const highestLosing = losing.length ? losing.reduce((a, c) => (c.p > a.p ? c : a)) : null
  if (x.seat === x.soloist) return highestLosing ?? low
  // Opponents: stay under the soloist's winning card, otherwise keep low cards for later.
  if (best.seat === x.soloist) return highestLosing ?? low
  return trick.some(p => p.seat === x.soloist) ? high : low
}

export interface SimSetup {
  /** By seat; changed while playing. */
  hands: SimCard[][]
  /** Seats in play order. */
  ring: readonly number[]
  trick: SimPlay[]
  turn: number
  soloist: number | null
  mate(a: number, b: number): boolean
  mode: SimMode
  /** The second of two equal top cards wins even in the last trick. */
  secondInLast: boolean
  /** A game's own way to pick a card, instead of `quickPlay`. */
  play?(seat: number, hand: readonly SimCard[], trick: readonly SimPlay[], secondAllowed: boolean): SimCard
  /** Called for each card, once it lies on the table. */
  onPlay?(seat: number, c: SimCard, trick: readonly SimPlay[]): void
  /** Called for each finished trick. */
  onTrick(plays: SimPlay[], winner: number, points: number, last: boolean): void
  /** Ends the simulation early. */
  stop?(): boolean
  random: () => number
}

/** Plays the round to its end; `first` is the card the player to move must start with. */
export function simulate(s: SimSetup, first: SimCard | null): void {
  let turn = s.turn
  let trick = s.trick
  let forced = first
  const n = s.ring.length
  const ctx = { seats: n, soloist: s.soloist, mode: s.mode }
  while (s.hands[turn].length > 0) {
    const seat = turn
    const hand = s.hands[seat]
    const last = hand.length === 1
    let c: SimCard
    if (forced) {
      c = forced
      forced = null
    } else {
      const secondAllowed = !last || s.secondInLast
      c = s.play
        ? s.play(seat, hand, trick, secondAllowed)
        : quickPlay(hand, trick, { ...ctx, seat, alone: seat === s.soloist, mate: o => s.mate(seat, o), secondAllowed })
      // A little unpredictability keeps all simulations from sharing the same blind spot.
      if (hand.length > 2 && s.random() < 0.06) {
        const legal = simLegal(hand, trick)
        c = legal[Math.floor(s.random() * legal.length)]
      }
    }
    hand.splice(hand.indexOf(c), 1)
    trick.push({ seat, c })
    s.onPlay?.(seat, c, trick)
    if (trick.length < n) {
      turn = s.ring[(s.ring.indexOf(seat) + 1) % n]
      continue
    }
    const end = s.hands[seat].length === 0
    const winner = simWinner(trick, !end || s.secondInLast).seat
    let pts = 0
    for (const p of trick) pts += p.c.pts
    s.onTrick(trick, winner, pts, end)
    trick = []
    turn = winner
    if (s.stop?.()) return
  }
}

/** One card for each group of interchangeable ones. */
export function distinct(cards: readonly SimCard[]): SimCard[] {
  const seen = new Set<string>()
  return cards.filter(c => {
    const key = `${c.g}/${c.p}/${c.pts}`
    return seen.has(key) ? false : (seen.add(key), true)
  })
}

/** Runs `evaluate` for every candidate on the same random deals and returns the best average. */
export function bestOf<T>(
  candidates: readonly T[],
  samples: number,
  budgetMs: number,
  makeSample: () => ((candidate: T) => number) | null,
): { best: T; means: number[] } {
  const sums = candidates.map(() => 0)
  const start = performance.now()
  let n = 0
  for (let i = 0; i < samples; i++) {
    if (n >= 4 && performance.now() - start > budgetMs) break
    const evaluate = makeSample()
    if (!evaluate) continue
    candidates.forEach((c, k) => (sums[k] += evaluate(c)))
    n++
  }
  let best = 0
  sums.forEach((v, k) => v > sums[best] && (best = k))
  return { best: candidates[best], means: sums.map(v => (n ? v / n : 0)) }
}
