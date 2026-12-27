import type { Suit } from '../../core/cards'
import { suitColor } from './ink'
import { NICK, SHAPE } from './shapes'

/** Inside an SVG. */
export function Pip({ suit, x, y, size, color = suitColor(suit), nick = 'var(--paper)' }: { suit: Suit; x: number; y: number; size: number; color?: string; nick?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 20})`}>
      <path d={SHAPE[suit]} fill={color} />
      {size >= 9 && <path d={NICK[suit]} fill="none" stroke={nick} strokeWidth={1.1} strokeLinecap="round" />}
    </g>
  )
}

/** On its own, in running text. */
export function SuitIcon({ suit, size = '1em', color }: { suit: Suit; size?: number | string; color?: string }) {
  return (
    <svg viewBox="-11 -12 22 24" width={size} height={size} aria-hidden style={{ verticalAlign: '-0.14em', flex: 'none' }}>
      <path d={SHAPE[suit]} fill={color ?? suitColor(suit)} />
    </svg>
  )
}
