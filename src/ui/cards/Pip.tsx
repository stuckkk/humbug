import type { Suit } from '../../core/cards'
import { suitColor } from './ink'

/** Suit symbols around the origin, about 20 units wide, each with a nick like a gouge mark. */
const SHAPE: Record<Suit, string> = {
  hearts: 'M0 10C-3 5.500-10 1-10-4.200C-10-8.200-7.200-10-4.900-10C-2.600-10-.800-8.600 0-6.400C.8-8.600 2.600-10 4.900-10C7.200-10 10-8.200 10-4.200C10 1 3 5.500 0 10Z',
  diamonds: 'M0-11.500C2-7 5.500-2.600 8.800 0C5.500 2.600 2 7 0 11.500C-2 7-5.500 2.600-8.800 0C-5.500-2.600-2-7 0-11.500Z',
  spades: 'M0-11C3-5.500 10-2 10 3.200C10 6.600 7.600 8 5.400 8C3.400 8 1.900 6.900 1.100 5.200C1.200 7.700 2.200 9.600 4 11H-4C-2.200 9.600-1.200 7.700-1.100 5.200C-1.900 6.900-3.400 8-5.400 8C-7.600 8-10 6.600-10 3.200C-10-2-3-5.500 0-11Z',
  clubs:
    'M0-11C2.900-11 5-8.900 5-6.200C5-4.600 4.300-3.200 3.200-2.200C3.900-2.500 4.700-2.600 5.500-2.600C8.200-2.600 10.300-.5 10.300 2.200C10.300 4.900 8.200 7 5.500 7C3.600 7 2 6 1.100 4.500C1.200 7.300 2.200 9.500 4 11H-4C-2.200 9.500-1.200 7.300-1.100 4.500C-2 6-3.600 7-5.500 7C-8.200 7-10.300 4.900-10.300 2.200C-10.300-.5-8.200-2.600-5.500-2.600C-4.700-2.600-3.900-2.500-3.200-2.200C-4.300-3.200-5-4.600-5-6.200C-5-8.900-2.900-11 0-11Z',
}
const NICK: Record<Suit, string> = {
  hearts: 'M-6.800-5.600C-6.900-3-5.600-.8-3.800 1.200',
  diamonds: 'M-4.800 0C-3.200-1.600-1.800-3.400-.9-5.400',
  spades: 'M-7 3.400C-6.700 .6-4.400-1.700-2.600-3.800',
  clubs: 'M-2.700-7.400C-2-8.700-.9-9.100 .3-9M-8 2.800C-8 1-6.800-.3-5.300-.4',
}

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
