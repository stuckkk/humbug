import type { TFunction } from 'i18next'
import type { Card } from '../../core/cards'
import { isFox } from '../../games/doppelkopf/rules'
import type { DokoView, Level, Party } from '../../games/doppelkopf/types'
import type { DurakView } from '../../games/durak/types'
import type { AnyView } from '../../games/registry'

/** Something said or shown at the table that nobody should miss. */
export interface TableEvent {
  /** Unique within the session. */
  key: string
  /** Who it is about; empty for everyone. */
  name: string
  text: string
  note?: string
  card?: Card
}

export const levelName = (t: TFunction, party: Party, level: Level): string => (level === 1 ? t(`doko.${party}`) : t(`doko.levels.${level}`))

type Name = (seat: number) => string

/** What has happened in this round apart from the cards played, oldest first: for the stamps on the table. */
export function eventsOf(view: AnyView, name: Name, t: TFunction): TableEvent[] {
  if (view.game === 'doppelkopf') return dokoEvents(view, name, t)
  return view.game === 'durak' ? durakEvents(view, name, t) : []
}

function durakEvents(view: DurakView, name: Name, t: TFunction): TableEvent[] {
  return view.calls.map((c, i) => ({
    key: `${view.round}/call${i}`,
    name: t('durak.called', { name: name(c.caller) }),
    text: t(c.right ? 'durak.bluffed' : 'durak.honest', { name: name(c.by) }),
    note: c.right ? undefined : t('durak.silenced', { name: name(c.caller) }),
    card: c.card,
  }))
}

function dokoEvents(view: DokoView, name: Name, t: TFunction): TableEvent[] {
  const played = [...view.tricks.flatMap(x => x.plays), ...view.trick].map(p => p.card)
  const out = view.announcements.map((a): TableEvent => ({ key: `${view.round}/${a.party}${a.level}`, name: name(a.seat), text: levelName(t, a.party, a.level) }))
  // The holder knows about the pigs from the start; they are public once the first one lies on the table.
  if (view.pigs !== null && played.some(isFox)) out.push({ key: `${view.round}/pigs`, name: name(view.pigs), text: t('doko.pigs') })
  if (view.superPigs !== null && played.some(c => c.suit === 'diamonds' && c.rank === '9')) out.push({ key: `${view.round}/superPigs`, name: name(view.superPigs), text: t('doko.superPigs') })
  return out
}
