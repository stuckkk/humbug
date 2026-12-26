import type { TFunction } from 'i18next'
import type { Card } from '../../core/cards'
import type { CompletedTrick, Play } from '../../core/trick'
import { isFox, isSolo } from '../../games/doppelkopf/rules'
import type { DokoView, Level, Party } from '../../games/doppelkopf/types'
import type { DurakView } from '../../games/durak/types'
import type { AnyView } from '../../games/registry'
import type { SkatView } from '../../games/skat/types'
import { dokoGameName, skatGameName } from '../games/names'

/** Something said or shown at the table that nobody should miss. */
export interface TableEvent {
  /** Unique within the session. */
  key: string
  /** Who it is about; empty for everyone. */
  name: string
  text: string
  note?: string
  card?: Card
  /** The trick it happened in, for games with tricks; 0 before the first. */
  trick?: number
  /** Stamped onto the table: large, briefly without a sound, or not at all and only in the log. */
  stamp?: 'brief' | 'none'
}

export const levelName = (t: TFunction, party: Party, level: Level): string => (level === 1 ? t(`doko.${party}`) : t(`doko.levels.${level}`))

type Name = (seat: number) => string

/**
 * What has happened in this round apart from the cards played, oldest first. The stamps on the table and
 * the log both come from here, so they always agree.
 */
export function eventsOf(view: AnyView, name: Name, t: TFunction): TableEvent[] {
  const events = view.game === 'doppelkopf' ? dokoEvents(view, name, t) : view.game === 'skat' ? skatEvents(view, name, t) : durakEvents(view, name, t)
  // The same round may be dealt more than once; every redeal comes with a notice.
  return events.map(e => ({ ...e, key: `${view.round}.${view.notice?.n ?? 0}/${e.key}` }))
}

function durakEvents(view: DurakView, name: Name, t: TFunction): TableEvent[] {
  return view.calls.map((c, i) => ({
    key: `call${i}`,
    name: t('durak.called', { name: name(c.caller) }),
    text: t(c.right ? 'durak.bluffed' : 'durak.honest', { name: name(c.by) }),
    note: c.resting ? t('durak.resting') : c.right ? undefined : t('durak.silenced', { name: name(c.caller) }),
    card: c.card,
  }))
}

/** The trick in which such a card was first played, or null. */
function firstPlayed(view: { tricks: CompletedTrick[]; trick: Play[] }, test: (c: Card) => boolean): number | null {
  const i = [...view.tricks.map(x => x.plays), view.trick].findIndex(plays => plays.some(p => test(p.card)))
  return i < 0 ? null : i + 1
}

function dokoEvents(view: DokoView, name: Name, t: TFunction): TableEvent[] {
  if (view.phase === 'reservations' || !view.hadReservation) return []
  const out: (TableEvent & { trick: number })[] = []
  const { wedding, poverty } = view
  const opener = isSolo(view.kind) ? view.soloist : (poverty?.poor ?? wedding?.seat ?? null)
  if (view.hadReservation.every(r => !r)) out.push({ key: 'healthy', name: '', text: t('doko.allHealthy'), trick: 0, stamp: 'brief' })
  // Only the winning reservation is named; of the others one learns that they had one.
  view.hadReservation.forEach((had, s) => {
    if (had && s !== opener) out.push({ key: `reservation${s}`, name: name(s), text: t('doko.vorbehalt'), trick: 0, stamp: 'none' })
  })
  if (opener !== null) out.push({ key: 'game', name: name(opener), text: dokoGameName(t, view.kind), trick: 0 })
  if (poverty && poverty.rich !== null && poverty.returnedTrumps !== null) {
    out.push({ key: 'rich', name: name(poverty.rich), text: t('doko.takesPoverty'), note: t('doko.returned', { count: poverty.returnedTrumps }), trick: 0 })
  }
  for (const a of view.announcements) out.push({ key: `${a.party}${a.level}`, name: name(a.seat), text: levelName(t, a.party, a.level), trick: a.trick ?? 1 })
  // The holder knows about the pigs from the start; they are public once the first one lies on the table.
  const pigs = view.pigs === null ? null : firstPlayed(view, isFox)
  if (pigs !== null) out.push({ key: 'pigs', name: name(view.pigs!), text: t('doko.pigs'), trick: pigs })
  const superPigs = view.superPigs === null ? null : firstPlayed(view, c => c.suit === 'diamonds' && c.rank === '9')
  if (superPigs !== null) out.push({ key: 'superPigs', name: name(view.superPigs!), text: t('doko.superPigs'), trick: superPigs })
  if (wedding && wedding.clarifiedIn !== null) {
    const alone = wedding.partner === null
    out.push({ key: 'partner', name: alone ? name(wedding.seat) : `${name(wedding.seat)} & ${name(wedding.partner!)}`, text: t(alone ? 'doko.alone' : 'doko.couple'), trick: wedding.clarifiedIn })
  }
  return out.sort((a, b) => a.trick - b.trick)
}

function skatEvents(view: SkatView, name: Name, t: TFunction): TableEvent[] {
  const out: TableEvent[] = []
  if (view.ramsch) out.push({ key: 'ramsch', name: '', text: t('skat.ramsch'), note: t('skat.allPassed'), trick: 0 })
  if (view.declaration) out.push({ key: 'game', name: name(view.declarer!), text: skatGameName(t, view.declaration), trick: 0 })
  if (view.kontra) out.push({ key: 'kontra', name: name(view.kontra.by), text: t('skat.kontra'), trick: 1 })
  if (view.kontra?.re) out.push({ key: 're', name: name(view.declarer!), text: t('skat.re'), trick: 1 })
  return out
}
