import { simBeats, simLegal, simWinner, type SimCard, type SimPlay } from '../../core/trickSim'
import { isCharlie, isFox, SEATS } from './rules'

/**
 * How a Doppelkopf player picks a card: estimate for every legal card how likely the own side gets the
 * trick, what that is worth in card points, and what the card would still be good for later. Points
 * printed on a card are only at risk, never a gain: whoever keeps the ♥10 will bring it home anyway.
 *
 * Relaxed bots play by this alone, Sharp ones let all four players follow it in imagined rounds.
 */
export const WEIGHTS = {
  /** What the highest trump is worth keeping for, in card points, and how fast that falls with rank. */
  keep: 24,
  keepCurve: 3.2,
  /** Plain cards nobody can beat any more within their suit. */
  keepPlain: 3,
  /** Chance that an opponent (or partner) who could beat the trick also does. */
  eager: 0.85,
  /** Points each player still to come adds to the trick. */
  toCome: 1,
  /** Extra points at stake when a fox may change sides. */
  fox: 9,
  /** Gain from playing the last card of a plain suit while holding trumps. */
  voidSuit: 4,
  /** Leading trumps as Re, as Kontra, and as a soloist. */
  trumpLeadRe: -1,
  trumpLeadKontra: -3,
  trumpLeadSolo: 2,
  /** How much of a plain ace's or ten's points comes home if it is kept. */
  lateAce: -0.1,
  lateTen: -0.3,
}

/** What the table has shown so far; everybody at it knows this. */
export interface Memory {
  /** Cards not played yet, by group and rank. */
  out: number[][]
  /** For each seat the groups it has run out of, as bits. */
  voids: number[]
  /** Groups that have been led, as bits. */
  led: number
}

export function newMemory(deck: Iterable<SimCard>): Memory {
  const out: number[][] = [[], [], [], [], []]
  for (const c of deck) {
    while (out[c.g].length <= c.r) out[c.g].push(0)
    out[c.g][c.r]++
  }
  return { out, voids: [0, 0, 0, 0], led: 0 }
}

export const copyMemory = (m: Memory): Memory => ({ out: m.out.map(g => g.slice()), voids: m.voids.slice(), led: m.led })

/** Takes note of a card; `led` is the group that was led (the card's own if it leads). */
export function remember(m: Memory, seat: number, c: SimCard, led: number): void {
  m.out[c.g][c.r]--
  m.led |= 1 << led
  if (c.g !== led) m.voids[seat] |= 1 << led
}

export interface Situation {
  seat: number
  memory: Memory
  /** How likely another seat is on the same side, 0 to 1. */
  mate(seat: number): number
  /** The seat's own side; null while a wedding is open. */
  re: boolean | null
  soloist: number | null
  /** The second of two equal top cards wins in this trick. */
  secondAllowed: boolean
  /** Foxes can be caught. */
  foxes: boolean
  /** Cards in a full hand. */
  size: number
}

/** Chance that one given player out of three holds none of `n` unseen cards. */
const NONE = Array.from({ length: 49 }, (_, n) => (2 / 3) ** n)

export interface Rated {
  card: SimCard
  value: number
}

/** Every legal card with its estimated value in card points, in hand order. */
export function ratePlays(hand: readonly SimCard[], trick: readonly SimPlay[], x: Situation): Rated[] {
  const { memory } = x
  const w = WEIGHTS
  const legal = simLegal(hand, trick)
  const later = SEATS - 1 - trick.length
  const best = trick.length ? simWinner(trick, x.secondAllowed) : null

  /** Cards of a group somewhere in the other hands; only those beating `c` if given. */
  const unseen = (g: number, c: SimCard | null): number => {
    const ranks = memory.out[g]
    const from = c === null ? 0 : c.second && x.secondAllowed ? c.r : c.r + 1
    let n = 0
    for (let r = from; r < ranks.length; r++) n += ranks[r]
    for (const h of hand) if (h.g === g && h.r >= from) n--
    return n
  }
  const trumps = unseen(0, null)
  let mine = 0
  for (const h of hand) if (h.g === 0) mine++

  let table = 0
  for (const p of trick) {
    table += p.c.pts
    // A fox on the table counts for more than its points.
    if (x.foxes && isFox(p.c.card)) table += (w.fox / 2) * (1 - x.mate(p.seat))
  }
  const atStake = table + later * w.toCome
  const mates: number[] = []
  for (let i = 1; i <= later; i++) mates.push(x.mate((x.seat + i) % SEATS))

  /** Chance that the own side ends up with the trick when `top` leads it now. */
  const sideWins = (top: SimCard, owner: number, led: number): number => {
    const higher = unseen(top.g, top)
    const inSuit = led === 0 ? 0 : unseen(led, null)
    let ours = owner
    for (let i = 0; i < later; i++) {
      const seat = (x.seat + 1 + i) % SEATS
      const canFollow = !(memory.voids[seat] & (1 << led))
      const hasTrump = trumps > 0 && !(memory.voids[seat] & 1)
      let beat: number
      if (led === 0) beat = canFollow ? 1 - NONE[higher] : 0
      else {
        const empty = canFollow ? NONE[inSuit] : 1
        const ruff = hasTrump ? empty * (top.g === 0 ? 1 - NONE[higher] : 0.9) : 0
        beat = ruff + (top.g === led ? (1 - empty) * (1 - NONE[higher]) : 0)
      }
      beat *= w.eager
      ours = ours * (1 - beat * (1 - mates[i])) + (1 - ours) * beat * mates[i]
    }
    return ours
  }

  const given = best ? sideWins(best.c, x.mate(best.seat), trick[0].c.g) : 0
  const ahead = Math.sqrt((hand.length - 1) / 12)
  return legal.map(c => {
    const takes = !best || simBeats(c, best.c, x.secondAllowed)
    const p = takes ? sideWins(c, 1, best ? trick[0].c.g : c.g) : given
    const swing = 2 * p - 1
    const above = unseen(c.g, c)

    // What the card and its points would do later.
    let keep: number
    let fate: number
    if (c.g === 0) {
      const height = trumps ? 1 - above / trumps : 1
      keep = w.keep * height ** w.keepCurve * ahead
      fate = 0.9 * height
    } else {
      keep = above === 0 && trumps === 0 ? w.keepPlain : 0
      fate = trumps === 0 ? (above === 0 ? 0.9 : -0.3) : above === 0 ? w.lateAce : w.lateTen
    }
    let v = swing * atStake + (swing - fate) * c.pts - keep
    if (x.foxes && isFox(c.card)) v -= w.fox * (1 - p - 0.45)
    if (c.g !== 0 && mine > 0 && hand.every(h => h === c || h.g !== c.g)) v += w.voidSuit
    if (!best && c.g === 0) v += x.soloist === x.seat ? w.trumpLeadSolo : x.re ? w.trumpLeadRe : w.trumpLeadKontra
    return { card: c, value: v }
  })
}

