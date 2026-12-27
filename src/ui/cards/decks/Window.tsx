import { isRed, suitColor } from '../ink'
import { isCourt, SHAPE } from '../shapes'
import { Label, Pips, Sign, Twice, type FaceProps } from './parts'
import { cardPicture, picture } from './pictures'

/** The lead between the panes, also the paper of this deck. */
export const WINDOW_LEAD = '#1a1e23'
const RUBY = ['#e2503f', '#c01f2c']
const SAPPHIRE = ['#2f66a8', '#17375f']

/** Window: leaded glass. Courts and aces are finished pictures; the signs of the others are set into a plain window. */
export function WindowFace({ card, label }: FaceProps) {
  const { suit, rank } = card
  const whole = isCourt(rank) || rank === 'A'
  const [light, deep] = isRed(suit) ? RUBY : SAPPHIRE
  return (
    <>
      <image href={whole ? cardPicture('window', card) : picture(`window-${suit}`)} width="100" height="150" />
      {!whole && (
        <Pips
          rank={rank}
          draw={() => (
            <g transform="scale(.82)">
              <path d={SHAPE[suit]} fill={light} stroke={WINDOW_LEAD} strokeWidth="2.400" strokeLinejoin="round" />
              <path d={SHAPE[suit]} transform="scale(.68)" fill={deep} opacity=".75" />
            </g>
          )}
        />
      )}
      <Twice>
        <Label text={label} x={13.8} y={label === 'J' ? 23 : 25} size={label.length > 1 ? 26 : label === 'J' ? 25 : 29} fill={suitColor(suit)} fit={17.5} font="var(--font-display)" weight={700} />
        <Sign suit={suit} x={13.8} y={34.7} size={12} />
      </Twice>
    </>
  )
}

/** The glass is only tinted lighter and darker, so the colour of the game shines through. */
export function WindowBack() {
  return (
    <>
      <rect x="1" y="1" width="98" height="148" rx="6.500" fill="var(--block)" />
      <image href={picture('window-back')} width="100" height="150" />
    </>
  )
}
