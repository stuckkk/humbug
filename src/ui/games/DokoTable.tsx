import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Card } from '../../core/cards'
import { dokoRules, isClubQueen, isFox, isSolo } from '../../games/doppelkopf/rules'
import { sidesOf } from '../../games/doppelkopf/view'
import type { DokoAction, DokoView, Level, Reservation, Solo } from '../../games/doppelkopf/types'
import { levelName } from '../table/events'
import { Hand } from '../table/Hand'
import { usePlay } from '../table/hooks'
import { sortHand } from '../table/sort'
import { Table, type Badge, type TableContext } from '../table/Table'
import { Trick } from '../table/Trick'
import { activeSeats } from '../table/turns'
import styles from './Doko.module.css'

export function DokoTable({ view, ctx }: { view: DokoView; ctx: TableContext }) {
  const { t } = useTranslation()
  const me = view.seat
  const act = (a: DokoAction) => ctx.act(a)
  const active = activeSeats(view)
  const mine = active.includes(me)
  const [menu, setMenu] = useState(false)
  const [solo, setSolo] = useState<{ round: number; kind: Solo } | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [more, setMore] = useState(false)
  const { raised, tap } = usePlay(view, c => act({ type: 'play', card: c.id }))

  const declaring = view.phase === 'reservations' && view.choices.length > 0
  const forced = view.forcedSolo === me && declaring
  const preview = declaring && solo?.round === view.round ? solo.kind : null
  const rules = dokoRules(preview ?? view.kind, view.options, view.pigs !== null, view.superPigs !== null)
  const isTrump = (c: Card) => rules.group(c) === 'trump'
  const cards = sortHand(view.hand, rules)

  const giving = (view.phase === 'povertyGive' || view.phase === 'povertyReturn') && view.turn === me
  // All trumps have to go, so they are laid out already.
  const given = !giving ? [] : view.phase === 'povertyGive' ? [...view.hand.filter(isTrump).map(c => c.id), ...picked] : picked
  const chosen = given.filter((id, i) => given.indexOf(id) === i && view.hand.some(c => c.id === id))

  const onCard = (c: Card) => {
    if (!giving) return tap(c)
    if (view.phase === 'povertyGive' && isTrump(c)) return
    setPicked(p => (p.includes(c.id) ? p.filter(x => x !== c.id) : chosen.length < 3 ? [...p, c.id] : p))
  }

  const declare = (reservation: Reservation) => {
    act({ type: 'declare', reservation })
    setMenu(false)
    setSolo(null)
  }

  // The holder knows about the pigs from the start; they are public once the first one lies on the table.
  const played = [...view.tricks.flatMap(x => x.plays), ...view.trick].map(p => p.card)
  const pigsOut = view.pigs !== null && played.some(isFox)
  const superPigsOut = view.superPigs !== null && played.some(c => c.suit === 'diamonds' && c.rank === '9')

  const sides = sidesOf(view)

  const badges = (seat: number): Badge[] => {
    const out: Badge[] = []
    const said = view.announcements.filter(a => a.seat === seat)
    const party = seat === me ? view.myParty : view.parties[seat]
    if (party) out.push({ text: t(`doko.${party}`), called: said.length > 0 })
    const top = Math.max(0, ...said.map(a => a.level))
    if (top >= 2) out.push({ text: t(`doko.levels.${top}`), called: true })
    if (view.phase !== 'reservations') {
      if (view.soloist === seat && isSolo(view.kind)) out.push({ text: t('doko.soloist') })
      if (view.wedding?.seat === seat) out.push({ text: t('doko.bride') })
      if (view.poverty?.poor === seat) out.push({ text: t('doko.poor') })
    }
    if (view.pigs === seat) out.push({ text: t('doko.pigs'), called: pigsOut })
    if (view.superPigs === seat) out.push({ text: t('doko.superPigs'), called: superPigsOut })
    if (view.dealer === seat) out.push({ text: t('table.dealer') })
    return out
  }

  // Said aloud at a real table; it stays until the first trick is over.
  const say = (seat: number): string | null => (view.hadReservation && view.phase === 'playing' && view.tricks.length === 0 ? t(view.hadReservation[seat] ? 'doko.vorbehalt' : 'doko.healthy') : null)

  let prompt: React.ReactNode
  let actions: React.ReactNode = null
  const turnName = ctx.name(view.turn)
  if (declaring) {
    const silent = view.hand.filter(isClubQueen).length === 2 && !forced
    prompt = (
      <>
        {t(forced ? 'doko.askForced' : 'doko.ask')}
        {silent && !menu && (
          <>
            <br />
            <small>{t('doko.silentHint')}</small>
          </>
        )}
      </>
    )
    const specials = view.choices.filter(c => !isSolo(c) && c !== 'healthy')
    const open = menu || forced
    actions = (
      <>
        {!open && (
          <>
            <button type="button" className="btn btn-main" onClick={() => declare('healthy')}>
              {t('doko.healthy')}
            </button>
            {specials.map(c => (
              <button key={c} type="button" className="btn" onClick={() => declare(c)}>
                {t(`doko.${c}`)}
              </button>
            ))}
            <button type="button" className="btn" onClick={() => setMenu(true)}>
              {t('doko.solo')}
            </button>
          </>
        )}
        {open && (
          <>
            {view.choices.filter(isSolo).map(c => (
              <button key={c} type="button" className={c === preview ? 'btn btn-small btn-main' : 'btn btn-small'} aria-pressed={c === preview} onClick={() => (c === preview ? declare(c) : setSolo({ round: view.round, kind: c }))}>
                {t(`doko.solos.${c}`)}
              </button>
            ))}
            {preview && (
              <button type="button" className="btn btn-main" onClick={() => declare(preview)}>
                {t('doko.playSolo')}
              </button>
            )}
            {!forced && (
              <button
                type="button"
                className="btn btn-bare"
                onClick={() => {
                  setMenu(false)
                  setSolo(null)
                }}
              >
                {t('skat.back')}
              </button>
            )}
          </>
        )}
      </>
    )
  } else if (view.phase === 'reservations') prompt = t('doko.waitDeclare')
  else if (giving) {
    prompt = view.phase === 'povertyGive' ? t('doko.give') : t('doko.giveBack', { name: ctx.name(view.poverty!.poor) })
    actions = (
      <button
        type="button"
        className="btn btn-main"
        disabled={chosen.length !== 3}
        onClick={() => {
          act({ type: 'give', cards: chosen })
          setPicked([])
        }}
      >
        {t('doko.giveButton', { count: chosen.length })}
      </button>
    )
  } else if (view.phase === 'povertyOffer') {
    const poor = ctx.name(view.poverty!.poor)
    prompt = mine ? t('doko.offer', { name: poor }) : t('doko.offerOther', { name: turnName })
    actions = mine && (
      <>
        <button type="button" className="btn btn-main" onClick={() => act({ type: 'takePoverty', accept: true })}>
          {t('doko.take')}
        </button>
        <button type="button" className="btn" onClick={() => act({ type: 'takePoverty', accept: false })}>
          {t('doko.decline')}
        </button>
      </>
    )
  } else if (view.phase === 'povertyGive' || view.phase === 'povertyReturn') prompt = t('doko.exchange', { name: turnName })
  else {
    prompt = mine ? t(raised.length ? 'table.tapAgain' : 'table.yourTurn') : t('table.turnOf', { name: turnName })
    const back = view.poverty?.returnedTrumps
    if (back !== null && back !== undefined && view.tricks.length === 0) {
      prompt = (
        <>
          {prompt}
          <br />
          <small>{t('doko.returned', { count: back })}</small>
        </>
      )
    }
    const range = view.canAnnounce
    if (range && view.myParty) {
      const levels = ([1, 2, 3, 4, 5] as Level[]).filter(l => l >= range.min && l <= range.max)
      const shown = more ? levels : levels.slice(0, 1)
      actions = (
        <>
          {shown.map(level => (
            <button
              key={level}
              type="button"
              className="btn btn-small"
              onClick={() => {
                act({ type: 'announce', level })
                setMore(false)
              }}
            >
              {more ? (
                levelName(t, view.myParty!, level)
              ) : (
                <span className={styles.announce}>
                  {t('doko.announce', { level: levelName(t, view.myParty!, level) })}
                  <small>{range.left > 0 ? t('doko.announceLeft', { count: range.left }) : t('doko.announceLast')}</small>
                </span>
              )}
            </button>
          ))}
          {levels.length > 1 && (
            <button type="button" className="btn btn-small btn-bare" aria-expanded={more} onClick={() => setMore(!more)}>
              {t(more ? 'skat.back' : 'doko.more')}
            </button>
          )}
        </>
      )
    }
  }

  const usable = giving ? new Set(view.hand.map(c => c.id)) : view.phase === 'playing' && mine && !ctx.lingering ? new Set(view.legal) : null
  return (
    <Table
      view={view}
      ctx={ctx}
      me={me}
      handCounts={view.handCounts}
      seat={s => ({ active: active.includes(s), side: sides[s], badges: badges(s), say: say(s), tricks: view.tricks.filter(x => x.winner === s).length })}
      prompt={prompt}
      actions={actions}
      hand={<Hand cards={cards} label={t('table.yourHand')} usable={usable} raised={giving ? chosen : raised} isTrump={isTrump} onCard={onCard} />}
    >
      <Trick me={me} seats={4} trick={view.trick} tricks={view.tricks} lingering={ctx.lingering} />
    </Table>
  )
}
