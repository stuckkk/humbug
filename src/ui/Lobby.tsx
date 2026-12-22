import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GAME_IDS, type GameId } from '../core/ids'
import { gameOf } from '../games/registry'
import type { Session } from '../network/useSession'
import { Choice } from './Controls'
import { Dialog } from './Dialog'
import styles from './Lobby.module.css'
import { MusicButton } from './MusicButton'
import type { RawOptions } from './options'
import { OptionsEditor } from './OptionsEditor'
import { PosterArt } from './PosterArt'
import { qrCode } from './qr'
import { QrImage } from './QrImage'
import { loadSetup, saveSetup } from './setup'
import { RulesText, SettingsForm } from './Sheets'

const isLocal = (url: URL) => ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)

/** The link others can open. On the server's own machine "localhost" is useless to them. */
function inviteLink(roomId: string, lanHost: string | null): URL {
  const url = new URL(location.href)
  if (lanHost && isLocal(url)) url.hostname = lanHost
  url.search = `?room=${roomId}`
  return url
}

/** The table before the cards are dealt: the same for a game against bots and one with friends. */
export function Lobby({ session }: { session: Session }) {
  const { t } = useTranslation()
  const room = session.room!
  const game = gameOf(room.game)
  const isHost = room.hostId === session.seatId
  const host = room.seats.find(s => s.id === room.hostId)
  const missing = Math.max(0, game.minSeats - room.seats.length)
  const free = game.maxSeats - room.seats.length
  const botLevel = room.seats.findLast(s => s.bot)?.bot
  const url = inviteLink(room.id, session.lanHost)
  const link = url.toString()
  // Without a network the link only works on this machine, so there is nothing to scan.
  const scannable = !isLocal(url)
  const qr = useMemo(() => (scannable ? qrCode(link) : null), [scannable, link])
  const [copied, setCopied] = useState(false)
  const [sheet, setSheet] = useState<'rules' | 'settings' | 'qr' | null>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Plain http on the local network has no clipboard; the link is shown for copying by hand.
    }
  }
  const start = () => {
    saveSetup(room.game, { options: room.options as RawOptions, level: botLevel ?? loadSetup(room.game).level, seats: room.seats.length })
    session.send({ type: 'start' })
  }
  const changeGame = (g: GameId) => g !== room.game && session.send({ type: 'setGame', game: g, options: loadSetup(g).options })

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <button type="button" className="btn btn-bare btn-small" onClick={() => session.send({ type: 'leave' })}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
            <path d="M10 2.500L4.500 8l5.500 5.500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {t('lobby.leave')}
        </button>
        <nav>
          <MusicButton />
          <button type="button" className="btn btn-bare btn-small" onClick={() => setSheet('rules')}>
            {t('table.rules')}
          </button>
          <button type="button" className="btn btn-bare btn-small" onClick={() => setSheet('settings')}>
            {t('table.settings')}
          </button>
        </nav>
      </header>

      <section className={styles.table}>
        <PosterArt game={room.game} className={styles.art} />
        <h1>{t(`games.${room.game}`)}</h1>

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
          {free > 0 && (
            <li className={styles.free}>
              <span>{t('lobby.free', { count: free })}</span>
              {isHost && (
                <button type="button" className="btn btn-small" onClick={() => session.send({ type: 'addBot', level: botLevel ?? loadSetup(room.game).level })}>
                  {t('lobby.addBot')}
                </button>
              )}
            </li>
          )}
        </ul>

        <div className={styles.actions}>
          {isHost ? (
            <button type="button" className={`btn btn-main ${styles.deal}`} disabled={missing > 0} onClick={start}>
              {missing > 0 ? t('lobby.needMore', { count: missing }) : t('lobby.start')}
            </button>
          ) : (
            <p role="status">{t('lobby.waitHost', { name: host?.name ?? '?' })}</p>
          )}
        </div>

        <div className={styles.invite}>
          <h2>{t('lobby.invite')}</h2>
          <p>{t(botLevel ? 'lobby.inviteBots' : 'lobby.inviteHint')}</p>
          {qr && (
            <button type="button" className={styles.qr} title={t('lobby.enlargeQr')} onClick={() => setSheet('qr')}>
              <QrImage code={qr} label={t('lobby.enlargeQr')} />
            </button>
          )}
          <div className={styles.share}>
            <span>{t('lobby.code')}</span>
            <strong>{room.id}</strong>
            <button type="button" className="btn btn-small" onClick={() => void copy()}>
              {copied ? t('lobby.copied') : t('lobby.copyLink')}
            </button>
          </div>
          <input readOnly value={link} aria-label={t('lobby.copyLink')} onFocus={e => e.target.select()} />
        </div>
      </section>

      <section className={`sheet ${styles.rules}`}>
        <h2>{t('lobby.rules')}</h2>
        {isHost && <Choice stacked label="" value={room.game} options={GAME_IDS.map(g => ({ value: g, label: t(`games.${g}`) }))} onChange={changeGame} />}
        <OptionsEditor game={room.game} options={room.options as RawOptions} disabled={!isHost} onChange={options => session.send({ type: 'setOptions', options })} />
      </section>

      <Dialog open={sheet !== null} title={sheet === 'rules' ? t(`games.${room.game}`) : sheet === 'qr' ? t('lobby.scan') : t('settings.title')} onClose={() => setSheet(null)}>
        {sheet === 'rules' && <RulesText game={room.game} />}
        {sheet === 'settings' && <SettingsForm />}
        {sheet === 'qr' && qr && (
          <div className={styles.bigQr}>
            <QrImage code={qr} label={t('lobby.qr')} />
            <p>
              {t('lobby.code')} <strong>{room.id}</strong>
            </p>
          </div>
        )}
      </Dialog>
    </div>
  )
}
