import { useTranslation } from 'react-i18next'
import type { AnyView } from '../../games/registry'
import type { RoomInfo } from '../../network/protocol'
import { cx, useElementSize, useMediaQuery } from '../util'
import { CardBack } from '../cards/CardFace'
import { Callout } from './Callout'
import { EventLog } from './EventLog'
import { eventsOf } from './events'
import { places, SizeContext } from './places'
import styles from './Table.module.css'

export interface Badge {
  text: string
  /** Filled: something said aloud. */
  loud?: boolean
  /** Large and in the spot colour: an announcement everyone has to know about. */
  called?: boolean
}

export interface SeatState {
  active?: boolean
  badges?: Badge[]
  /** Plays with or against the viewer, as far as the viewer can know. */
  side?: 'with' | 'against' | null
  /** What the seat just said, e.g. a bid. */
  say?: string | null
  tricks?: number
  /** Not taking part right now. */
  away?: boolean
}

/** What every game's table gets from the common game screen. */
export interface TableContext {
  room: RoomInfo
  isHost: boolean
  name(seat: number): string
  act(action: object): void
  replaceWithBot(seat: number): void
  /** The finished trick is still being shown. */
  lingering: boolean
  /** Shown instead of the game's own prompt once the round is over. */
  after: React.ReactNode
}

function Badges({ list }: { list: Badge[] }) {
  return list.map(b => (
    <span key={b.text} className={cx(styles.badge, b.loud && styles.loud, b.called && styles.called)}>
      {b.text}
    </span>
  ))
}

/** Two linked rings for a partner, two crossed strokes for an opponent: readable without the colour. */
function SideMark({ side }: { side: 'with' | 'against' }) {
  const { t } = useTranslation()
  return (
    <span className={cx(styles.side, styles[side])} title={t(`table.${side}`)}>
      <svg viewBox="0 0 20 20" aria-hidden>
        {side === 'with' ? (
          <>
            <circle cx="7" cy="10" r="4.5" />
            <circle cx="13" cy="10" r="4.5" />
          </>
        ) : (
          <path d="M4.5 4.5l11 11M15.5 4.5l-11 11" />
        )}
      </svg>
      <span className="visually-hidden">{t(`table.${side}`)}</span>
    </span>
  )
}

/** Grain of the printing block: a few long carved lines. */
export function Grain() {
  const line = (y: number, i: number) => `M0 ${y}C200 ${y + 14 * Math.sin(i)} 420 ${y - 16 * Math.cos(i * 1.7)} 600 ${y + 8 * Math.sin(i * 2.3)}S880 ${y + 18 * Math.cos(i)} 1000 ${y}`
  return (
    <svg className={styles.grain} viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden>
      {Array.from({ length: 23 }, (_, i) => (
        <path key={i} d={line(14 + i * 26, i)} strokeWidth={i % 4 === 0 ? 2 : 1} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  )
}

export function Sun() {
  return (
    <svg className={styles.sun} viewBox="-50 -50 100 100" aria-hidden>
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2
        const [x, y] = [Math.cos(a), Math.sin(a)]
        const to = i % 2 ? 37 : 48
        return <path key={i} d={`M${x * 19} ${y * 19}L${x * to} ${y * to}`} strokeWidth={i % 2 ? 1 : 2} />
      })}
      <circle r="12" fill="none" strokeWidth="1.600" />
    </svg>
  )
}

interface TableProps {
  view: AnyView
  ctx: TableContext
  me: number
  handCounts: number[]
  seat(seat: number): SeatState
  /** Cards on the table. */
  children: React.ReactNode
  /** Between table and hand: open cards of another player. */
  strip?: React.ReactNode
  prompt: React.ReactNode
  actions?: React.ReactNode
  /** A button with a place of its own, so nothing else moves when it comes and goes. */
  aside?: React.ReactNode
  hand: React.ReactNode
}

/** The common table: opponents around it, cards in the middle, one place for prompts and buttons, the hand. */
export function Table({ view, ctx, me, handCounts, seat, children, strip, prompt, actions, aside, hand }: TableProps) {
  const { t } = useTranslation()
  const narrow = useMediaQuery('(max-width: 760px)')
  // A phone held sideways: the middle is needed for the cards.
  const low = useMediaQuery('(max-height: 520px)') && !narrow
  const [ref, size] = useElementSize<HTMLDivElement>()
  const n = handCounts.length
  const own = seat(me)
  const events = eventsOf(view, ctx.name, t)
  return (
    <div className={styles.table}>
      <div className={styles.board}>
        <Grain />
        <ul className={cx(styles.seats, narrow && styles.row)}>
          {Array.from({ length: n - 1 }, (_, k) => {
            const s = (me + k + 1) % n
            const info = ctx.room.seats[s]
            const state = seat(s)
            const place = places(n - 1)[k]
            const left = low && place.left === 50 ? 32 : place.left
            const count = handCounts[s]
            const offline = !!info && !info.bot && !info.connected
            return (
              <li key={s} className={cx(styles.seat, state.active && styles.active, state.away && styles.away)} style={narrow ? undefined : { left: `${left}%`, top: `${place.top}%`, translate: `${-left}% ${place.top ? '-50%' : '0'}` }}>
                {!narrow && !low && count > 0 && (
                  <span className={styles.backs} aria-hidden>
                    {Array.from({ length: Math.min(count, 12) }, (_, i) => (
                      <span key={i} style={{ rotate: `${(i - (Math.min(count, 12) - 1) / 2) * 4}deg` }}>
                        <CardBack />
                      </span>
                    ))}
                  </span>
                )}
                <span className={styles.plate}>
                  <span className={styles.name}>
                    {state.side && <SideMark side={state.side} />}
                    <strong>{ctx.name(s)}</strong>
                  </span>
                  <small>
                    {offline ? t('table.offline') : count > 0 || state.tricks === undefined ? t('table.cards', { count }) : ''}
                    {!!state.tricks && `${offline || count > 0 ? ', ' : ''}${t('table.tricks', { count: state.tricks })}`}
                  </small>
                </span>
                {!!state.badges?.length && (
                  <span className={styles.badges}>
                    <Badges list={state.badges} />
                  </span>
                )}
                {state.say && <span className={styles.say}>{state.say}</span>}
                {ctx.isHost && offline && (
                  <button type="button" className={cx('btn btn-small', styles.replace)} onClick={() => ctx.replaceWithBot(s)}>
                    {t('table.replace')}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
        <div ref={ref} className={styles.centre}>
          <Sun />
          <SizeContext value={{ ...size, narrow, low }}>{size.width > 0 && children}</SizeContext>
          <Callout events={events} />
        </div>
        <EventLog events={events} />
      </div>
      {strip}
      <div className={cx(styles.dock, own.active && styles.mine)}>
        <div className={styles.own}>
          <Badges list={own.badges ?? []} />
          {!!own.tricks && <small>{t('table.tricks', { count: own.tricks })}</small>}
        </div>
        <div className={styles.prompt} role="status">
          {ctx.after ?? prompt}
        </div>
        <div className={cx(styles.actions, !!aside && styles.split)}>
          {aside ? <div>{!ctx.after && actions}</div> : !ctx.after && actions}
          {aside && <div className={styles.aside}>{!ctx.after && aside}</div>}
        </div>
      </div>
      {hand}
    </div>
  )
}
