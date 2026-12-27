import { memo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Card } from '../../core/cards'
import { useSettings, type CardStyle } from '../../settings/clientSettings'
import { DECKS } from './decks'
import { Pip } from './Pip'

function Sheet({ paper, label, children }: { paper: string; label?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 100 150" className="card-svg" role={label && 'img'} aria-label={label} aria-hidden={!label || undefined}>
      <rect x=".5" y=".5" width="99" height="149" rx="7" fill={paper} stroke="var(--ink)" strokeOpacity=".35" />
      {children}
    </svg>
  )
}

/** A card as SVG (100×150), in the style each player chooses for themselves unless one is given. */
export const CardFace = memo(function CardFace({ card, style }: { card: Card; style?: CardStyle }) {
  const { t } = useTranslation()
  const { cardStyle } = useSettings()
  const deck = DECKS[style ?? cardStyle]
  return (
    <Sheet paper={deck.paper} label={t('cards.name', { suit: t(`suits.${card.suit}`), rank: t(`cards.rank.${card.rank}`) })}>
      <deck.Face card={card} label={t(`cards.index.${card.rank}`)} />
    </Sheet>
  )
})

/** The back of the same deck, in the colour of the game. */
export const CardBack = memo(function CardBack({ style }: { style?: CardStyle }) {
  const { cardStyle } = useSettings()
  const deck = DECKS[style ?? cardStyle]
  return (
    <Sheet paper={deck.paper}>
      <deck.Back />
    </Sheet>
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
