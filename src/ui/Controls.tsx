import { useTranslation } from 'react-i18next'
import styles from './Controls.module.css'
import { cx } from './util'

export function Switch({ label, hint, checked, disabled, onChange }: { label: string; hint?: string; checked: boolean; disabled?: boolean; onChange(v: boolean): void }) {
  return (
    <label className={cx(styles.row, disabled && styles.off)}>
      <span className={styles.text}>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" className={styles.switch} checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
    </label>
  )
}

/** One choice out of a few, side by side. */
export function Choice<T extends string | number>({
  label,
  hint,
  value,
  options,
  disabled,
  onChange,
  stacked = false,
}: {
  label: string
  hint?: string
  value: T | null
  options: { value: T; label: string }[]
  disabled?: boolean
  onChange(v: T): void
  stacked?: boolean
}) {
  return (
    <div className={cx(styles.row, stacked && styles.stacked)} role="radiogroup" aria-label={label}>
      <span className={styles.text}>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <span className={styles.choices}>
        {options.map(o => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === value} disabled={disabled} className={styles.choice} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </span>
    </div>
  )
}

export function LanguageToggle() {
  const { t, i18n } = useTranslation()
  return (
    <span className={styles.language} role="radiogroup" aria-label={t('app.language')}>
      {(['de', 'en'] as const).map(l => (
        <button key={l} type="button" role="radio" aria-checked={i18n.language === l} aria-label={l === 'de' ? 'Deutsch' : 'English'} onClick={() => void i18n.changeLanguage(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </span>
  )
}