export function bestRated(rated: readonly Rated[]): Rated {
  let top = rated[0]
  for (const r of rated) if (r.value > top.value) top = r
  return top
}

/** Low trumps that carry points: the trump suit itself, without pigs. */
const isCounter = (c: SimCard): boolean => c.card.rank !== 'J' && c.card.rank !== 'Q' && !isHeartTen(c) && c.p < 40
const isHeartTen = (c: SimCard): boolean => c.card.suit === 'hearts' && c.card.rank === '10'

/** Queens, ♥10 and pigs: they win tricks, so they are not for throwing away. */
const isHigh = (c: SimCard): boolean => c.g === 0 && c.p >= 40
/** Tricks in which a plain ace that nobody has led yet usually still walks. */
const EARLY = 3
/** A trick this rich is worth taking away from an opponent, and this much may still be thrown on it. */
const RICH = 14
const POOR = 4

/** A plain ace whose suit has not been led, and is not so long in the own hand that others must lack it. */
function isFreshAce(c: SimCard, hand: readonly SimCard[], x: Situation): boolean {
  if (c.g === 0 || c.card.rank !== 'A' || x.memory.led & (1 << c.g)) return false
  if (x.memory.voids.some((v, s) => s !== x.seat && v & (1 << c.g) && x.mate(s) < 1)) return false
  const left = x.memory.out[c.g].reduce((a, b) => a + b, 0)
  return hand.filter(h => h.g === c.g).length * 2 <= left
}

/**
 * What every seasoned player does without thinking. Leaves out the cards that go against it, so that
 * neither a rough rating nor noisy imagined rounds can talk a bot into them. There is always one left.
 */
export function sensible(rated: readonly Rated[], hand: readonly SimCard[], trick: readonly SimPlay[], x: Situation): Rated[] {
  let left = [...rated]
  const keep = (test: (c: SimCard) => boolean) => {
    const some = left.filter(r => test(r.card))
    if (some.length) left = some
  }
  const alone = x.soloist !== null
  if (!trick.length) {
    // Fresh aces first, before somebody else has run out of the suit.
    if (!alone && hand.length > x.size - EARLY) keep(c => isFreshAce(c, hand, x))
    return left
  }
  const best = simWinner(trick, x.secondAllowed)
  const takes = (c: SimCard) => simBeats(c, best.c, x.secondAllowed)
  // Better a queen than a full card, though, unless a partner gets it.
  const mate = x.mate(best.seat)
  if (!alone && (mate === 1 || left.some(r => !isHigh(r.card) && r.card.pts < 10))) keep(c => takes(c) || !isHigh(c))
  if (trick.length < SEATS - 1) return left

  // In last seat the trick is decided by the card itself.
  if (!alone && mate === 1) keep(c => c.pts >= 10 && !isHigh(c))
  if (!alone && mate === 0) {
    if (trick.reduce((sum, p) => sum + p.c.pts, 0) >= RICH) keep(takes)
    const cheapest = Math.min(...left.filter(r => !takes(r.card)).map(r => r.card.pts))
    keep(c => takes(c) || c.pts <= Math.max(POOR, cheapest))
  }
  // A ♥10 or a queen has no business in the trick if a lower trump takes it as well.
  const winners = left.filter(r => r.card.g === 0 && takes(r.card))
  // ♣J may be worth saving for the last trick, so it does not rule out a queen.
  const others = winners.filter(r => !isCharlie(r.card.card) && !isHeartTen(r.card))
  const enough = Math.min(...(others.length ? others : winners).map(r => r.card.r))
  return left.filter(r => !winners.includes(r) || isCounter(r.card) || r.card.r <= enough)
}
