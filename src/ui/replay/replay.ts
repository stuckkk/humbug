import type { Card } from '../../core/cards'
import type { CompletedTrick, Play, TrickRules } from '../../core/trick'
import { dokoRules } from '../../games/doppelkopf/rules'
import type { DurakView, LoggedBout } from '../../games/durak/types'
import type { AnyView } from '../../games/registry'
import { skatRules } from '../../games/skat/rules'
import { durakOrder, sortHand } from '../table/sort'
import { isOver } from '../table/turns'

/** One player's cards at a moment of the replay. */
export interface HandAt {
  seat: number
  /** What they held at the start of the round (in Durak: of the bout), sorted. */
  cards: Card[]
  /** Cards played earlier. */
  gone: ReadonlySet<string>
  /** Cards on the table now. */
  onTable: ReadonlySet<string>
  /** Card points taken so far; null in Durak. */
  points: number | null
}

export interface Moment {
  /** The trick or bout shown, from 0; -1 before the first card. */
  chapter: number
  /** All its cards are on the table. */
  finished: boolean
  hands: HandAt[]
  /** Trick games: the cards on the table, and the tricks finished so far (with this one, once it is). */
  trick: Play[]
  tricks: CompletedTrick[]
  bout: LoggedBout | null
}

/** A finished round, to be looked at step by step. */
export interface Replay {
  /** Tricks or bouts. */
  chapters: number
  /** The last step; the first is 0. */
  last: number
  /** The step that shows a whole trick or bout. */
  stepOf(chapter: number): number
  at(step: number): Moment
  isTrump(card: Card): boolean
}

const idsOf = (cards: readonly Card[]) => new Set(cards.map(c => c.id))

/** Step 0 shows the starting hands; each step after that plays one card. */
export function trickReplay(tricks: readonly CompletedTrick[], leftover: readonly (readonly Card[])[] | null, seats: readonly number[], rules: TrickRules): Replay {
  const size = tricks[0].plays.length
  const plays = tricks.flatMap(t => t.plays)
  const start = new Map(seats.map(s => [s, sortHand([...plays.filter(p => p.seat === s).map(p => p.card), ...(leftover?.[s] ?? [])], rules)]))
  return {
    chapters: tricks.length,
    last: plays.length,
    stepOf: chapter => (chapter + 1) * size,
    isTrump: c => rules.group(c) === 'trump',
    at(step) {
      const chapter = Math.ceil(step / size) - 1
      const first = Math.max(0, chapter) * size
      const trick = plays.slice(first, step)
      const finished = trick.length === size
      const done = tricks.slice(0, Math.max(0, chapter) + Number(finished))
      const gone = idsOf(plays.slice(0, first).map(p => p.card))
      const onTable = idsOf(trick.map(p => p.card))
      return {
        chapter,
        finished,
        trick,
        tricks: done,
        bout: null,
        hands: seats.map(seat => ({ seat, cards: start.get(seat)!, gone, onTable, points: done.reduce((n, t) => n + (t.winner === seat ? t.points : 0), 0) })),
      }
    },
  }
}

/** Every step shows a whole bout: in which order its cards came is not recorded. */
export function boutReplay(log: readonly LoggedBout[], seats: readonly number[], rules: TrickRules): Replay {
  return {
    chapters: log.length,
    last: log.length - 1,
    stepOf: chapter => chapter,
    isTrump: c => rules.group(c) === 'trump',
    at(step) {
      const bout = log[step]
      const onTable = idsOf(bout.pairs.flatMap(p => (p.defense ? [p.attack, p.defense] : [p.attack])))
      const gone = new Set<string>()
      return { chapter: step, finished: true, trick: [], tricks: [], bout, hands: seats.map(seat => ({ seat, cards: sortHand(bout.hands[seat], rules), gone, onTable, points: null })) }
    },
  }
}

const durakReplay = (view: DurakView): Replay | null => {
  const seats = view.scores.map((_, i) => (view.seat + i) % view.scores.length)
  return view.log?.length ? boutReplay(view.log, seats, durakOrder(view.trump)) : null
}

/** The round that has just ended, the viewer first and then clockwise; null while it runs. */
export function replayOf(view: AnyView): Replay | null {
  if (!isOver(view)) return null
  if (view.game === 'durak') return durakReplay(view)
  if (!view.tricks.length) return null
  const all = view.scores.map((_, i) => (view.seat + i) % view.scores.length)
  if (view.game === 'skat') {
    return trickReplay(view.tricks, view.leftover, all.filter(s => view.active.includes(s)), skatRules(view.declaration?.contract ?? 'grand'))
  }
  return trickReplay(view.tricks, null, all, dokoRules(view.kind, view.options, view.pigs !== null, view.superPigs !== null))
}
