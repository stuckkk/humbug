import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { BotLevel } from '../core/game'
import { GAME_IDS, type GameId } from '../core/ids'
import { gameOf } from '../games/registry'
import { roomFromUrl, type Session } from '../network/useSession'
import { Choice, LanguageToggle } from './Controls'
import { Dialog } from './Dialog'
import styles from './Home.module.css'
import type { RawOptions } from './options'
import { OptionsEditor } from './OptionsEditor'
import { PosterArt } from './PosterArt'
import { AllRules, SettingsForm } from './Sheets'
import { cx, readStored, writeStored } from './util'

interface Setup {
  options: RawOptions
  level: BotLevel
  seats: number
}

/** The last setup used for a game, checked against what is possible. */
function loadSetup(game: GameId): Setup {
  const g = gameOf(game)
  const s = readStored<Partial<Setup>>(`humbug-setup-${game}`, {})
  const seats = Math.min(g.maxSeats, Math.max(g.minSeats, Number.isInteger(s.seats) ? s.seats! : g.defaultSeats))
  return { options: g.normalizeOptions(s.options ?? {}, seats) as RawOptions, level: s.level === 'sharp' ? 'sharp' : 'relaxed', seats }
}

export function Home({ session }: { session: Session }) {
  const { t } = useTranslation()
  const [name, setName] = useState(() => readStored('humbug-name', ''))
  const [code, setCode] = useState(roomFromUrl)
  const invited = !!roomFromUrl()
  const [inviteOpen, setInviteOpen] = useState(invited)
  const [seenError, setSeenError] = useState(session.error)
  const [setup, setSetup] = useState<{ game: GameId; s: Setup } | null>(null)
  const [sheet, setSheet] = useState<'rules' | 'settings' | null>(null)
  const [nameMissing, setNameMissing] = useState(false)
  const nameInput = useRef<HTMLInputElement>(null)
  const inviteName = useRef<HTMLInputElement>(null)

  // A failed join shows its message; drop back to the start page.
  if (session.error !== seenError) {
    setSeenError(session.error)
    if (session.error) setInviteOpen(false)
  }
  useEffect(() => {
    // After showModal(), which would otherwise focus the close button.
    if (inviteOpen) inviteName.current?.focus()
  }, [inviteOpen])

  const ready = (): boolean => {
    if (name.trim()) {
      writeStored('humbug-name', name.trim())
      return true
    }
    setNameMissing(true)
    setSetup(null)
    nameInput.current?.focus()
    return false
  }
  const changeName = (v: string) => {
    setName(v)
    setNameMissing(false)
  }
  const create = (game: GameId, s: Setup, solo: boolean) => {
    if (!ready()) return
    writeStored(`humbug-setup-${game}`, s)
    session.send({ type: 'create', name, game, options: s.options, solo: solo ? { level: s.level, seats: s.seats } : undefined })
  }
  const join = (e: React.FormEvent) => {
    e.preventDefault()
    if (ready() && code.length === 5) session.send({ type: 'join', roomId: code, name })
  }
  const change = (patch: Partial<Setup>) =>
    setSetup(cur => {
      if (!cur) return cur
      const s = { ...cur.s, ...patch }
      return { game: cur.game, s: { ...s, options: gameOf(cur.game).normalizeOptions(s.options, s.seats) as RawOptions } }
    })
  const g = setup && gameOf(setup.game)

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <h1 className={styles.logo}>{t('app.title')}</h1>
        <label className={cx(styles.name, nameMissing && styles.missing)}>
          <span className="visually-hidden">{t('home.yourName')}</span>
          <input ref={nameInput} value={name} maxLength={20} autoComplete="nickname" placeholder={t('home.yourName')} aria-invalid={nameMissing} aria-describedby="name-hint" onChange={e => changeName(e.target.value)} />
          {nameMissing && (
            <span id="name-hint" role="alert" className={styles.hint}>
              {t('home.nameFirst')}
            </span>
          )}
        </label>
        <form className={styles.join} onSubmit={join}>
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
              <p>{t(`home.about.${game}`)}</p>
              <div className={styles.actions}>
                <button type="button" className="btn btn-main" onClick={() => create(game, loadSetup(game), true)}>
                  {t('home.playBots')}
                </button>
                <button type="button" className="btn" onClick={() => setSetup({ game, s: loadSetup(game) })}>
                  {t('home.setup')}
                </button>
              </div>
            </div>
          </section>
        ))}
      </main>

      <div data-game={setup?.game}>
        <Dialog open={!!setup} title={setup ? t('setup.title', { game: t(`games.${setup.game}`) }) : ''} onClose={() => setSetup(null)}>
          {setup && g && (
            <>
              {g.maxSeats > g.minSeats && (
                <Choice
                  label={t('setup.seats')}
                  value={setup.s.seats}
                  options={Array.from({ length: g.maxSeats - g.minSeats + 1 }, (_, i) => ({ value: g.minSeats + i, label: String(g.minSeats + i) }))}
                  onChange={seats => change({ seats })}
                />
              )}
              <Choice label={t('setup.botLevel')} value={setup.s.level} options={(['relaxed', 'sharp'] as const).map(l => ({ value: l, label: t(`levels.${l}`) }))} onChange={level => change({ level })} />
              <OptionsEditor game={setup.game} options={setup.s.options} onChange={options => change({ options })} />
              <div className={styles.setupActions}>
                <button type="button" className="btn btn-main" onClick={() => create(setup.game, setup.s, true)}>
                  {t('home.playBots')}
                </button>
                <button type="button" className="btn" onClick={() => create(setup.game, setup.s, false)}>
                  {t('setup.openTable')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      </div>
      <Dialog open={sheet !== null} title={sheet === 'rules' ? t('rules.title') : t('settings.title')} onClose={() => setSheet(null)}>
        {sheet === 'rules' ? <AllRules /> : <SettingsForm />}
      </Dialog>
      <Dialog open={inviteOpen && invited} title={t('home.inviteTitle')} onClose={() => setInviteOpen(false)}>
        <form className={styles.invite} onSubmit={join}>
          <p>
            {t('home.code')} <strong>{code}</strong>
          </p>
          <label>
            {t('home.yourName')}
            <input ref={inviteName} value={name} maxLength={20} autoComplete="nickname" placeholder={t('home.namePlaceholder')} onChange={e => changeName(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-main" disabled={!name.trim() || code.length < 5}>
            {t('home.join')}
          </button>
        </form>
      </Dialog>
    </div>
  )
}
