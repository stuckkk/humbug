import type { Card } from '../../core/cards'
import { CardFace } from '../cards/CardFace'
import { cx, useElementSize, useMediaQuery } from '../util'
import styles from './Hand.module.css'

interface HandProps {
  cards: Card[]
  label: string
  /** Cards that can be chosen now; null when nothing is asked of the hand. */
  usable: ReadonlySet<string> | null
  /** Cards that should not be played, but can be. */
  risky?: readonly string[]
  raised: readonly string[]
  isTrump?(card: Card): boolean
  onCard(card: Card): void
}

/** The viewer's cards in a slight fan; a very full hand takes two rows. */
export function Hand({ cards, label, usable, risky = [], raised, isTrump, onCard }: HandProps) {
  const [ref, { width }] = useElementSize<HTMLDivElement>()
  const low = useMediaQuery('(max-height: 520px)')
  const roomy = width > 700 && !low
  const w = width === 0 ? 0 : low ? 60 : roomy ? 98 : Math.min(74, Math.max(58, width / 5.6))
  const usableWidth = width - 20
  const stepFor = (n: number) => (n > 1 ? Math.min(w * (roomy ? 0.72 : 0.8), (usableWidth - w) / (n - 1)) : 0)
  const rows = cards.length > 1 && stepFor(cards.length) < w * 0.27 ? 2 : 1
  const perRow = Math.ceil(cards.length / rows)
  const h = w * 1.5
  const rowGap = h * 0.42

  return (
    <div ref={ref} className={styles.hand} style={{ height: h + (rows - 1) * rowGap + (roomy ? 34 : 22) }} role="group" aria-label={label}>
      {w > 0 &&
        cards.map((card, i) => {
          const row = Math.floor(i / perRow)
          const inRow = row === rows - 1 ? cards.length - perRow * (rows - 1) : perRow
          const step = stepFor(inRow)
          const at = (i % perRow) - (inRow - 1) / 2
          const bend = roomy ? 1 : 0.6
          const isUsable = usable?.has(card.id) ?? false
          const isOpen = isUsable || (!!usable && risky.includes(card.id))
          return (
            <button
              key={card.id}
              type="button"
              className={cx(styles.card, usable && !isUsable && styles.blocked, isOpen && styles.usable, raised.includes(card.id) && styles.raised)}
              aria-disabled={!isOpen}
              aria-pressed={raised.includes(card.id)}
              style={{
                width: w,
                height: h,
                left: width / 2 - w / 2 + at * step,
                top: (roomy ? 22 : 16) + row * rowGap + (rows === 1 ? Math.abs(at) ** 1.7 * 0.5 * bend : 0),
                rotate: `${rows === 1 ? at * 1.1 * bend : 0}deg`,
                zIndex: i,
              }}
              onClick={() => isOpen && onCard(card)}
            >
              <CardFace card={card} mark={isTrump?.(card) ? 'var(--spot)' : undefined} />
            </button>
          )
        })}
    </div>
  )
}
