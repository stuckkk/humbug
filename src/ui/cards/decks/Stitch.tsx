import type { Suit } from '../../../core/cards'
import { isRed } from '../ink'
import { isCourt } from '../shapes'
import { Pips, Twice, type FaceProps } from './parts'
import { FEATHER, GLYPH, HALF, SIGN } from './stitchMaps'

/** Cross-stitch: counted on linen, letters included. */
const LINEN = '#f1e8d6'
const [RED, BLUE, NAVY, GOLD] = ['#b8322a', '#2d5580', '#1f2f42', '#c98f16']
const HAIR: Record<Suit, string> = { clubs: '#4a3328', spades: '#2a2422', hearts: '#a8692b', diamonds: '#7d4426' }
const f = (n: number) => +n.toFixed(2)

/** An index in stitches, letters side by side. */
const word = (text: string) => GLYPH[text[0]].map((_, i) => [...text].map(c => GLYPH[c][i]).join('.'))

/** Crosses over a paler ground of the same thread, one path per colour. */
function Stitches({ map, x, y, cell, colors }: { map: string[]; x: number; y: number; cell: number; colors: Record<string, string> }) {
  const width = map[0].length
  const by: Record<string, [number, number][]> = {}
  map.forEach((row, r) =>
    [...row].forEach((c, i) => {
      if (c !== '.') (by[c] ??= []).push([f(x + (i - width / 2) * cell), f(y + r * cell)])
    }),
  )
  const a = f(cell * 0.14)
  const l = f(cell * 0.72)
  return (
    <>
      {Object.entries(by).map(([c, cells]) => (
        <g key={c}>
          <path d={cells.map(([p, q]) => `M${p} ${q}h${cell}v${cell}h-${cell}z`).join('')} fill={colors[c]} fillOpacity={c === 'X' ? 0.75 : 0.5} />
          <path d={cells.map(([p, q]) => `M${f(p + a)} ${f(q + a)}l${l} ${l}m0-${l}l-${l} ${l}`).join('')} stroke={colors[c]} strokeWidth={f(cell * 0.36)} strokeLinecap="round" />
        </g>
      ))}
    </>
  )
}

export function StitchFace({ card: { suit, rank }, label }: FaceProps) {
  const red = isRed(suit)
  const thread = { X: red ? RED : NAVY }
  const sign = SIGN[suit]
  const tones = { G: GOLD, S: '#eabf9f', T: '#d49a78', C: '#dd8a78', E: NAVY, M: RED, W: '#ffffff', A: red ? RED : BLUE, B: red ? BLUE : RED, H: HAIR[suit] }
  return (
    <>
      <rect x="3.500" y="3.500" width="93" height="143" rx="4.500" fill="none" stroke={thread.X} strokeWidth=".9" strokeDasharray="3 2" strokeOpacity=".7" />
      {isCourt(rank) ? (
        [0, 180].map(turn => (
          <g key={turn} transform={`rotate(${turn} 50 75) translate(50 75)`}>
            <Stitches map={HALF[rank]!.map(row => row + [...row.slice(0, 9)].reverse().join(''))} x={0} y={-62.5} cell={2.5} colors={tones} />
            {rank === 'J' && <Stitches map={FEATHER} x={18} y={-62.5} cell={2.5} colors={{ W: GOLD }} />}
          </g>
        ))
      ) : rank === 'A' ? (
        // The sign of the number cards with every stitch doubled.
        <Stitches map={sign.flatMap(row => Array<string>(2).fill([...row].map(c => c + c).join('')))} x={50} y={75 - sign.length * 2.5} cell={2.5} colors={thread} />
      ) : (
        <Pips rank={rank} draw={() => <Stitches map={sign} x={0} y={-sign.length} cell={2} colors={thread} />} />
      )}
      <Twice>
        <Stitches map={word(label)} x={13.5} y={9} cell={2.1} colors={thread} />
        <Stitches map={sign} x={13.5} y={27} cell={1.75} colors={thread} />
      </Twice>
    </>
  )
}

const SAMPLER = Array.from({ length: 52 }, (_, r) =>
  Array.from({ length: 31 }, (_, c) => {
    if (r === 0 || r === 51 || c === 0 || c === 30) return (r + c) % 2 ? '.' : 'X'
    if (r === 1 || r === 50 || c === 1 || c === 29) return '.'
    const dx = Math.abs(((c + 5) % 10) - 5)
    const dy = Math.abs(((r + 1) % 10) - 5)
    return (dx === dy && dx < 4) || (dx === 0 && dy < 3) || (dy === 0 && dx < 3) || dx + dy === 5 ? 'X' : '.'
  }).join(''),
)

export function StitchBack() {
  return (
    <>
      <rect x="6" y="6" width="88" height="138" rx="3" fill="var(--block)" />
      <Stitches x={50} y={10} cell={2.5} colors={{ X: LINEN }} map={SAMPLER} />
    </>
  )
}
