import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GAME_IDS } from '../core/ids'
import { gameOf } from '../games/registry'
import type { Session } from '../network/useSession'
import { Choice } from './Controls'
import styles from './Lobby.module.css'
import type { RawOptions } from './options'
import { OptionsEditor } from './OptionsEditor'
import { PosterArt } from './PosterArt'

/** The link others can open. On the server's own machine "localhost" is useless to them. */
function inviteLink(roomId: string, lanHost: string | null): string {
  const url = new URL(location.href)
  if (lanHost && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) url.hostname = lanHost
  url.search = `?room=${roomId}`
  return url.toString()
}

export function Lobby({ session }: { session: Session }) {
  const { t } = useTranslation()
  const room = session.room!
  const game = gameOf(room.game)
  const isHost = room.hostId === session.seatId
  const host = room.seats.find(s => s.id === room.hostId)
  const missing = Math.max(0, game.minSeats - room.seats.length)
  const link = inviteLink(room.id, session.lanHost)
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Plain http on the local network has no clipboard; the link is shown for copying by hand.
    }
  }

  return (
    <div className={styles.page}>
      <section className={styles.table}>
        <PosterArt game={room.game} className={styles.art} />
        <h1>{t(`games.${room.game}`)}</h1>
        <div className={styles.invite}>
          <span>{t('lobby.code')}</span>
          <strong>{room.id}</strong>
          <button type="button" className="btn btn-small" onClick={() => void copy()}>
            {copied ? t('lobby.copied') : t('lobby.copyLink')}
          </button>
          <input readOnly value={link} aria-label={t('lobby.copyLink')} onFocus={e => e.target.select()} />
        </div>

        <h2 className="visually-hidden">{t('lobby.players')}</h2>
        <ul className={styles.seats}>
          {room.seats.map(s => (
            <li key={s.id}>
              <span className={styles.who}>
                {s.name}
                <small>
                  {s.bot ? t('lobby.bot') : s.id === room.hostId ? t('lobby.host') : ''}
                  {s.id === session.seatId && ` (${t('lobby.you')})`}
                  {!s.connected && ` (${t('lobby.offline')})`}
                </small>
              </span>
              {s.bot && (
                <select aria-label={`${s.name}: ${t('setup.botLevel')}`} value={s.bot} disabled={!isHost} onChange={e => session.send({ type: 'setBotLevel', seatId: s.id, level: e.target.value as 'relaxed' | 'sharp' })}>
                  <option value="relaxed">{t('levels.relaxed')}</option>
                  <option value="sharp">{t('levels.sharp')}</option>
                </select>
              )}
              {isHost && s.id !== session.seatId && (
                <button type="button" className={styles.remove} aria-label={t('lobby.remove', { name: s.name })} onClick={() => session.send({ type: 'removeSeat', seatId: s.id })}>
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
                    <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </li>
          ))}
          {Array.from({ length: game.maxSeats - room.seats.length }, (_, i) => (
            <li key={`free${i}`} className={styles.free}>
              {isHost && i === 0 ? (
                <button type="button" className="btn btn-small" onClick={() => session.send({ type: 'addBot', level: 'relaxed' })}>
                  {t('lobby.addBot')}
                </button>
              ) : (
                t('lobby.free')
              )}
            </li>
          ))}
        </ul>
        <div className={styles.actions}>
          {isHost ? (
            <button type="button" className="btn btn-main" disabled={missing > 0} onClick={() => session.send({ type: 'start' })}>
              {missing > 0 ? t('lobby.needMore', { count: missing }) : t('lobby.start')}
            </button>
          ) : (
            <p role="status">{t('lobby.waitHost', { name: host?.name ?? '?' })}</p>
          )}
          <button type="button" className="btn btn-bare" onClick={() => session.send({ type: 'leave' })}>
            {t('lobby.leave')}
          </button>
        </div>
      </section>

      <section className={`sheet ${styles.rules}`}>
        <h2>{t('lobby.rules')}</h2>
        {isHost && <Choice stacked label="" value={room.game} options={GAME_IDS.map(g => ({ value: g, label: t(`games.${g}`) }))} onChange={g => g !== room.game && session.send({ type: 'setGame', game: g })} />}
        <OptionsEditor game={room.game} options={room.options as RawOptions} disabled={!isHost} onChange={options => session.send({ type: 'setOptions', options })} />
      </section>
    </div>
  )
}
