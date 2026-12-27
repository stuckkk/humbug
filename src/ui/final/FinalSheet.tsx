import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Suit } from '../../core/cards'
import type { AnyView } from '../../games/registry'
import { Pip } from '../cards/Pip'
import { PosterArt } from '../PosterArt'
import { plain } from '../util'
import { aside, spread, ticks } from '../table/chart'
import styles from './FinalSheet.module.css'
import { saveImage, toPng } from './saveImage'
import { awards, placesOf } from './titles'

const DISPLAY = "'Grenze Gotisch Variable', Georgia, serif"
const TEXT = "'Schibsted Grotesk Variable', system-ui, sans-serif"

const WIDTH = 600
const HEADER = 236
const CHART = { left: 66, right: 536, top: 338, bottom: 520 }
const ROWS = 574
const ROW = 64

/** One ink and one mark for each seat, whatever its place. Told apart by shape as well as by colour. */
const INKS = ['#d43a2a', '#1f6fb5', '#b87a00', '#93409c', '#128a63', '#6a72d8']
const SUITS: readonly Suit[] = ['hearts', 'clubs', 'diamonds', 'spades']
const STAR = 'M0-10.500L2.700-3.400L10.300-3.200L4.300 1.500L6.400 8.800L0 4.600L-6.400 8.800L-4.300 1.500L-10.300-3.200L-2.700-3.400Z'

function Mark({ seat, x, y, size }: { seat: number; x: number; y: number; size: number }) {
  const ink = INKS[seat]
  if (seat < SUITS.length) return <Pip suit={SUITS[seat]} x={x} y={y} size={size} color={ink} />
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 20})`}>
      {seat === 4 ? <path d={STAR} fill={ink} /> : <circle r="7" fill="none" stroke={ink} strokeWidth="5" />}
    </g>
  )
}

/** The score of everyone after each round. */
function Course({ view }: { view: AnyView }) {
  const { left, right, top, bottom } = CHART
  const rows = [view.scores.map(() => 0), ...view.history.map(r => r.totals)]
  const axis = ticks(Math.min(...rows.flat()), Math.max(...rows.flat()))
  const [low, high] = [axis[0], axis[axis.length - 1]]
  const last = rows.length - 1
  const x = (i: number) => left + ((right - left) * i) / last
  const y = (v: number) => bottom - ((bottom - top) * (v - low)) / (high - low)
  const every = Math.ceil(last / 12)
  const shifts = rows.map(r => aside(r, 3))
  const at = (i: number, s: number) => y(rows[i][s]) + shifts[i][s]
  const ends = spread(rows[last].map((_, s) => at(last, s)), 19, top - 6, bottom + 6)
  return (
    <g fontFamily={TEXT} fontSize="13" fill="var(--ink-2)">
      {axis.map(v => (
        <g key={v}>
          <path d={`M${left} ${y(v)}H${right}`} stroke="var(--ink)" strokeOpacity={v === 0 ? 0.75 : 0.18} strokeWidth={v === 0 ? 1.5 : 1} />
          <text x={left - 10} y={y(v) + 4.5} textAnchor="end">
            {plain(v)}
          </text>
        </g>
      ))}
      {rows.slice(1).map((_, i) => (i + 1 === last || ((i + 1) % every === 0 && last - i - 1 >= every)) && (
        <text key={i} x={x(i + 1)} y={bottom + 24} textAnchor="middle">
          {i + 1}
        </text>
      ))}
      {view.scores.map((_, s) => {
        const line = rows.map((_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${at(i, s).toFixed(1)}`).join('')
        return (
          <g key={s} fill="none" strokeLinejoin="round" strokeLinecap="round">
            <path d={line} stroke={INKS[s]} strokeWidth="2.500" />
            <path d={`M${right + 3} ${at(last, s)}L${right + 14} ${ends[s]}`} stroke={INKS[s]} strokeWidth="1.200" />
          </g>
        )
      })}
      {view.scores.map((_, s) => (
        <Mark key={s} seat={s} x={right + 27} y={ends[s]} size={16} />
      ))}
    </g>
  )
}

