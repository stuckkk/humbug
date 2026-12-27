import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnyAction, AnyView } from '../games/registry'
import type { Session } from '../network/useSession'
import { SuitIcon } from './cards/Pip'
import { Dialog } from './Dialog'
import { FinalSheet } from './final/FinalSheet'
import styles from './GameScreen.module.css'
import { DokoTable } from './games/DokoTable'
import { DurakTable } from './games/DurakTable'
import { RoundResult } from './games/Results'
import { dokoGameName, skatGameName } from './games/names'
import { SkatTable } from './games/SkatTable'
import { MusicButton } from './MusicButton'
import { replayOf } from './replay/replay'
import { ReplayScreen } from './replay/ReplayScreen'
import { RulesText, SettingsForm } from './Sheets'
import { useCues, useLinger } from './table/hooks'
import { ScoreSheet } from './table/Scores'
import type { TableContext } from './table/Table'
import { isOver } from './table/turns'
import { cx, listOf } from './util'

type Sheet = 'scores' | 'rules' | 'settings' | 'leave'

/** What is being played, in the words of the game. */
function Headline({ view }: { view: AnyView }) {
  const { t } = useTranslation()
  if (view.game === 'doppelkopf') {
    return view.phase === 'reservations' ? t('games.doppelkopf') : dokoGameName(t, view.kind, view.soloist !== null)
  }
  if (view.game === 'skat') {
    if (view.ramsch) return t('skat.ramsch')
    return view.declaration ? skatGameName(t, view.declaration) : t('games.skat')
  }
  return (
    <>
      {t('games.durak')}
      <span className={styles.trump} title={t('durak.trump', { suit: t(`suits.${view.trump}`) })}>
        <SuitIcon suit={view.trump} size={22} />
      </span>
    </>
  )
}

