import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnyView } from '../../games/registry'
import { PosterArt } from '../PosterArt'
import { cx, listOf, plain } from '../util'
import styles from './FinalSheet.module.css'
import { fit, shorten, wrap } from './layout'
import { newsOf, weatherOf, type News, type Weather } from './news'
import { awards, placesOf, stepsOf } from './titles'

const DISPLAY = "'Grenze Gotisch Variable', Georgia, serif"
const TEXT = "'Schibsted Grotesk Variable', system-ui, sans-serif"

const WIDTH = 600
const LEFT = 36
const RIGHT = WIDTH - LEFT
/** Of one of the two columns. */
const COLUMN = 250
/** Nothing on the sheet is set smaller: it is about 11 pixels on a phone. */
const BODY = 19
const LINE = 25

let context: CanvasRenderingContext2D | null = null
function widthOf(text: string, family: string, weight: number, size: number): number {
  context ??= document.createElement('canvas').getContext('2d')!
  context.font = `${weight} ${size}px ${family}`
  return context.measureText(text).width
}
const display = (text: string, size: number) => widthOf(text, DISPLAY, 600, size)
const body = (text: string) => widthOf(text, TEXT, 400, BODY)

/** Lines can only be measured once the fonts are there, with the letters of all names. */
function useFonts(names: string): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let gone = false
    const fonts = [`600 40px ${DISPLAY}`, `400 ${BODY}px ${TEXT}`, `650 ${BODY}px ${TEXT}`]
    // Without a font the sheet is set in the next best one.
    void Promise.allSettled(fonts.map(f => document.fonts.load(f, `${names} Aa`))).then(() => !gone && setReady(true))
    return () => {
      gone = true
    }
  }, [names])
  return ready
}

/** Several lines of text, `y` being the base of the first. */
function Lines({ lines, x, y, step, ...rest }: { lines: readonly string[]; x: number; y: number; step: number } & Omit<React.SVGProps<SVGTextElement>, 'x' | 'y'>) {
  return (
    <text {...rest}>
      {lines.map((line, i) => (
        // The space keeps the words apart for those who have the sheet read to them.
        <tspan key={i} x={x} y={y + i * step}>
          {`${line} `}
        </tspan>
      ))}
    </text>
  )
}

/** Cut like the rest of the print: a sun, a cloud, a cloud with a flash. About 60 wide around the origin. */
function WeatherCut({ kind }: { kind: Weather }) {
  const cloud = 'M-20 12C-31 12-32-3-21-4C-21-17-4-20 1-10C9-17 21-11 19-1C29 0 28 12 18 12Z'
  return (
    <g stroke="var(--ink)" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round">
      {kind !== 'storm' && (
        <g transform={kind === 'clouds' ? 'translate(9 -9) scale(.75)' : undefined}>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2
            const [x, y] = [Math.cos(a), Math.sin(a)]
            return <path key={i} d={`M${x * 18} ${y * 18}L${x * (i % 2 ? 24 : 29)} ${y * (i % 2 ? 24 : 29)}`} />
          })}
          <circle r="12" fill="var(--spot)" />
        </g>
      )}
      {kind !== 'sun' && <path d={cloud} fill={kind === 'storm' ? 'var(--ink)' : 'var(--paper)'} transform={kind === 'storm' ? 'translate(0 -8)' : 'translate(-3 6)'} />}
      {kind === 'storm' && <path d="M4-2L-8 14H1L-5 29L13 9H4L10-2Z" fill="var(--spot)" strokeWidth="2" />}
    </g>
  )
}

/** One of the two columns: the story of a player, or the weather. */
interface Cell {
  key: string
  height: number
  /** Which step of the opening brings it. */
  step: number
  draw(x: number, y: number): React.ReactNode
}

interface NewspaperProps {
  view: AnyView
  name(seat: number): string
  svgRef: React.Ref<SVGSVGElement>
  /** How many steps of the opening have been taken. */
  shown: number
}

