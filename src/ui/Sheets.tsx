import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GAME_IDS, type GameId } from '../core/ids'
import { updateSettings, useSettings, type ClientSettings } from '../settings/clientSettings'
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

export function SettingsForm() {
  const { t } = useTranslation()
  const s = useSettings()
  return (
    <div>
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
