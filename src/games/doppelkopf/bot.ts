import { cardPoints, sumPoints, SUITS, type Card } from '../../core/cards'
import { dealUnseen, type Slot } from '../../core/determinize'
import type { BotLevel } from '../../core/game'
import { shownVoids } from '../../core/trick'
import { bestOf, distinct, simDeck, simLegal, simulate, type SimCard, type SimPlay } from '../../core/trickSim'
import { bestRated, copyMemory, newMemory, ratePlays, remember, sensible, type Memory, type Situation } from './policy'
import { dokoDeck, dokoRules, isCharlie, isClubQueen, isFox, isSolo, scoreRound, SEATS } from './rules'
import { SOLOS, type DokoAction, type DokoGame, type DokoOptions, type DokoView, type Level, type Party, type Reservation, type Solo } from './types'

/** How long Sharp thinks about a card: imagined rounds, but no longer than the time. Tests set a fixed number. */
export const THINKING = { ms: 80, samples: 160 }
/** What a card point of the rating counts for next to the result of the imagined rounds. */
const TRUST = 0.02
const handSize = (o: DokoOptions): number => (o.nines ? 12 : 10)
const simCache = new Map<string, Map<string, SimCard>>()

/** Precomputed card ranks for a game under the table's options. */
function simFor(kind: DokoGame, o: DokoOptions, pigs: boolean, superPigs: boolean): Map<string, SimCard> {
  const trumpGame = kind === 'wedding' || kind === 'poverty' ? 'normal' : kind
  const key = [trumpGame, o.nines, o.secondTenWins, pigs, superPigs].join()
  let sim = simCache.get(key)
  if (!sim) {
    sim = simDeck(dokoDeck(o), dokoRules(trumpGame, o, pigs, superPigs))
    simCache.set(key, sim)
  }
  return sim
}

/** Rough strength of a hand in a game; 0 is an average hand. */
export function strength(hand: readonly Card[], kind: DokoGame, o: DokoOptions): number {
  const rules = dokoRules(kind, o)
  const size = handSize(o)
  let v = 0
  let trumps = 0
  for (const c of hand) {
    if (rules.group(c) !== 'trump') continue
    trumps++
    const p = rules.power(c)
    v += p >= 50 ? 1.5 : p >= 43 ? 1.2 : p >= 40 ? 0.8 : p >= 30 ? 0.35 : 0.1
  }
  for (const suit of SUITS) {
    const cards = hand.filter(c => rules.group(c) === suit)
    const aces = cards.filter(c => c.rank === 'A').length
    // A single ace usually walks; a second one, or one in a long suit, gets trumped.
    if (aces > 0) v += kind === 'soloNone' ? aces * 1.1 + cards.length * 0.2 : cards.length <= 3 ? 1 : 0.5
    if (cards.length === 0) v += 0.4
  }
  return kind.startsWith('solo') ? v + trumps * 0.35 : v + (trumps - size / 2) * 0.45 - 4.2
}

/** Solos worth a closer look, best first. */
function soloScore(hand: readonly Card[], solo: Solo, o: DokoOptions): number {
  const count = (f: (c: Card) => boolean) => hand.filter(f).length
  const aces = count(c => c.rank === 'A')
  const tens = count(c => c.rank === '10' && hand.some(a => a.rank === 'A' && a.suit === c.suit))
  switch (solo) {
    case 'soloQueens':
    case 'soloJacks': {
      const rank = solo === 'soloQueens' ? 'Q' : 'J'
      const trumps = count(c => c.rank === rank)
      const top = count(c => c.rank === rank && c.suit === 'clubs')
      return trumps * 1.1 + top * 0.8 + aces + tens * 0.4 - 10.9
    }
    case 'soloNone':
      return aces * 1.5 + tens * 0.7 - 9.4
    default:
      return strength(hand, solo, o) - 12
  }
}