/** The end of a session as a special edition: the winner in large type, a title for everyone, and the news. */
export function Newspaper({ view, name, svgRef, shown }: NewspaperProps) {
  const { t, i18n } = useTranslation()
  const [date] = useState(() => new Date())
  const seats = view.scores.map((_, s) => s)
  const ready = useFonts(seats.map(name).join(''))
  if (!ready) return null

  const game = t(`games.${view.game}`)
  const rounds = view.history.length
  const places = placesOf(view.scores)
  const order = [...seats].sort((a, b) => places[a] - places[b] || a - b)
  const winners = order.filter(s => places[s] === 1)
  // Several winners share the headline; what there is to say about each stands in the columns.
  const lead = winners.length === 1 ? winners[0] : null
  const others = order.filter(s => s !== lead)
  const steps = stepsOf(view)
  const given = awards(view)
  const news = newsOf(view, given)

  const title = (s: number) => t(`final.titles.${given[s].title}`)
  const why = (s: number) => t(`final.why.${given[s].title}`, { count: given[s].count, n: plain(given[s].count), of: rounds })
  const score = (s: number) => (view.game === 'durak' ? t('durak.times', { count: -view.scores[s] }) : plain(view.scores[s]))
  const part = (step: number) => cx(styles.part, shown < step && styles.hidden)

  // The lead: a printed block, as high as its words need.
  const words = 286
  const at = RIGHT - words
  const headline = fit(t(winners.length > 1 ? 'summary.winners' : 'summary.winner', { names: listOf(winners.map(name), i18n.language) }), words, [62, 54, 46, 40, 34, 28], winners.length > 1 ? 4 : 3, display)
  const leadTitle = lead === null ? null : fit(title(lead), words, [38, 34, 30, 26], 2, display)
  const leadText = lead === null ? [] : wrap(why(lead), words, body)
  const top = 160
  const headBase = top + 24 + headline.size * 0.78
  const scoreBase = headBase + (headline.lines.length - 1) * headline.size * 0.92 + 34
  const titleBase = scoreBase + 14 + (leadTitle?.size ?? 0) * 0.9
  const textBase = titleBase + ((leadTitle?.lines.length ?? 1) - 1) * (leadTitle?.size ?? 0) * 0.95 + 30
  const leadEnd = Math.max(top + 218, (lead === null ? scoreBase : textBase + (leadText.length - 1) * LINE) + 34)

  // Two columns, from the second place to the last.
  const cells: Cell[] = others.map((s, i) => {
    const head = fit(title(s), COLUMN, [36, 32, 28, 24], 2, display)
    const text = wrap(why(s), COLUMN, body)
    const first = 40 + head.size * 0.92
    const last = first + (head.lines.length - 1) * head.size * 0.92 + 29
    const bold = (text: string) => widthOf(text, TEXT, 650, BODY)
    const room = (points: string) => COLUMN - 36 - bold(points)
    // The name goes first: next to a long one the number has to do.
    const points = view.game === 'durak' && bold(name(s)) > room(score(s)) ? `${-view.scores[s]}×` : score(s)
    return {
      key: `seat${s}`,
      step: others.length - i,
      height: last + (text.length - 1) * LINE + 8,
      draw: (x, y) => (
        <>
          <text x={x} y={y + 26} fontFamily={DISPLAY} fontSize="34" fontWeight="600" fill="var(--ink-2)">
            {places[s]}
          </text>
          <g fontFamily={TEXT} fontSize={BODY} fontWeight="650" fill="var(--ink)">
            <text x={x + 26} y={y + 25}>
              {shorten(name(s), room(points), bold)}
            </text>
            <text x={x + COLUMN} y={y + 25} textAnchor="end">
              {points}
            </text>
          </g>
          <Lines lines={head.lines} x={x} y={y + first} step={head.size * 0.92} fontFamily={DISPLAY} fontSize={head.size} fontWeight="600" fill="var(--block)" />
          <Lines lines={text} x={x} y={y + last} step={LINE} fontFamily={TEXT} fontSize={BODY} fill="var(--ink)" />
        </>
      ),
    }
  })
  if (cells.length % 2) {
    const weather = weatherOf(view.scores)
    const text = wrap(t(`final.weather.${weather}`), COLUMN, body)
    cells.push({
      key: 'weather',
      step: others.length + 1,
      height: 78 + (text.length - 1) * LINE + 8,
      draw: (x, y) => (
        <>
          <text x={x} y={y + 36} fontFamily={DISPLAY} fontSize="30" fontWeight="600" fill="var(--ink)">
            {t('final.weatherTitle')}
          </text>
          <g transform={`translate(${x + COLUMN - 34} ${y + 30})`}>
            <WeatherCut kind={weather} />
          </g>
          <Lines lines={text} x={x} y={y + 78} step={LINE} fontFamily={TEXT} fontSize={BODY} fill="var(--ink)" />
        </>
      ),
    })
  }
  const rows: { y: number; height: number; cells: Cell[] }[] = []
  let y = leadEnd + 18
  for (let i = 0; i < cells.length; i += 2) {
    const pair = cells.slice(i, i + 2)
    const height = Math.max(...pair.map(c => c.height)) + 14
    rows.push({ y, height, cells: pair })
    y += height + 12
  }

  const gutter = 98
  const newsTop = y
  let line = newsTop + 74
  const items: (News & { text: string[]; base: number })[] = []
  for (const n of news) {
    const record = view.game === 'doppelkopf' ? view.history.find(r => r.round === n.round) : undefined
    const told = t(`final.news.${n.code}`, { name: n.seat === null ? '' : name(n.seat), count: n.count, game: record?.solo ? t(`doko.solos.${record.game}`, '') : '' })
    // A name may bring its own full stop.
    const text = wrap(told.replace(/\.\.$/, '.'), RIGHT - LEFT - gutter, body)
    items.push({ ...n, text, base: line })
    line += text.length * LINE + 7
  }
  const height = news.length ? line + 4 : newsTop + 8

  return (
    <svg ref={svgRef} viewBox={`0 0 ${WIDTH} ${height}`} className={styles.print} style={{ '--shape': WIDTH / height } as React.CSSProperties} role="group" aria-label={t('final.label', { game })}>
      <rect width={WIDTH} height={height} fill="var(--paper)" />

      <text x={WIDTH / 2} y="78" textAnchor="middle" fontFamily={DISPLAY} fontSize="88" fontWeight="600" fill="var(--ink)">
        {t('final.paper')}
      </text>
      <text x={WIDTH / 2} y="116" textAnchor="middle" fontFamily={TEXT} fontSize={BODY} fill="var(--ink-2)">
        {t('final.motto')}
      </text>
      <g fontFamily={TEXT} fontSize={BODY} fontWeight="650" fill="var(--ink)">
        <text x={LEFT} y="149">
          {t('final.played', { game, count: rounds })}
        </text>
        <text x={RIGHT} y="149" textAnchor="end">
          {date.toLocaleDateString(i18n.language === 'de' ? 'de-DE' : 'en-GB', { dateStyle: 'long' })}
        </text>
      </g>

      <svg x="14" y={top} width={WIDTH - 28} height={leadEnd - top}>
        <rect width="100%" height="100%" fill="var(--block)" />
        <PosterArt game={view.game} place={{ x: -14, y: leadEnd - top - 226, width: 288, height: 226 }} />
      </svg>
      {/* Notches along both edges of the block, as left by the gouge. */}
      {[top - 1, leadEnd + 1].map((edge, k) => (
        <path key={k} d={`M14 ${edge}${Array.from({ length: 52 }, (_, i) => `l5.500 ${(k ? -1 : 1) * (4 + ((i * 7 + k * 3) % 4))}l5.500 ${(k ? 1 : -1) * (4 + ((i * 7 + k * 3) % 4))}`).join('')}Z`} fill="var(--paper)" />
      ))}
      <g className={part(steps)}>
        <Lines lines={headline.lines} x={at} y={headBase} step={headline.size * 0.92} fontFamily={DISPLAY} fontSize={headline.size} fontWeight="600" fill="var(--on-block)" />
        <text x={at} y={scoreBase} fontFamily={TEXT} fontSize={BODY} fontWeight="650" fill="var(--on-block)">
          {view.game === 'durak' ? score(winners[0]) : t('final.points', { count: Math.abs(view.scores[winners[0]]), n: score(winners[0]) })}
        </text>
        {leadTitle && <Lines lines={leadTitle.lines} x={at} y={titleBase} step={leadTitle.size * 0.95} fontFamily={DISPLAY} fontSize={leadTitle.size} fontWeight="600" fill="var(--spot)" />}
        <Lines lines={leadText} x={at} y={textBase} step={LINE} fontFamily={TEXT} fontSize={BODY} fill="var(--on-block)" />
      </g>

      {rows.map((row, i) => (
        <g key={i}>
          {i > 0 && <path d={`M${LEFT} ${row.y - 8}H${RIGHT}`} stroke="var(--ink)" strokeOpacity="0.3" />}
          <path d={`M${WIDTH / 2} ${row.y + 6}V${row.y + row.height - 8}`} stroke="var(--ink)" strokeOpacity="0.3" />
          {row.cells.map((c, k) => (
            <g key={c.key} className={part(c.step)}>
              {c.draw(k ? RIGHT - COLUMN : LEFT, row.y)}
            </g>
          ))}
        </g>
      ))}

      {items.length > 0 && (
        <g>
          <path d={`M${LEFT} ${newsTop - 8}H${RIGHT}`} stroke="var(--ink)" strokeWidth="2.500" />
          <g className={part(others.length + 1)}>
            <text x={LEFT} y={newsTop + 32} fontFamily={DISPLAY} fontSize="32" fontWeight="600" fill="var(--ink)">
              {t('final.newsTitle')}
            </text>
            {items.map(n => (
              <g key={n.round} fontFamily={TEXT} fontSize={BODY} fill="var(--ink)">
                <text x={LEFT} y={n.base} fontWeight="650">
                  {t('final.round', { n: n.round })}
                </text>
                <Lines lines={n.text} x={LEFT + gutter} y={n.base} step={LINE} />
              </g>
            ))}
          </g>
        </g>
      )}
      <path d={`M7 7H${WIDTH - 7}V${height - 7}H7Z`} fill="none" stroke="var(--ink)" strokeWidth="2" />
    </svg>
  )
}
