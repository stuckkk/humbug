import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { holdMusic } from '../audio/music'
import { cardOf } from '../core/cards'
import { GAME_IDS, type GameId } from '../core/ids'
import { CARD_STYLES, MUSIC_STYLES, MUSIC_VOLUMES, updateSettings, useSettings, type ClientSettings } from '../settings/clientSettings'
import { CardBack, CardFace } from './cards/CardFace'
import { Choice, LanguageToggle, Switch } from './Controls'
import styles from './Sheets.module.css'

export function RulesText({ game }: { game: GameId }) {
  const { t } = useTranslation()
  const sections = t(`rules.${game}`, { returnObjects: true }) as { h: string; p: string }[]
  return (
    <div className={styles.rules}>
      {sections.map(s => (
        <section key={s.h}>
          <h3>{s.h}</h3>
          <p>{s.p}</p>
        </section>
      ))}
    </div>
  )
}

/** Rules of all games with a switch between them. */
export function AllRules() {
  const { t } = useTranslation()
  const [game, setGame] = useState<GameId>('doppelkopf')
  return (
    <div data-game={game}>
      <Choice<GameId> stacked label="" value={game} options={GAME_IDS.map(g => ({ value: g, label: t(`games.${g}`) }))} onChange={setGame} />
      <RulesText game={game} />
    </div>
  )
}

/** Shown for each style: a back, a number and a court. */
const SAMPLES = [cardOf('S10'), cardOf('HQ')]

function CardStylePicker() {
  const { t } = useTranslation()
  const { cardStyle } = useSettings()
  return (
    <div className={styles.cardStyles} role="radiogroup" aria-label={t('settings.cardStyle')}>
      <span>{t('settings.cardStyle')}</span>
      {CARD_STYLES.map(style => (
        <button key={style} type="button" role="radio" aria-checked={style === cardStyle} onClick={() => updateSettings({ cardStyle: style })}>
          <span className={styles.fan} aria-hidden>
            <span>
              <CardBack style={style} />
            </span>
            {SAMPLES.map(card => (
              <span key={card.id}>
                <CardFace card={card} style={style} />
              </span>
            ))}
          </span>
          {t(`settings.cardStyles.${style}`)}
        </button>
      ))}
    </div>
  )
}

export function SettingsForm() {
  const { t } = useTranslation()
  const s = useSettings()
  // So that a style can be heard while choosing, also on the home page.
  useEffect(holdMusic, [])
  return (
    <div>
      <CardStylePicker />
      <Switch label={t('settings.music')} hint={t('settings.musicHint')} checked={s.music} onChange={music => updateSettings({ music })} />
      {s.music && (
        <>
          <Choice<ClientSettings['musicStyle']>
            stacked
            label={t('settings.musicStyle')}
            value={s.musicStyle}
            options={MUSIC_STYLES.map(m => ({ value: m, label: t(`settings.musicStyles.${m}`) }))}
            onChange={musicStyle => updateSettings({ musicStyle })}
          />
          <Choice<ClientSettings['musicVolume']>
            label={t('settings.musicVolume')}
            value={s.musicVolume}
            options={MUSIC_VOLUMES.map(v => ({ value: v, label: t(`settings.musicVolumes.${v}`) }))}
            onChange={musicVolume => updateSettings({ musicVolume })}
          />
        </>
      )}
      <Switch label={t('settings.sound')} checked={s.sound} onChange={sound => updateSettings({ sound })} />
      <Switch label={t('settings.confirmPlay')} checked={s.confirmPlay} onChange={confirmPlay => updateSettings({ confirmPlay })} />
      <Switch label={t('settings.vibrate')} checked={s.vibrate} onChange={vibrate => updateSettings({ vibrate })} />
      <Choice<ClientSettings['motion']>
        label={t('settings.motion')}
        value={s.motion}
        options={(['system', 'on', 'off'] as const).map(m => ({ value: m, label: t(`settings.motions.${m}`) }))}
        onChange={motion => updateSettings({ motion })}
      />
      <div className={styles.languageRow}>
        {t('app.language')}
        <LanguageToggle />
      </div>
    </div>
  )
}