function chooseReservation(view: DokoView, level: BotLevel, random: () => number): Reservation {
  const { hand, options, choices } = view
  const solos = SOLOS.map(s => ({ s, v: soloScore(hand, s, options) })).sort((a, b) => b.v - a.v)
  const forced = view.forcedSolo === view.seat
  const owes = options.mandatorySolo && !view.soloDone[view.seat]
  if (level === 'sharp' && (forced || solos[0].v > -3)) {
    const top = solos.slice(0, forced ? 4 : 3).map(x => x.s)
    const { best, means } = bestOf<Solo>(top, 50, THINKING.ms, () => {
      const hands = guessHands(view, random)
      return (
        hands &&
        (s => {
          const solo: DokoView = { ...view, kind: s, soloist: view.seat, parties: view.parties.map((_, i) => (i === view.seat ? 're' : 'kontra')) }
          return playOut(solo, newMemory(simFor(s, options, false, false).values()), hands, null, random).score
        })
      )
    })
    if (forced || Math.max(...means) > (owes ? 1 : 3)) return best
  } else if (forced || solos[0].v > (owes ? -0.6 : 0)) return solos[0].s
  if (choices.includes('nines')) return 'nines'
  if (choices.includes('poverty')) return 'poverty'
  return choices.includes('wedding') ? 'wedding' : 'healthy'
}

/** Trumps and cards from short suits first, aces last. */
function cardsToGive(view: DokoView): Card[] {
  const rules = dokoRules('poverty', view.options)
  const giving = view.phase === 'povertyGive'
  const length = (c: Card) => view.hand.filter(o => rules.group(o) === rules.group(c)).length
  const rate = (c: Card) => {
    if (rules.group(c) === 'trump') return giving ? 100 : -100
    return (c.rank === 'A' ? -20 : 0) - length(c) * 3 + (giving ? cardPoints(c) * 0.3 : -cardPoints(c) * 0.2)
  }
  return [...view.hand].sort((a, b) => rate(b) - rate(a)).slice(0, 3)
}

/** Below this a player would hardly have said Re or Kontra, or have chosen a solo. */
const SAID = { re: 1.6, kontra: 2.4, solo: -1.5 }

/**
 * Imagined hands for the other three. Whoever plays a solo or has announced holds good cards, so hands
 * too weak for that are dealt again; if none fits, the least surprising one is taken.
 */
function guessHands(view: DokoView, random: () => number): Card[][] | null {
  const claims: { seat: number; lack(hand: readonly Card[]): number }[] = []
  if (view.phase === 'playing') {
    const { soloist, kind, options } = view
    if (isSolo(kind)) {
      // A mandatory solo says nothing about the cards.
      if (soloist !== view.seat && !options.mandatorySolo) claims.push({ seat: soloist!, lack: h => SAID.solo - soloScore(h, kind, options) })
    } else if (kind === 'normal') {
      for (const a of view.announcements) if (a.seat !== view.seat && !a.late && !claims.some(c => c.seat === a.seat)) claims.push({ seat: a.seat, lack: h => SAID[a.party] - strength(h, 'normal', options) })
    }
  }
  if (!claims.length) return dealHands(view, random)
  const played = (seat: number) => [...view.tricks.flatMap(t => t.plays), ...view.trick].filter(p => p.seat === seat).map(p => p.card)
  const before = claims.map(c => played(c.seat))
  let best: Card[][] | null = null
  let least = Infinity
  for (let i = 0; i < (isSolo(view.kind) ? 30 : 8); i++) {
    const hands = dealHands(view, random)
    if (!hands) return best
    const lack = claims.reduce((sum, c, k) => sum + Math.max(0, c.lack([...hands[c.seat], ...before[k]])), 0)
    if (lack < least) {
      best = hands
      least = lack
    }
    if (lack === 0) break
  }
  return best
}

