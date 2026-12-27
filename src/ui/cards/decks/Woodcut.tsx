import type { Card, Rank } from '../../../core/cards'
import { SUITS } from '../../../core/cards'
import { Figure, type FigureKind, type Inks } from '../Figure'
import { isRed, suitColor } from '../ink'
import { Pip } from '../Pip'
import { Pips, Twice, type FaceProps } from './parts'

const COURT: Partial<Record<Rank, FigureKind>> = { J: 'jack', Q: 'queen', K: 'king' }

const inksFor = (card: Card): Inks => ({ line: 'var(--ink)', tone: isRed(card.suit) ? 'var(--red)' : 'var(--steel)', paper: 'var(--paper)' })

/** Woodcut: the first deck of the house, printed in black and one more colour. */
export function WoodcutFace({ card, label }: FaceProps) {
  const court = COURT[card.rank]
  return (
    <>
      {court ? (
        <>
          {[0, 180].map(turn => (
            <g key={turn} transform={`rotate(${turn} 50 75) translate(50 75)`}>
              <Figure kind={court} pattern={SUITS.indexOf(card.suit)} inks={inksFor(card)} dark={!isRed(card.suit)} />
              <Pip suit={card.suit} x={31} y={-52} size={13} />
            </g>
          ))}
          <path d="M19 75H81" stroke="var(--paper)" strokeWidth="2.200" />
          <path d="M19 75H81" stroke="var(--ink)" strokeWidth=".8" />
        </>
      ) : (
        <Pips rank={card.rank} draw={() => <Pip suit={card.suit} x={0} y={0} size={card.rank === 'A' ? 46 : 19} />} />
      )}
      <Twice>
        <text x="13" y="26" textAnchor="middle" className="card-index" fill={suitColor(card.suit)} textLength={label.length > 1 ? 17 : undefined} lengthAdjust="spacingAndGlyphs">
          {label}
        </text>
        <Pip suit={card.suit} x={13} y={38} size={14} />
      </Twice>
    </>
  )
}

/** Carved lines around a small sun, in the colour of the game. */
export function WoodcutBack() {
  return (
    <>
      <rect x="6" y="6" width="88" height="138" rx="3" fill="var(--block)" />
      <g stroke="var(--paper)" strokeLinecap="round" fill="none">
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2
          const [x, y] = [Math.cos(a), Math.sin(a)]
          return <path key={i} d={`M${50 + x * 13} ${75 + y * 13}L${50 + x * (i % 2 ? 26 : 34)} ${75 + y * (i % 2 ? 34 : 50)}`} strokeWidth={i % 2 ? 1.4 : 2.4} />
        })}
        <circle cx="50" cy="75" r="8" strokeWidth="2" />
        <rect x="10.500" y="10.500" width="79" height="129" strokeWidth="1.200" />
      </g>
    </>
  )
}
