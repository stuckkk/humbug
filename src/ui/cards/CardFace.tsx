import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { SUITS, type Card, type Rank } from '../../core/cards'
import { Figure, type FigureKind, type Inks } from './Figure'
import { isRed, suitColor } from './ink'
import { Pip } from './Pip'

/** Pip positions of the number cards; those in the lower half are printed upside down. */
const L = 36
const R = 64
const M = 50
const LAYOUT: Partial<Record<Rank, [number, number][]>> = {
  A: [[M, 75]],
  '2': [[M, 32], [M, 118]],
  '3': [[M, 32], [M, 75], [M, 118]],
  '4': [[L, 32], [R, 32], [L, 118], [R, 118]],
  '5': [[L, 32], [R, 32], [M, 75], [L, 118], [R, 118]],
  '6': [[L, 32], [R, 32], [L, 75], [R, 75], [L, 118], [R, 118]],
  '7': [[L, 32], [R, 32], [M, 53], [L, 75], [R, 75], [L, 118], [R, 118]],
  '8': [[L, 32], [R, 32], [M, 53], [L, 75], [R, 75], [M, 97], [L, 118], [R, 118]],
  '9': [[L, 32], [R, 32], [L, 60], [R, 60], [M, 75], [L, 90], [R, 90], [L, 118], [R, 118]],
  '10': [[L, 32], [R, 32], [M, 46], [L, 60], [R, 60], [L, 90], [R, 90], [M, 104], [L, 118], [R, 118]],
}
const COURT: Partial<Record<Rank, FigureKind>> = { J: 'jack', Q: 'queen', K: 'king' }

const inksFor = (card: Card): Inks => ({ line: 'var(--ink)', tone: isRed(card.suit) ? 'var(--red)' : 'var(--steel)', paper: 'var(--paper)' })

function Corner({ card, label }: { card: Card; label: string }) {
  return (
    <g>
      <text x="13" y="26" textAnchor="middle" className="card-index" fill={suitColor(card.suit)} textLength={label.length > 1 ? 17 : undefined} lengthAdjust="spacingAndGlyphs">
        {label}
      </text>
      <Pip suit={card.suit} x={13} y={38} size={14} />
    </g>
  )
}

/** A card as SVG (100×150), printed in black and one more colour. `mark` colours a ribbon along the top edge. */
export const CardFace = memo(function CardFace({ card, mark }: { card: Card; mark?: string }) {
  const { t } = useTranslation()
  const label = t(`cards.index.${card.rank}`)
  const court = COURT[card.rank]
  const big = card.rank === 'A'
  return (
    <svg viewBox="0 0 100 150" className="card-svg" role="img" aria-label={t('cards.name', { suit: t(`suits.${card.suit}`), rank: t(`cards.rank.${card.rank}`) })}>
      <rect x=".5" y=".5" width="99" height="149" rx="7" fill="var(--paper)" stroke="var(--ink)" strokeOpacity=".35" />
      {mark && (
        <>
          <path d="M1 7.500A6.500 6.500 0 0 1 7.500 1H92.500A6.500 6.500 0 0 1 99 7.500Z" fill={mark} />
          <path d="M1 7.500H99" stroke="var(--ink)" strokeWidth="1" />
        </>
      )}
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
        LAYOUT[card.rank]!.map(([x, y]) => (
          <g key={`${x}${y}`} transform={y > 75 ? `rotate(180 ${x} ${y})` : undefined}>
            <Pip suit={card.suit} x={x} y={y} size={big ? 46 : 19} />
          </g>
        ))
      )}
      <Corner card={card} label={label} />
      <g transform="rotate(180 50 75)">
        <Corner card={card} label={label} />
      </g>
    </svg>
  )
})

/** The common back: carved lines around a small sun, in the colour of the game. */
export const CardBack = memo(function CardBack() {
  return (
    <svg viewBox="0 0 100 150" className="card-svg" aria-hidden>
      <rect x=".5" y=".5" width="99" height="149" rx="7" fill="var(--paper)" stroke="var(--ink)" strokeOpacity=".35" />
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
    </svg>
  )
})

/** What a pressed card leaves behind on the table: outline, rank and suit in faint ink. */
export function Imprint({ card }: { card: Card }) {
  const { t } = useTranslation()
  return (
    <svg viewBox="0 0 100 150" className="card-svg" aria-hidden>
      <rect x="2" y="2" width="96" height="146" rx="7" fill="none" stroke="var(--deep)" strokeWidth="2.500" strokeDasharray="38 5 14 3 60 4" />
      <text x="50" y="68" textAnchor="middle" className="card-index" style={{ fontSize: 52 }} fill="var(--deep)">
        {t(`cards.index.${card.rank}`)}
      </text>
      <Pip suit={card.suit} x={50} y={100} size={40} color="var(--deep)" nick="var(--block)" />
    </svg>
  )
}
