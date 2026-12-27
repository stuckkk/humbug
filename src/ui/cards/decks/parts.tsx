import type { ReactNode } from 'react'
import type { Card, Rank, Suit } from '../../../core/cards'
import { suitColor } from '../ink'
import { LAYOUT, SHAPE } from '../shapes'

/** What a deck gets to draw a face: the card, and its index in the language of the page. */
export interface FaceProps {
  card: Card
  label: string
}

/** A plain suit sign, filled or as an outline of the given width. */
export const Sign = ({ suit, x, y, size, line, color = suitColor(suit) }: { suit: Suit; x: number; y: number; size: number; line?: number; color?: string }) => (
  <path
    d={SHAPE[suit]}
    transform={`translate(${x} ${y}) scale(${size / 20})`}
    fill={line ? 'none' : color}
    stroke={line ? color : undefined}
    strokeWidth={line ? (line * 20) / size : undefined}
    strokeLinejoin="round"
  />
)

/** The same drawing at the top left and, upside down, at the bottom right. */
export const Twice = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <g transform="rotate(180 50 75)">{children}</g>
  </>
)

/** Suit signs of a number card; those in the lower half stand on their heads. */
export const Pips = ({ rank, draw }: { rank: Rank; draw(i: number): ReactNode }) => (
  <>
    {LAYOUT[rank]!.map(([x, y], i) => (
      <g key={i} transform={`translate(${x} ${y})${y > 75 ? ' rotate(180)' : ''}`}>
        {draw(i)}
      </g>
    ))}
  </>
)

/** A printed index; two figures are squeezed into the width `fit`. */
export function Label({ text, x, y, size, fill, fit, font = 'var(--font-ui)', weight = 400, anchor = 'middle' }: { text: string; x: number; y: number; size: number; fill: string; fit: number; font?: string; weight?: number; anchor?: 'start' | 'middle' }) {
  const wide = text.length > 1
  return (
    <text x={x} y={y} textAnchor={anchor} fontFamily={font} fontWeight={weight} fontSize={size} fill={fill} textLength={wide ? fit : undefined} lengthAdjust={wide ? 'spacingAndGlyphs' : undefined}>
      {text}
    </text>
  )
}
