import { useTranslation } from 'react-i18next'
import type { AnyView } from '../../games/registry'
import { cx, plain, signed } from '../util'
import { Course, SeatMark } from './Course'
import styles from './Scores.module.css'

const tone = (n: number) => (n < 0 ? styles.minus : undefined)

/** Every round of the session in one table, below the course it took. */
export function ScoreSheet({ view, name }: { view: AnyView; name(seat: number): string }) {
  const { t } = useTranslation()
  if (view.history.length === 0) return <p>{t('scores.empty')}</p>
  // One round makes no course yet; until then the names need no marks either.
  const course = view.history.length > 1
  return (
    <>
      {course && <Course view={view} />}
      <div className={styles.scroll}>
        <table className={styles.sheet}>
          <thead>
            <tr>
              <th scope="col">{t('scores.round')}</th>
              {view.scores.map((_, i) => (
                <th key={i} scope="col" className={cx(i === view.seat && styles.me)}>
                  {course && <SeatMark seat={i} />}
                  {name(i)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.history.map(r => (
              <tr key={r.round}>
                <th scope="row">{r.round}</th>
                {r.deltas.map((d, i) => (
                  <td key={i} className={tone(d)}>
                    {d === 0 ? '0' : signed(d)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t('scores.total')}</th>
              {view.scores.map((s, i) => (
                <td key={i} className={tone(s)}>
                  {plain(s)}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  )
}

/** The players with what this round brought them, best total first once the session is over. */
export function Standings({ view, name, tag }: { view: AnyView; name(seat: number): string; tag?(seat: number): string | null }) {
  const { t } = useTranslation()
  const last = view.history[view.history.length - 1]
  const seats = view.scores.map((_, i) => i)
  if (view.phase === 'gameOver') seats.sort((a, b) => view.scores[b] - view.scores[a])
  return (
    <ul className={styles.standings}>
      {seats.map(i => (
        <li key={i} className={cx(i === view.seat && styles.me)}>
          <span className={styles.name}>
            {name(i)}
            {tag?.(i) && <small>{tag(i)}</small>}
          </span>
          {view.game === 'durak' ? (
            <span className={styles.times}>{t('durak.times', { count: -view.scores[i] })}</span>
          ) : (
            <>
              <span className={tone(last.deltas[i])}>{signed(last.deltas[i])}</span>
              <strong className={tone(view.scores[i])}>{plain(view.scores[i])}</strong>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
