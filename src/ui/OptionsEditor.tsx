import { useTranslation } from 'react-i18next'
import type { GameId } from '../core/ids'
import { Choice, Switch } from './Controls'
import { FIELDS, presetOf, PRESETS, type RawOptions } from './options'

export function OptionsEditor({ game, options, disabled = false, onChange }: { game: GameId; options: RawOptions; disabled?: boolean; onChange(o: RawOptions): void }) {
  const { t } = useTranslation()
  const set = (key: string, value: unknown) => onChange({ ...options, [key]: value })
  const preset = presetOf(game, options)
  return (
    <div>
      <Choice
        stacked
        label={preset ? t('setup.preset') : `${t('setup.preset')}: ${t('setup.custom')}`}
        value={preset}
        disabled={disabled}
        options={PRESETS[game].map(p => ({ value: p.id, label: t(`presets.${p.id}`) }))}
        onChange={id => onChange(PRESETS[game].find(p => p.id === id)!.options)}
      />
      {FIELDS[game].map(f => {
        const label = t(`options.${game}.${f.key}.label`)
        const hint = t(`options.${game}.${f.key}.hint`)
        const value = options[f.key]
        if (f.choices) {
          const choices = [...new Set([...f.choices, value as number])].sort((a, b) => a - b)
          return <Choice key={f.key} label={label} hint={hint} value={value as number} disabled={disabled} options={choices.map(c => ({ value: c, label: String(c) }))} onChange={v => set(f.key, v)} />
        }
        const blocked = f.needs?.some(n => !options[n]) ?? false
        return <Switch key={f.key} label={label} hint={hint} checked={!blocked && value === true} disabled={disabled || blocked} onChange={v => set(f.key, v)} />
      })}
    </div>
  )
}
