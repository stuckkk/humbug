import { RANKS, SUITS } from '../../../core/cards'
import { suitColor } from '../ink'
import { isCourt } from '../shapes'
import { Paint, Strokes } from './Paint'
import { Pips, Twice, type FaceProps } from './parts'
import { courtPicture } from './pictures'
import { BRUSH_PAPER, SCRIPT, SIGNS, type P, type Stroke } from './strokes'

const grown = (list: Stroke[], by: number, dry: number): Stroke[] => list.map(s => ({ ...s, w: s.w * by, dry, p: s.p.map(([x, y, ...corner]) => [x * by, y * by, ...corner] as P) }))

/** Brush: numbers in a few loaded strokes, courts as finished ink-wash pictures. */
export function BrushFace({ card, label }: FaceProps) {
  const { suit, rank } = card
  const color = suitColor(suit)
  const court = isCourt(rank)
  const seed = RANKS.indexOf(rank) * 17 + SUITS.indexOf(suit) * 101 + 1
  const wide = label.length > 1
  const corner = (
    <>
      <g transform={wide ? 'translate(3.500 8)' : 'translate(6.500 8)'}>
        {[...label].map((c, i) => (
          <g key={i} transform={wide ? `translate(${i ? 8.5 : -1.5} 0) scale(.82 1)` : undefined}>
            <Strokes list={SCRIPT[c].map(p => ({ p, w: 3.3, tail: 0.45, dry: 0.3 }))} color={color} paper={BRUSH_PAPER} seed={seed + i} />
          </g>
        ))}
      </g>
      <g transform="translate(13.500 39) scale(.72)">
        <Strokes list={SIGNS[suit]} color={color} paper={BRUSH_PAPER} seed={seed + 5} />
      </g>
    </>
  )
  if (court) {
    return (
      <>
        <image href={courtPicture('brush', card)} width="100" height="150" />
        {corner}
      </>
    )
  }
  return (
    <>
      {rank === 'A' ? (
        <g transform="translate(55 78)">
          <Strokes list={grown(SIGNS[suit], 2.7, 0.7)} color={color} paper={BRUSH_PAPER} seed={seed} />
        </g>
      ) : (
        <Pips
          rank={rank}
          draw={i => (
            <g transform={`rotate(${((i * 37) % 13) - 6})`}>
              <Strokes list={SIGNS[suit]} color={color} paper={BRUSH_PAPER} seed={seed + i * 7} />
            </g>
          )}
        />
      )}
      <Twice>{corner}</Twice>
    </>
  )
}

/** One turn of the brush, not quite closed. */
const CIRCLE: Stroke = { p: [[58, 44], [34, 50], [21, 74], [33, 102], [58, 108], [78, 90], [77, 62], [64, 49]], w: 11, dry: 2.6, tail: 0.25 }

export function BrushBack() {
  return (
    <>
      <rect x="6" y="6" width="88" height="138" rx="3" fill="var(--block)" />
      <Paint s={CIRCLE} color={BRUSH_PAPER} paper="var(--block)" seed={4} />
    </>
  )
}
