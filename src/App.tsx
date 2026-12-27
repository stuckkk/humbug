import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './App.module.css'
import { holdMusic } from './audio/music'
import { useSession } from './network/useSession'
import { useSettings } from './settings/clientSettings'
import { preloadPictures } from './ui/cards/decks/pictures'
import { GameScreen } from './ui/GameScreen'
import { Home } from './ui/Home'
import { Lobby } from './ui/Lobby'

export default function App() {
  const session = useSession()
  const { t } = useTranslation()
  const { room, view, seatId } = session
  const inRoom = !!room && room.seats.some(s => s.id === seatId)

  const { cardStyle } = useSettings()

  useEffect(() => preloadPictures(cardStyle), [cardStyle])
  useEffect(() => (inRoom ? holdMusic() : undefined), [inRoom])

  let screen
  if ((!session.connected && !inRoom) || session.restoring) {
    screen = (
      <p className={styles.waiting} role="status">
        {t('app.connecting')}
      </p>
    )
  } else if (!inRoom) screen = <Home session={session} />
  else if (!room.started || !view) screen = <Lobby session={session} />
  else screen = <GameScreen session={session} />

  return (
    <div className={styles.app} data-game={inRoom ? room.game : undefined}>
      {screen}
      <div className={styles.toasts} aria-live="assertive">
        {session.error && (
          <div key={session.error.at} className={styles.toast}>
            {t(`errors.${session.error.code}`)}
          </div>
        )}
        {!session.connected && inRoom && <div className={styles.toast}>{t('app.reconnecting')}</div>}
      </div>
    </div>
  )
}
