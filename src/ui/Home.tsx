import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GAME_IDS, type GameId } from '../core/ids'
import { roomFromUrl, type Session } from '../network/useSession'
import { LanguageToggle } from './Controls'
import { Dialog } from './Dialog'
import styles from './Home.module.css'
import { PosterArt } from './PosterArt'
import { loadSetup } from './setup'
import { AllRules, SettingsForm } from './Sheets'
import { readStored, writeStored } from './util'

/** What happens once the name is known: open a table, or join one by code or invite link. */
type Plan = GameId | 'join' | 'invite'

export function Home({ session }: { session: Session }) {
  const { t } = useTranslation()
  const [name, setName] = useState(() => readStored('humbug-name', ''))
  const [code, setCode] = useState(roomFromUrl)
  const [asking, setAsking] = useState<Plan | null>(() => (roomFromUrl() ? 'invite' : null))
  const [seenError, setSeenError] = useState(session.error)
  const [sheet, setSheet] = useState<'rules' | 'settings' | null>(null)
  const askedName = useRef<HTMLInputElement>(null)

  // A failed join shows its message; drop back to the start page.
  if (session.error !== seenError) {
    setSeenError(session.error)
    if (session.error) setAsking(null)
  }
  useEffect(() => {
    // After showModal(), which would otherwise focus the close button.
    if (asking) askedName.current?.focus()
  }, [asking])

  const go = (plan: Plan) => {
    if (!name.trim()) return setAsking(plan)
    writeStored('humbug-name', name.trim())
    if (plan === 'join' || plan === 'invite') {
      if (code.length === 5) session.send({ type: 'join', roomId: code, name })
      return
    }
    const { options, level, seats } = loadSetup(plan)
    session.send({ type: 'create', name, game: plan, options, bots: { level, seats } })
  }
  const submit = (plan: Plan) => (e: React.FormEvent) => {
    e.preventDefault()
    go(plan)
  }
  const joining = asking === 'join' || asking === 'invite'

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <h1 className={styles.logo}>{t('app.title')}</h1>
        <label className={styles.name}>
          <span className="visually-hidden">{t('home.yourName')}</span>
          <input value={name} maxLength={20} autoComplete="nickname" placeholder={t('home.yourName')} onChange={e => setName(e.target.value)} />
        </label>
        <form className={styles.join} onSubmit={submit('join')}>
          <input aria-label={t('home.code')} value={code} maxLength={5} placeholder={t('home.code')} autoComplete="off" onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
          <button type="submit" className="btn" disabled={code.length < 5}>
            {t('home.join')}
          </button>
        </form>
        <nav className={styles.links}>
          <button type="button" className="btn btn-bare" onClick={() => setSheet('rules')}>
            {t('table.rules')}
          </button>
          <button type="button" className="btn btn-bare" onClick={() => setSheet('settings')}>
            {t('table.settings')}
          </button>
          <LanguageToggle />
        </nav>
      </header>

      <main className={styles.posters}>
        {GAME_IDS.map(game => (
          <section key={game} data-game={game} className={styles.poster} aria-labelledby={`poster-${game}`}>
            <PosterArt game={game} className={styles.art} />
            <div className={styles.caption}>
              <h2 id={`poster-${game}`}>{t(`games.${game}`)}</h2>
              <p id={`about-${game}`}>{t(`home.about.${game}`)}</p>
              <button type="button" id={`play-${game}`} className={styles.play} aria-labelledby={`play-${game} poster-${game}`} aria-describedby={`about-${game}`} onClick={() => go(game)}>
                {t('home.play')}
                <span className={styles.arrow} aria-hidden>
                  →
                </span>
              </button>
            </div>
          </section>
        ))}
      </main>

      <Dialog open={sheet !== null} title={sheet === 'rules' ? t('rules.title') : t('settings.title')} onClose={() => setSheet(null)}>
        {sheet === 'rules' ? <AllRules /> : <SettingsForm />}
      </Dialog>
      <div data-game={asking && !joining ? asking : undefined}>
        <Dialog open={asking !== null} title={asking === 'invite' ? t('home.inviteTitle') : t('home.nameTitle')} onClose={() => setAsking(null)}>
          {asking && (
            <form className={styles.ask} onSubmit={submit(asking)}>
              {joining && (
                <p>
                  {t('home.code')} <strong>{code}</strong>
                </p>
              )}
              <label>
                {t('home.yourName')}
                <input ref={askedName} value={name} maxLength={20} autoComplete="nickname" placeholder={t('home.namePlaceholder')} onChange={e => setName(e.target.value)} />
              </label>
              <button type="submit" className="btn btn-main" disabled={!name.trim() || (joining && code.length < 5)}>
                {t(joining ? 'home.join' : 'home.play')}
              </button>
            </form>
          )}
        </Dialog>
      </div>
    </div>
  )
}
