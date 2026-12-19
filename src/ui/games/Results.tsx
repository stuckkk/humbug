import { useTranslation } from 'react-i18next'
import type { DokoRecord, DokoView } from '../../games/doppelkopf/types'
import type { DurakView } from '../../games/durak/types'
import type { AnyView } from '../../games/registry'
import type { SkatRecord, SkatView } from '../../games/skat/types'
import { CardFace } from '../cards/CardFace'
import { PosterArt } from '../PosterArt'
import { Standings } from '../table/Scores'
import { signed } from '../util'
import { dokoGameName, skatGameName } from './names'
import styles from './Results.module.css'

type Name = (seat: number) => string

function Doko({ view, name }: { view: DokoView; name: Name }) {
  const { t } = useTranslation()
  const r = view.history[view.history.length - 1] as DokoRecord
  // Points are listed from the winner's side.
  const side = r.winner ?? (r.items.reduce((n, i) => n + (i.side === 're' ? i.points : -i.points), 0) >= 0 ? 're' : 'kontra')
  const grouped = new Map<string, { code: string; points: number; count: number }>()
  for (const i of r.items) {
    const points = i.side === side ? i.points : -i.points
    const key = `${i.code}${i.side}`
    const g = grouped.get(key)
    grouped.set(key, { code: i.code, points: (g?.points ?? 0) + points, count: (g?.count ?? 0) + 1 })
  }
  return (
    <>
      <h2>{t(`doko.result.${r.winner ?? 'none'}`)}</h2>
      <p className={styles.lead}>
        {dokoGameName(t, r.game, r.solo)}, {t('doko.result.points', r.points)}
      </p>
      <ul className={styles.items}>
        {[...grouped.entries()].map(([key, i]) => (
          <li key={key}>
            <span>
              {t(`doko.items.${i.code}`)}
              {i.count > 1 && ` (${i.count})`}
            </span>
            <span>{signed(i.points)}</span>
          </li>
        ))}
        {r.factor > 1 && (
          <li>
            <span>{t('doko.result.bock')}</span>
            <span>×{r.factor}</span>
          </li>
        )}
        {r.solo && (
          <li>
            <span>{t('doko.result.solo')}</span>
            <span>×3</span>
          </li>
        )}
        <li className={styles.sum}>
          <span>{t('doko.result.perPlayer')}</span>
          <span>{r.value * r.factor}</span>
        </li>
      </ul>
      <Standings view={view} name={name} tag={i => t(`doko.${r.parties[i]}`)} />
    </>
  )
}

function Skat({ view, name }: { view: SkatView; name: Name }) {
  const { t } = useTranslation()
  const r = view.history[view.history.length - 1] as SkatRecord
  const skat = (
    <div className={styles.skat}>
      <span>{t('skat.result.skat')}</span>
      {r.skat.map(c => (
        <span key={c.id} className={styles.mini}>
          <CardFace card={c} />
        </span>
      ))}
    </div>
  )
  if (r.kind === 'ramsch') {
    const losers = view.active.filter(i => r.deltas[i] < 0)
    return (
      <>
        <h2>{r.won ? t('skat.result.march', { name: name(r.declarer!) }) : t('skat.ramsch')}</h2>
        {!r.won && <p className={styles.lead}>{t('skat.result.ramsch', { names: losers.map(name).join(', ') })}</p>}
        {r.factor > 1 && <p>{t('skat.result.factor', { factor: r.factor })}</p>}
        {skat}
        <Standings view={view} name={name} tag={i => (view.active.includes(i) ? t('skat.result.ramschPoints', { points: r.points[i] }) : null)} />
      </>
    )
  }
  const d = r.declaration!
  const mine = r.points[r.declarer!]
  const steps = r.steps.filter(s => !s.endsWith('Said'))
  const parts = steps.map(s => `${t(`skat.steps.${s}`)}${r.steps.includes(`${s}Said`) ? ` (+ ${t(`skat.steps.${s}Said`)})` : ''}`)
  const head = r.matadors ? [t(r.matadors > 0 ? 'skat.result.with' : 'skat.result.without', { n: Math.abs(r.matadors) })] : []
  return (
    <>
      <h2>{t(r.won ? 'skat.result.won' : 'skat.result.lost', { name: name(r.declarer!), game: skatGameName(t, d) })}</h2>
      {d.contract !== 'null' && <p className={styles.lead}>{t('skat.result.points', { mine, theirs: 120 - mine })}</p>}
      {r.overbid && <p className={styles.warn}>{t('skat.result.overbid', { bid: r.bid })}</p>}
      <ul className={styles.items}>
        <li>
          <span>{[...head, ...parts].join(', ')}</span>
          {d.contract !== 'null' && !r.overbid && (
            <span>
              {Math.abs(r.matadors) + r.steps.length} × {r.base}
            </span>
          )}
        </li>
        <li className={styles.sum}>
          <span>{t('skat.result.value')}</span>
          <span>{r.value}</span>
        </li>
        {r.factor > 1 && (
          <li>
            <span>{t('skat.result.factor', { factor: r.factor })}</span>
            <span>{r.value * r.factor}</span>
          </li>
        )}
      </ul>
      {skat}
      <Standings view={view} name={name} tag={i => (i === r.declarer ? t('skat.declarer') : null)} />
    </>
  )
}

function Durak({ view, name }: { view: DurakView; name: Name }) {
  const { t } = useTranslation()
  const r = view.history[view.history.length - 1]
  return (
    <>
      {r.durak !== null && <PosterArt game="durak" className={styles.fool} />}
      <h2>{r.durak === null ? t('durak.result.draw') : r.durak === view.seat ? t('durak.result.you') : t('durak.result.durak', { name: name(r.durak) })}</h2>
      <Standings view={view} name={name} />
    </>
  )
}

/** What the last round brought, explained. */
export function RoundResult({ view, name }: { view: AnyView; name: Name }) {
  if (view.game === 'doppelkopf') return <Doko view={view} name={name} />
  if (view.game === 'skat') return <Skat view={view} name={name} />
  return <Durak view={view} name={name} />
}