/** Deals the unseen cards to the other three seats, respecting everything publicly known. */
function dealHands(view: DokoView, random: () => number): Card[][] | null {
  const played = [...view.tricks.map(t => t.plays), view.trick]
  const seen = new Set(view.hand.map(c => c.id))
  for (const plays of played) for (const p of plays) seen.add(p.card.id)
  const rules = dokoRules(view.kind, view.options, view.pigs !== null, view.superPigs !== null)
  const voids = shownVoids(rules, SEATS, played)
  const unseen = dokoDeck(view.options).filter(c => !seen.has(c.id))
  const normal = view.kind === 'normal' && view.phase === 'playing'
  const hands: Card[][] = [[], [], [], []]
  const assign = (seat: number, test: (c: Card) => boolean) => {
    const i = unseen.findIndex(test)
    if (i >= 0 && hands[seat].length < view.handCounts[seat]) hands[seat].push(...unseen.splice(i, 1))
  }
  const queenPlayed = (seat: number) => played.some(ps => ps.some(p => p.seat === seat && isClubQueen(p.card)))
  for (let s = 0; s < SEATS; s++) {
    if (s === view.seat) continue
    if (normal && view.parties[s] === 're' && !queenPlayed(s)) assign(s, isClubQueen)
    if (view.wedding?.seat === s) for (let k = 0; k < 2; k++) assign(s, isClubQueen)
    if (view.pigs === s) assign(s, isFox)
  }
  const slots: Slot[] = hands.map((h, s) => ({
    count: s === view.seat ? 0 : view.handCounts[s] - h.length,
    allowed: c => {
      const g = rules.group(c)
      if (voids[s].has(g)) return false
      if (normal && view.parties[s] === 'kontra' && isClubQueen(c)) return false
      return !(view.poverty?.poor === s && view.poverty.returnedTrumps === 0 && g === 'trump')
    },
  }))
  const dealt = dealUnseen(unseen, slots, random)
  if (!dealt) return null
  return hands.map((h, s) => (s === view.seat ? view.hand : [...h, ...dealt[s]]))
}

/** Who plays with whom in an imagined deal. */
function partiesIn(view: DokoView, hands: readonly (readonly Card[])[]): Party[] {
  const alone = (seat: number) => hands.map((_, s): Party => (s === seat ? 're' : 'kontra'))
  if (isSolo(view.kind)) return alone(view.soloist!)
  if (view.poverty && view.kind === 'poverty') return hands.map((_, s) => (s === view.poverty!.poor || s === view.poverty!.rich ? 're' : 'kontra'))
  if (view.wedding) return view.wedding.partner === null ? alone(view.wedding.seat) : hands.map((_, s) => (s === view.wedding!.seat || s === view.wedding!.partner ? 're' : 'kontra'))
  const queens = new Set<number>()
  hands.forEach((h, s) => h.some(isClubQueen) && queens.add(s))
  for (const plays of [...view.tricks.map(t => t.plays), view.trick]) for (const p of plays) if (isClubQueen(p.card)) queens.add(p.seat)
  return hands.map((_, s) => (queens.has(s) ? 're' : 'kontra'))
}

/** Everything the cards on the table have told. */
function memoryOf(view: DokoView, sim: Map<string, SimCard>): Memory {
  const memory = newMemory(sim.values())
  for (const plays of [...view.tricks.map(t => t.plays), view.trick]) {
    const led = plays.length ? sim.get(plays[0].card.id)!.g : 0
    for (const p of plays) remember(memory, p.seat, sim.get(p.card.id)!, led)
  }
  return memory
}

/** How likely `other` plays with `seat`, if `known` tells whose side is public. */
function mateChance(seat: number, other: number, parties: readonly (Party | null)[], known: readonly boolean[]): number {
  const mine = parties[seat]
  if (known[other]) return parties[other] === mine && mine !== null ? 1 : 0
  // Two against two: one partner among the others, unless that one is known already.
  let hidden = 0
  for (let s = 0; s < SEATS; s++) {
    if (s === seat) continue
    if (!known[s]) hidden++
    else if (parties[s] === mine) return 0
  }
  return 1 / hidden
}

