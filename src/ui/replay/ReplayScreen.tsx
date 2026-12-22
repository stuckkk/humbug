import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { sumPoints } from '../../core/cards'
import type { AnyView } from '../../games/registry'
import { CardFace } from '../cards/CardFace'
import { Battlefield } from '../games/DurakTable'
import { direction, SizeContext } from '../table/places'
import { Grain, Sun } from '../table/Table'
import { Trick } from '../table/Trick'
import { cx, useElementSize, useMediaQuery } from '../util'
import { MiniHand } from './MiniHand'
import { replayOf, type Moment } from './replay'
import styles from './Replay.module.css'

/** Room above and below a trick for the names. */
const NAMES = 24

/** The cards of the step in the middle, with the names of those who played them. */
function Board({ view, moment, name, outcome }: { view: AnyView; moment: Moment; name(seat: number): string; outcome: string | null }) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>()
  const narrow = useMediaQuery('(max-width: 760px)')
  const low = useMediaQuery('(max-height: 520px)') && !narrow
  const names = moment.bout ? 0 : NAMES
  const size = { width, height: height - names * 2, narrow, low }
  const seats = view.scores.length
  // The same card width as in `Trick`.
  const w = Math.max(50, Math.min(112, size.height / 3.05, width / 3.7))
  return (
    <div ref={ref} className={styles.board}>
      <Grain />
      <Sun />
      {width > 0 && (
        <div className={styles.cards} style={{ top: names, height: size.height }}>
          <SizeContext value={size}>
            {moment.bout && view.game === 'durak' ? (
              <Battlefield view={view} pairs={moment.bout.pairs} targets={[]} onTarget={() => {}} outcome={outcome} />
            ) : (
              <Trick me={view.seat} seats={seats} trick={moment.trick} tricks={moment.tricks} lingering={moment.finished} />
            )}
          </SizeContext>
          {moment.trick.map(p => {
            const d = direction(p.seat, view.seat, seats)
            const below = d.y > 0
            return (
              <span key={p.seat} className={styles.who} style={{ left: width / 2 + d.x * w, top: size.height / 2 + d.y * w + (below ? 1 : -1) * (w * 0.75 + 4), translate: `-50% ${below ? '0' : '-100%'}`, maxWidth: w * 1.15 }}>
                {name(p.seat)}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** A finished round to go through card by card, with everybody's hand open. */
export function ReplayScreen({ view, name, onClose }: { view: AnyView; name(seat: number): string; onClose(): void }) {
  const { t } = useTranslation()
  const replay = useMemo(() => replayOf(view), [view])
  const [step, setStep] = useState(0)
  const last = replay?.last ?? 0
  const go = (to: number) => setStep(Math.max(0, Math.min(last, to)))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      // Dialogs above the replay keep their keys.
      if (!by || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return
      e.preventDefault()
      setStep(s => Math.max(0, Math.min(last, s + by)))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [last])

  if (!replay) return null
  const moment = replay.at(Math.min(step, last))
  const durak = view.game === 'durak'
  const chapter = moment.chapter + 1
  const winner = moment.finished && !moment.bout ? moment.tricks[moment.tricks.length - 1] : null
  const outcome = !moment.bout ? null : moment.bout.taken ? t('durak.taken', { name: name(moment.bout.defender) }) : t('durak.beaten')

  const tag = (seat: number): string | null => {
    if (view.game === 'doppelkopf') return view.parties[seat] && t(`doko.${view.parties[seat]}`)
    if (view.game === 'skat') return seat === view.declarer ? t('skat.declarer') : null
    if (!moment.bout) return null
    if (seat === moment.bout.defender) return t('durak.defender')
    return seat === moment.bout.pairs[0].by ? t('durak.attacker') : null
  }

  let caption = t(durak ? 'replay.bout' : 'replay.trick', { n: chapter, total: replay.chapters })
  if (chapter === 0) caption = t(view.game === 'doppelkopf' && view.kind === 'poverty' ? 'replay.startPoverty' : 'replay.start')
  else if (winner) caption = `${caption}: ${t('replay.takes', { name: name(winner.winner), count: winner.points })}`

  return (
    <section className={styles.replay} aria-label={t('replay.title')}>
      <Board view={view} moment={moment} name={name} outcome={outcome} />
      <div className={styles.hands}>
        <ul>
          {moment.hands.map(h => (
            <li key={h.seat}>
              <p>
                <strong>{name(h.seat)}</strong>
                {tag(h.seat) && <span>{tag(h.seat)}</span>}
                {h.points !== null && <span className={styles.points}>{t('replay.points', { count: h.points })}</span>}
              </p>
              {h.cards.length > 0 ? <MiniHand hand={h} isTrump={replay.isTrump} /> : <p className={styles.none}>{t('durak.out')}</p>}
            </li>
          ))}
          {view.game === 'skat' && view.skat && (
            <li>
              <p>
                <strong>{t('skat.result.skat')}</strong>
                <span className={styles.points}>{t('replay.points', { count: sumPoints(view.skat) })}</span>
              </p>
              <div className={styles.skat}>
                {view.skat.map(c => (
                  <span key={c.id}>
                    <CardFace card={c} />
                  </span>
                ))}
              </div>
            </li>
          )}
        </ul>
      </div>
      <div className={styles.controls}>
        <p role="status">{caption}</p>
        <ol className={styles.chapters} aria-label={t(durak ? 'replay.bouts' : 'replay.tricks')}>
          {Array.from({ length: replay.chapters }, (_, i) => (
            <li key={i}>
              <button type="button" className={cx(i <= moment.chapter && styles.past)} aria-label={t(durak ? 'replay.bout' : 'replay.trick', { n: i + 1, total: replay.chapters })} aria-current={i === moment.chapter ? 'step' : undefined} onClick={() => go(replay.stepOf(i))}>
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
        <div className={styles.buttons}>
          <button type="button" className="btn" disabled={step <= 0} onClick={() => go(step - 1)}>
            {t('replay.back')}
          </button>
          <button type="button" className="btn btn-main" disabled={step >= last} onClick={() => go(step + 1)}>
            {t(durak ? 'replay.nextBout' : 'replay.nextCard')}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            {t('summary.show')}
          </button>
        </div>
      </div>
    </section>
  )
}
