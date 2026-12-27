import { useTranslation } from 'react-i18next'
import type { Suit } from '../../core/cards'
import type { AnyView } from '../../games/registry'
import { Pip } from '../cards/Pip'
import { plain, useElementSize } from '../util'
import { aside, spread, ticks } from './chart'
import styles from './Course.module.css'

/** One ink and one mark for each seat, whatever its place. Told apart by shape as well as by colour. */
const INKS = ['#d43a2a', '#1f6fb5', '#b87a00', '#93409c', '#128a63', '#6a72d8']
const SUITS: readonly Suit[] = ['hearts', 'clubs', 'diamonds', 'spades']
const STAR = 'M0-10.500L2.700-3.400L10.300-3.200L4.300 1.500L6.400 8.800L0 4.600L-6.400 8.800L-4.300 1.500L-10.300-3.200L-2.700-3.400Z'

/** Within a drawing, around `x` and `y`. */
function Mark({ seat, x = 0, y = 0, size }: { seat: number; x?: number; y?: number; size: number }) {
  const ink = INKS[seat]
  if (seat < SUITS.length) return <Pip suit={SUITS[seat]} x={x} y={y} size={size} color={ink} />
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 20})`}>
      {seat === 4 ? <path d={STAR} fill={ink} /> : <circle r="7" fill="none" stroke={ink} strokeWidth="5" />}
    </g>
  )
}

/** The mark of a seat's line, beside its name. */
export function SeatMark({ seat }: { seat: number }) {
  return (
    <svg viewBox="-11 -12 22 24" className={styles.mark} aria-hidden>
      <Mark seat={seat} size={20} />
    </svg>
  )
}

const HEIGHT = 210
const TOP = 10
const BOTTOM = HEIGHT - 26

/** The score of everyone after each round, drawn in the pixels there are, so that the numbers stay readable. */
export function Course({ view }: { view: AnyView }) {
  const { t } = useTranslation()
  const [ref, { width }] = useElementSize<HTMLDivElement>()
  const rows = [view.scores.map(() => 0), ...view.history.map(r => r.totals)]
  const axis = ticks(Math.min(...rows.flat()), Math.max(...rows.flat()))
  const [low, high] = [axis[0], axis[axis.length - 1]]
  const last = rows.length - 1
  const [left, right] = [12 + 8 * Math.max(...axis.map(v => plain(v).length)), width - 32]
  const x = (i: number) => left + ((right - left) * i) / last
  const y = (v: number) => BOTTOM - ((BOTTOM - TOP) * (v - low)) / (high - low)
  const every = Math.ceil(last / Math.max(1, Math.floor((right - left) / 26)))
  const shifts = rows.map(r => aside(r, 3))
  const at = (i: number, s: number) => y(rows[i][s]) + shifts[i][s]
  const ends = spread(rows[last].map((_, s) => at(last, s)), 18, TOP, BOTTOM + 6)
  return (
    <figure className={styles.course}>
      <figcaption>{t(view.game === 'durak' ? 'scores.courseDurak' : 'scores.course')}</figcaption>
      {/* The table below says the same in numbers. */}
      <div ref={ref} aria-hidden>
        {width > 0 && (
          <svg width={width} height={HEIGHT}>
            {axis.map(v => (
              <g key={v}>
                <path d={`M${left} ${y(v)}H${right}`} stroke="var(--ink)" strokeOpacity={v === 0 ? 0.75 : 0.18} strokeWidth={v === 0 ? 1.5 : 1} />
                <text x={left - 8} y={y(v) + 4.5} textAnchor="end">
                  {plain(v)}
                </text>
              </g>
            ))}
            {rows.slice(1).map((_, i) => (i + 1 === last || ((i + 1) % every === 0 && last - i - 1 >= every)) && (
              <text key={i} x={x(i + 1)} y={BOTTOM + 22} textAnchor="middle">
                {i + 1}
              </text>
            ))}
            {view.scores.map((_, s) => (
              <g key={s} fill="none" stroke={INKS[s]} strokeLinejoin="round" strokeLinecap="round">
                <path d={rows.map((_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${at(i, s).toFixed(1)}`).join('')} strokeWidth="2.500" />
                <path d={`M${right + 3} ${at(last, s)}L${right + 11} ${ends[s]}`} strokeWidth="1.200" />
              </g>
            ))}
            {view.scores.map((_, s) => (
              <Mark key={s} seat={s} x={right + 22} y={ends[s]} size={15} />
            ))}
          </svg>
        )}
      </div>
    </figure>
  )
}
