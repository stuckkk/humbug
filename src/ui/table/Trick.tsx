import { use, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CompletedTrick, Play } from '../../core/trick'
import { CardFace, Imprint } from '../cards/CardFace'
import { cx } from '../util'
import { direction, SizeContext } from './places'
import styles from './Trick.module.css'

/** A small lean per card, always the same for the same card. */
function lean(id: string): number {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 97
  return (h / 97 - 0.5) * 9
}

interface TrickProps {
  me: number
  seats: number
  trick: Play[]
  tricks: CompletedTrick[]
  lingering: boolean
}

/**
 * The cards of the current trick, each toward the player it came from. A finished trick leaves
 * its imprint on the table; touching that shows the cards once more.
 */
export function Trick({ me, seats, trick, tricks, lingering }: TrickProps) {
  const { t } = useTranslation()
  const { width, height } = use(SizeContext)
  const [review, setReview] = useState<number | null>(null)
  const last = tricks[tricks.length - 1] as CompletedTrick | undefined
  // The review belongs to one trick; the next finished one ends it.
  const reviewing = review === tricks.length && !!last && !lingering
  useEffect(() => {
    if (!reviewing) return
    const timer = setTimeout(() => setReview(null), 3000)
    return () => clearTimeout(timer)
  }, [reviewing])

  const shown = lingering || reviewing ? last!.plays : trick
  const imprint = lingering ? tricks[tricks.length - 2] : last
  const w = Math.max(50, Math.min(112, height / 3.05, width / 3.7))
  const at = (seat: number) => {
    const d = direction(seat, me, seats)
    return { width: w, height: w * 1.5, left: width / 2 - w / 2 + d.x * w, top: height / 2 - w * 0.75 + d.y * w }
  }
  return (
    <>
      {imprint && (
        <button type="button" className={styles.imprint} style={{ left: width / 2 - w * 1.7, top: height / 2 - w * 1.45, width: w * 3.4, height: w * 2.9 }} aria-label={t('table.lastTrick')} title={t('table.lastTrick')} onClick={() => setReview(r => (r === null ? tricks.length : null))} />
      )}
      {imprint?.plays.map(p => (
        <span key={p.card.id} className={styles.mark} style={{ ...at(p.seat), rotate: `${lean(p.card.id)}deg` }}>
          <Imprint card={p.card} />
        </span>
      ))}
      {shown.map((p, i) => {
        const d = direction(p.seat, me, seats)
        return (
          <span
            key={p.card.id}
            className={cx(styles.card, (lingering || reviewing) && p.seat === last!.winner && styles.winner, reviewing && styles.still)}
            style={{ ...at(p.seat), rotate: `${lean(p.card.id)}deg`, zIndex: i + 1, '--dx': `${d.x * 130}%`, '--dy': `${d.y * 110}%` } as React.CSSProperties}
          >
            <CardFace card={p.card} />
          </span>
        )
      })}
    </>
  )
}
