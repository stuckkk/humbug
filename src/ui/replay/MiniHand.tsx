import type { Card } from '../../core/cards'
import { CardFace } from '../cards/CardFace'
import { cx, useElementSize } from '../util'
import type { HandAt } from './replay'
import styles from './Replay.module.css'

const EDGE = 2

/** Small open cards in one row; played ones fade, those on the table stand out. */
export function MiniHand({ hand, isTrump }: { hand: HandAt; isTrump(card: Card): boolean }) {
  const [ref, { width }] = useElementSize<HTMLDivElement>()
  const n = hand.cards.length
  const w = width > 440 ? 56 : 46
  // Leaves room for the frame of a card on the table.
  const step = n > 1 ? Math.min(w * 0.86, (width - w - EDGE * 2) / (n - 1)) : 0
  return (
    <div ref={ref} className={styles.mini}>
      {width > 0 &&
        hand.cards.map((c, i) => (
          <span key={c.id} className={cx(styles.card, hand.gone.has(c.id) && styles.gone, hand.onTable.has(c.id) && styles.now)} style={{ left: EDGE + i * step, width: w, height: w * 1.5 }}>
            <CardFace card={c} mark={isTrump(c) ? 'var(--spot)' : undefined} />
          </span>
        ))}
    </div>
  )
}