/** Plays an imagined deal to its end and scores it for the viewer. `extra` adds an announcement. */
function playOut(view: DokoView, table: Memory, hands: readonly (readonly Card[])[], first: SimCard | null, random: () => number, extra: Level = 0): { score: number; won: boolean } {
  const o = view.options
  const sim = simFor(view.kind, o, view.pigs !== null, view.superPigs !== null)
  let parties = partiesIn(view, hands)
  let openWedding = view.wedding !== null && view.wedding.clarifiedIn === null
  const points = [0, 0, 0, 0]
  const count = [0, 0, 0, 0]
  const specials: { code: string; seat: number; from: number }[] = []
  const collect = (plays: { seat: number; card: Card }[], winner: number, pts: number, last: boolean) => {
    points[winner] += pts
    count[winner]++
    if (pts >= 40) specials.push({ code: 'doppelkopf', seat: winner, from: -1 })
    for (const p of plays) if (view.pigs === null && isFox(p.card)) specials.push({ code: 'fox', seat: winner, from: p.seat })
    if (last && isCharlie(plays.find(p => p.seat === winner)!.card)) specials.push({ code: 'charlie', seat: winner, from: -1 })
    if (last && o.charlieCaught) for (const p of plays) if (isCharlie(p.card)) specials.push({ code: 'charlieCaught', seat: winner, from: p.seat })
  }
  view.tricks.forEach(t => collect(t.plays, t.winner, t.points, false))
  // Players in the imagined round only know the sides that have come to light.
  const known = view.parties.map(p => p !== null || openWedding)
  const silent = parties.map((p, s) => p === 're' && parties.every((q, i) => i === s || q !== 're'))
  const memory = copyMemory(table)
  const foxes = !isSolo(view.kind) && view.pigs === null
  let done = view.tricks.length
  simulate(
    {
      hands: hands.map(h => h.map(c => sim.get(c.id)!)),
      ring: [0, 1, 2, 3],
      trick: view.trick.map(p => ({ seat: p.seat, c: sim.get(p.card.id)! })),
      turn: view.phase === 'playing' ? view.turn : (view.dealer + 1) % SEATS,
      soloist: isSolo(view.kind) ? view.soloist : null,
      mate: (a, b) => parties[a] === parties[b],
      mode: 'points',
      secondInLast: !o.lastTrickFirstTen,
      play: (seat, hand, trick, secondAllowed) =>
        bestRated(
          ratePlays(hand, trick, {
            seat,
            memory,
            mate: other => (silent[seat] ? 0 : mateChance(seat, other, parties, known)),
            re: openWedding ? null : parties[seat] === 're',
            soloist: isSolo(view.kind) || silent[seat] ? parties.indexOf('re') : null,
            secondAllowed,
            foxes,
            size: handSize(o),
          }),
        ).card,
      onPlay: (seat, c, trick) => {
        remember(memory, seat, c, trick[0].c.g)
        if (isClubQueen(c.card) && !openWedding) {
          known[seat] = true
          if (known.filter((k, s) => k && parties[s] === 're').length === 2) known.fill(true)
        }
      },
      onTrick: (plays, winner, pts, last) => {
        collect(plays.map(p => ({ seat: p.seat, card: p.c.card })), winner, pts, last)
        done++
        if (openWedding) {
          const bride = view.wedding!.seat
          if (winner !== bride) {
            parties = parties.map((_, s) => (s === bride || s === winner ? 're' : 'kontra'))
            openWedding = false
            silent.fill(false)
          } else if (done >= 3) openWedding = false
        }
      },
      random,
    },
    first,
  )
  const side = (p: Party, values: number[]) => values.reduce((sum, v, s) => sum + (parties[s] === p ? v : 0), 0)
  const solo = parties.filter(p => p === 're').length === 1
  const announced = { ...view.announced }
  const mine = parties[view.seat]
  if (extra > announced[mine]) announced[mine] = extra
  const { value, winner } = scoreRound({
    points: { re: side('re', points), kontra: side('kontra', points) },
    tricks: { re: side('re', count), kontra: side('kontra', count) },
    announced,
    solo,
    specials: specials.filter(s => s.from < 0 || parties[s.from] !== parties[s.seat]).map(s => ({ code: s.code, side: parties[s.seat] })),
  })
  const sign = mine === 're' ? 1 : -1
  return { score: sign * value * (solo && mine === 're' ? 3 : 1) + side(mine, points) * 0.012, won: winner === mine }
}

