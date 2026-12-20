import { useTranslation } from 'react-i18next'
import { updateSettings, useSettings } from '../settings/clientSettings'
import styles from './Controls.module.css'
import { cx } from './util'

/** Music on or off with one tap; style and volume are in the settings. */
export function MusicButton() {
  const { t } = useTranslation()
  const { music } = useSettings()
  const label = t('settings.music')
  return (
    <button type="button" className={cx('btn btn-bare btn-small', styles.music)} aria-pressed={music} aria-label={label} title={label} onClick={() => updateSettings({ music: !music })}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
        <path d="M7.500 15V4.500L16 3v10.500" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinejoin="round" />
        <ellipse cx="5.200" cy="15.200" rx="2.700" ry="2.100" fill="currentColor" />
        <ellipse cx="13.700" cy="13.700" rx="2.700" ry="2.100" fill="currentColor" />
        {!music && <path d="M2 2l16 16" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" />}
      </svg>
    </button>
  )
}