/** The other people at the table: who is ready for the next round, and who has lost the connection. */
function People({ view, session }: { view: AnyView; session: Session }) {
  const { t } = useTranslation()
  const room = session.room!
  const isHost = room.hostId === session.seatId
  const people = room.seats.flatMap((s, i) => (s.bot || i === view.seat ? [] : [{ ...s, ready: view.ready[i], replaceable: isHost && !s.connected }]))
  if (!people.length) return null
  return (
    <ul className={styles.people}>
      {people.map(p => (
        <li key={p.id} className={cx(p.replaceable && styles.gone)}>
          <svg className={cx(styles.tick, p.ready && styles.ready)} viewBox="0 0 20 20" width="20" height="20" role="img" aria-label={t(p.ready ? 'summary.ready' : 'summary.notReady')}>
            <circle cx="10" cy="10" r="8.5" />
            {p.ready && <path d="M5.8 10.4l3 3 5.4-6.4" />}
          </svg>
          <span className={styles.person}>
            {p.name} {!p.connected && <small>{t('table.offline')}</small>}
          </span>
          {p.replaceable && (
            <button type="button" className="btn btn-small" onClick={() => session.send({ type: 'replaceWithBot', seatId: p.id })}>
              {t('table.replace')}
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

/** The result of a round, or of the whole session. */
function Summary({ view, session, name, onLook }: { view: AnyView; session: Session; name(seat: number): string; onLook(): void }) {
  const { t, i18n } = useTranslation()
  const room = session.room!
  const isHost = room.hostId === session.seatId
  const final = view.phase === 'gameOver'
  const best = Math.max(...view.scores)
  const winners = view.scores.flatMap((s, i) => (s === best ? [name(i)] : []))
  // Bots are ready within a moment; they are only named while nobody else is missing.
  const missing = room.seats.filter((_, i) => !view.ready[i])
  const people = missing.filter(s => !s.bot)
  const waiting = (people.length ? people : missing).map(s => s.name)
  // The session ends with the final sheet; the last round's result lies behind it.
  const [printed, setPrinted] = useState(true)
  const [seen, setSeen] = useState(false)
  const onSeen = useCallback(() => setSeen(true), [])
  const again = final && isHost && (
    <button type="button" className="btn" onClick={() => session.send({ type: 'newGame' })}>
      {t('summary.again')}
    </button>
  )
  const waitHost = final && !isHost && <p>{t('summary.waitHost', { name: room.seats.find(s => s.id === room.hostId)?.name ?? '?' })}</p>
  if (final && printed) {
    return (
      <div className={`${styles.veil} ${styles.reading}`}>
        <FinalSheet view={view} name={name} seen={seen} onSeen={onSeen}>
          {again}
          <button
            type="button"
            className="btn"
            onClick={() => {
              onSeen()
              setPrinted(false)
            }}
          >
            {t('final.back')}
          </button>
          {waitHost}
        </FinalSheet>
      </div>
    )
  }
  return (
    <div className={styles.veil}>
      <section className={`sheet ${styles.summary}`} aria-live="polite">
        {final && (
          <p className={styles.final}>
            {t('summary.final')}: {t(winners.length > 1 ? 'summary.winners' : 'summary.winner', { names: listOf(winners, i18n.language) })}
          </p>
        )}
        <RoundResult view={view} name={name} />
        {!final && <People view={view} session={session} />}
        <div className={styles.summaryActions}>
          {!final && (
            <button type="button" className="btn btn-main" disabled={view.ready[view.seat]} onClick={() => session.send({ type: 'action', action: { type: 'ready' } })}>
              {view.ready[view.seat] ? t('summary.waiting', { names: listOf(waiting, i18n.language) }) : t('summary.next')}
            </button>
          )}
          {final && (
            <button type="button" className="btn btn-main" onClick={() => setPrinted(true)}>
              {t('final.open')}
            </button>
          )}
          {again}
          {waitHost}
          {replayOf(view) && (
            <button type="button" className="btn" onClick={onLook}>
              {t('summary.look')}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}

/** Sends moves, but not a second one before the server has answered the first (a double click). */
function useAct(session: Session): (action: object) => void {
  const { view, send } = session
  const sent = useRef<{ view: unknown; at: number } | null>(null)
  return useCallback(
    action => {
      const last = sent.current
      if (last && last.view === view && performance.now() - last.at < 800) return
      sent.current = { view, at: performance.now() }
      send({ type: 'action', action: action as AnyAction })
    },
    [view, send],
  )
}

export function GameScreen({ session }: { session: Session }) {
  const { t } = useTranslation()
  const view = session.view!
  const room = session.room!
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [looking, setLooking] = useState<number | null>(null)
  const lingering = useLinger(view)
  useCues(view)
  const act = useAct(session)

  const name = (seat: number) => room.seats[seat]?.name ?? '?'
  const over = isOver(view)
  const replaying = over && !lingering && looking === view.round
  const showSummary = over && !lingering && !replaying
  const ctx: TableContext = {
    room,
    isHost: room.hostId === session.seatId,
    name,
    act,
    replaceWithBot: seat => session.send({ type: 'replaceWithBot', seatId: room.seats[seat].id }),
    lingering,
    // Nothing is asked of anyone while the last trick lies there or the result is shown.
    after: over ? ' ' : null,
  }

  // Redeals and similar events, shown for a few seconds.
  const notice = view.notice
  const [hidden, setHidden] = useState(notice?.n ?? 0)
  const noticeN = notice?.n ?? 0
  useEffect(() => {
    if (noticeN <= hidden) return
    const timer = setTimeout(() => setHidden(noticeN), 4500)
    return () => clearTimeout(timer)
  }, [noticeN, hidden])

  const othersHere = room.seats.some(s => !s.bot && s.id !== session.seatId)
  // Bock rounds can outlast the session; only those still to be played matter.
  const roundsLeft = view.totalRounds - view.round + (over ? 0 : 1)
  const bock = 'bockLeft' in view ? Math.min(view.bockLeft, roundsLeft) : 0
  const tools: Sheet[] = ['scores', 'rules', 'settings', 'leave']
  return (
    <div className={styles.screen}>
      <header className={styles.top}>
        <h1>
          <Headline view={view} />
        </h1>
        <p>
          {t('table.round', { round: view.round, total: view.totalRounds })}
          {bock > 0 && <span className={styles.bock}>{t('table.bock', { count: bock })}</span>}
        </p>
        <nav>
          <MusicButton />
          {tools.map(s => (
            <button key={s} type="button" className="btn btn-bare btn-small" onClick={() => setSheet(s)}>
              {t(`table.${s}`)}
            </button>
          ))}
        </nav>
      </header>

      {replaying && <ReplayScreen view={view} name={name} onClose={() => setLooking(null)} />}
      {!replaying && view.game === 'doppelkopf' && <DokoTable view={view} ctx={ctx} />}
      {!replaying && view.game === 'skat' && <SkatTable view={view} ctx={ctx} />}
      {!replaying && view.game === 'durak' && <DurakTable view={view} ctx={ctx} />}

      {notice && notice.n > hidden && (
        <p className={styles.notice} role="status">
          {t(`notice.${notice.code}`, { name: notice.seat === null ? '' : name(notice.seat) })}
        </p>
      )}
      {showSummary && <Summary view={view} session={session} name={name} onLook={() => setLooking(view.round)} />}

      <Dialog open={sheet === 'scores'} title={t('scores.title')} wide onClose={() => setSheet(null)}>
        <ScoreSheet view={view} name={name} />
      </Dialog>
      <Dialog open={sheet === 'rules'} title={t(`games.${view.game}`)} onClose={() => setSheet(null)}>
        <RulesText game={view.game} />
      </Dialog>
      <Dialog open={sheet === 'settings'} title={t('settings.title')} onClose={() => setSheet(null)}>
        <SettingsForm />
      </Dialog>
      <Dialog open={sheet === 'leave'} title={t('table.leaveTitle')} onClose={() => setSheet(null)}>
        <p>{t(othersHere ? 'table.leaveText' : 'table.leaveAlone')}</p>
        <div className={styles.summaryActions}>
          <button type="button" className="btn btn-main" onClick={() => setSheet(null)}>
            {t('table.stay')}
          </button>
          <button type="button" className="btn" onClick={() => session.send({ type: 'leave' })}>
            {t('table.leave')}
          </button>
        </div>
      </Dialog>
    </div>
  )
}