function choosePlay(view: DokoView, level: BotLevel, random: () => number): string {
  const sim = simFor(view.kind, view.options, view.pigs !== null, view.superPigs !== null)
  const hand = view.hand.map(c => sim.get(c.id)!)
  const trick: SimPlay[] = view.trick.map(p => ({ seat: p.seat, c: sim.get(p.card.id)! }))
  const options = distinct(simLegal(hand, trick))
  if (options.length === 1) return options[0].card.id
  const memory = memoryOf(view, sim)
  const known = view.parties.map(p => p !== null)
  const parties = view.parties.map((p, s) => (s === view.seat ? view.myParty : p))
  const situation: Situation = {
    seat: view.seat,
    memory,
    mate: s => (view.soloist === view.seat ? 0 : mateChance(view.seat, s, parties, known)),
    re: view.myParty && view.myParty === 're',
    soloist: view.soloist,
    secondAllowed: view.hand.length > 1 || !view.options.lastTrickFirstTen,
    foxes: !isSolo(view.kind) && view.pigs === null,
    size: handSize(view.options),
  }
  const rated = sensible(ratePlays(hand, trick, situation), hand, trick, situation).filter(r => options.includes(r.card))
  if (level === 'relaxed' || rated.length === 1) return bestRated(rated).card.card.id
  const { means } = bestOf(rated, THINKING.samples, THINKING.ms, () => {
    const hands = guessHands(view, random)
    return hands && (r => playOut(view, memory, hands, r.card, random).score)
  })
  // Imagined rounds are noisy; the rating knows which cards are worth keeping and settles near ties.
  const score = (k: number) => means[k] + rated[k].value * TRUST
  let top = 0
  rated.forEach((_, k) => score(k) > score(top) && (top = k))
  return rated[top].card.card.id
}

/** How many of the imagined rounds an announcement has to win. A soloist has picked the game, so theirs go better than imagined. */
const SURE = { usual: 0.72, againstSolo: 0.9 }

/** An announcement worth making now, or null. */
function chooseAnnouncement(view: DokoView, level: BotLevel, random: () => number): Level | null {
  const range = view.canAnnounce
  if (!range || !view.myParty) return null
  if (level === 'relaxed') {
    // One look, in the first trick, at the cards alone.
    if (range.min !== 1 || view.hand.length < handSize(view.options) || isSolo(view.kind)) return null
    // Kontra lacks a ♣Q and may face two good hands: it takes far more to win as often.
    return strength(view.hand, view.kind, view.options) > (view.myParty === 're' ? 2 : 3.4) ? 1 : null
  }
  // Waiting costs nothing while the deadline has not come, and shows more cards.
  const memory = memoryOf(view, simFor(view.kind, view.options, view.pigs !== null, view.superPigs !== null))
  let rounds = 0
  let wins = 0
  const { best, means } = bestOf<Level>([0, range.min], 70, THINKING.ms / 2, () => {
    const hands = guessHands(view, random)
    if (!hands) return null
    // The same course of play, scored with and without the announcement.
    const seed = random()
    return l => {
      let s = seed
      const replay = () => (s = (s * 9301.7 + 0.2113) % 1)
      const { score, won } = playOut(view, memory, hands, null, replay, l)
      if (l > 0) {
        rounds++
        if (won) wins++
      }
      return score
    }
  })
  const sure = isSolo(view.kind) && view.soloist !== view.seat ? SURE.againstSolo : SURE.usual
  return best !== 0 && means[1] - means[0] > 0.7 && wins / rounds >= sure ? range.min : null
}

export function chooseBotAction(view: DokoView, level: BotLevel, random: () => number): DokoAction | null {
  switch (view.phase) {
    case 'reservations':
      return view.choices.length ? { type: 'declare', reservation: chooseReservation(view, level, random) } : null
    case 'roundEnd':
      return view.ready[view.seat] ? null : { type: 'ready' }
    case 'gameOver':
      return null
  }
  if (view.turn !== view.seat) return null
  switch (view.phase) {
    case 'povertyGive':
    case 'povertyReturn':
      return { type: 'give', cards: cardsToGive(view).map(c => c.id) }
    case 'povertyOffer':
      return { type: 'takePoverty', accept: strength(view.hand, 'normal', view.options) > 1.2 }
    case 'playing': {
      const announce = chooseAnnouncement(view, level, random)
      return announce ? { type: 'announce', level: announce } : { type: 'play', card: choosePlay(view, level, random) }
    }
  }
}

/** Points still in play, for tests. */
export const totalPoints = (o: DokoOptions): number => sumPoints(dokoDeck(o))
