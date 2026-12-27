import type { Suit } from '../../../core/cards'
import { isCourt } from '../shapes'
import { inkColor } from './inkColors'
import { INK_LETTER } from './inkLetters'
import { Pips, Twice, type FaceProps } from './parts'
import { cardPicture, picture } from './pictures'

/** A painted sign around the origin; its picture leaves a little room for the ragged edge. */
const InkSign = ({ suit, size }: { suit: Suit; size: number }) => <image href={picture(`ink-${suit}`)} x={-size * 0.6} y={-size * 0.6} width={size * 1.2} height={size * 1.2} />

/** Ink: mirrored courts in loose black brush lines. */
export function InkFace({ card, label }: FaceProps) {
  const { suit, rank } = card
  return (
    <>
      {isCourt(rank) || rank === 'A' ? (
        <image href={cardPicture('ink', card)} width="100" height="150" />
      ) : (
        <Pips
          rank={rank}
          draw={i => (
            <g transform={`rotate(${((i * 37) % 9) - 4})`}>
              <InkSign suit={suit} size={18} />
            </g>
          )}
        />
      )}
      <Twice>
        <path d={INK_LETTER[label]} transform="translate(13 21)" fill={inkColor(suit)} />
        <g transform="translate(13 34)">
          <InkSign suit={suit} size={12.5} />
        </g>
      </Twice>
    </>
  )
}

export function InkBack() {
  return (
    <>
      <rect x="5" y="5" width="90" height="140" rx="3.500" fill="var(--block)" />
      <image href={picture('ink-back')} width="100" height="150" />
    </>
  )
}