/** The end of a session as a print: the course of the game, the places, and a title for everyone. */
function Print({ view, name, svgRef }: { view: AnyView; name(seat: number): string; svgRef: React.Ref<SVGSVGElement> }) {
  const { t, i18n } = useTranslation()
  const clip = useId()
  const [date] = useState(() => new Date())
  const game = t(`games.${view.game}`)
  const rounds = view.history.length
  const places = placesOf(view.scores)
  const order = view.scores.map((_, i) => i).sort((a, b) => places[a] - places[b] || a - b)
  const winners = order.filter(s => places[s] === 1).map(name)
  const headline = t(winners.length > 1 ? 'summary.winners' : 'summary.winner', { names: winners.join(', ') })
  const titles = awards(view)
  const height = ROWS + view.scores.length * ROW + 30
  return (
    <svg ref={svgRef} viewBox={`0 0 ${WIDTH} ${height}`} className={styles.print} role="group" aria-label={t('final.label', { game })}>
      <rect width={WIDTH} height={height} fill="var(--paper)" />

      <clipPath id={clip}>
        <path d={`M14 14H${WIDTH - 14}V${HEADER}H14Z`} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect x="14" y="14" width={WIDTH - 28} height={HEADER} fill="var(--block)" />
        <PosterArt game={view.game} place={{ x: 290, y: 30, width: 280, height: 212 }} />
      </g>
      {/* Notches along the edge of the block, as left by the gouge. */}
      <path d={`M14 ${HEADER + 1}${Array.from({ length: 52 }, (_, i) => `l5.500 ${-5 - ((i * 7) % 4)}l5.500 ${5 + ((i * 7) % 4)}`).join('')}Z`} fill="var(--paper)" />
      <text x="38" y="58" fontFamily={DISPLAY} fontSize="28" fontWeight="500" fill="var(--spot)">
        {t('app.title')}
      </text>
      <text x="36" y="136" fontFamily={DISPLAY} fontSize="66" fontWeight="500" fill="var(--on-block)" stroke="var(--block)" strokeWidth="8" strokeLinejoin="round" paintOrder="stroke">
        {game}
      </text>
      <g fontFamily={TEXT} fontSize="17" fontWeight="500" fill="var(--on-block)">
        <text x="38" y="172">
          {t('final.rounds', { count: rounds })}
        </text>
        <text x="38" y="196">
          {date.toLocaleDateString(i18n.language === 'de' ? 'de-DE' : 'en-GB', { dateStyle: 'long' })}
        </text>
      </g>

      <text x={WIDTH / 2} y="286" textAnchor="middle" fontFamily={DISPLAY} fontSize={Math.min(46, 1150 / headline.length)} fontWeight="600" fill="var(--ink)">
        {headline}
      </text>
      <text x={CHART.left} y="318" fontFamily={TEXT} fontSize="14" fill="var(--ink-2)">
        {t(view.game === 'durak' ? 'final.courseDurak' : 'final.course')}
      </text>
      <Course view={view} />

      {order.map((s, i) => {
        const top = ROWS + i * ROW
        const { title, count } = titles[s]
        return (
          <g key={s}>
            <path d={`M38 ${top}H${WIDTH - 38}`} stroke="var(--ink)" strokeWidth={i === 0 ? 2.5 : 1} strokeOpacity={i === 0 ? 1 : 0.25} />
            <text x="56" y={top + 44} textAnchor="middle" fontFamily={DISPLAY} fontSize="40" fontWeight="500" fill={places[s] === 1 ? 'var(--block)' : 'var(--ink-2)'}>
              {places[s]}
            </text>
            <Mark seat={s} x={96} y={top + 20} size={16} />
            <g fontFamily={TEXT} fontSize="20" fontWeight="650" fill="var(--ink)">
              <text x="114" y={top + 27}>
                {name(s)}
              </text>
              <text x={WIDTH - 40} y={top + 27} textAnchor="end">
                {view.game === 'durak' ? t('durak.times', { count: -view.scores[s] }) : plain(view.scores[s])}
              </text>
            </g>
            <text x="86" y={top + 52} fontFamily={TEXT} fontSize="15.500" fill="var(--ink-2)">
              <tspan fontFamily={DISPLAY} fontSize="23" fontWeight="600" fill="var(--block)">
                {t(`final.titles.${title}`)}
              </tspan>
              <tspan dx="9">{t(`final.why.${title}`, { count })}</tspan>
            </text>
          </g>
        )
      })}
      <path d={`M7 7H${WIDTH - 7}V${height - 7}H7Z`} fill="none" stroke="var(--ink)" strokeWidth="2" />
    </svg>
  )
}

export function FinalSheet({ view, name, children }: { view: AnyView; name(seat: number): string; children: React.ReactNode }) {
  const { t, i18n } = useTranslation()
  const print = useRef<SVGSVGElement>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const save = async () => {
    setState('busy')
    try {
      const day = new Date().toLocaleDateString('sv-SE')
      await saveImage(await toPng(print.current!), `humbug-${view.game}-${day}.png`)
      setState('idle')
    } catch {
      setState('failed')
    }
  }
  return (
    <section className={styles.final}>
      <Print key={i18n.language} view={view} name={name} svgRef={print} />
      <div className={styles.actions}>
        <button type="button" className="btn btn-main" disabled={state === 'busy'} onClick={() => void save()}>
          {t('final.save')}
        </button>
        {children}
        {state === 'failed' && <p role="alert">{t('final.failed')}</p>}
      </div>
    </section>
  )
}
