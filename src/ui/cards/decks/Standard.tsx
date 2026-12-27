import { isRed } from '../ink'
import { isCourt } from '../shapes'
import { Twice, type FaceProps } from './parts'
import { courtPicture, picture } from './pictures'
import { COURT_BOX, STANDARD_LAYOUT, STANDARD_LETTER, STANDARD_SIGN } from './standardShapes'

/** The deck everybody knows: Adrian Kennard's cards with larger corners, so that a phone hand stays readable. */
export function StandardFace({ card, label }: FaceProps) {
  const { suit, rank } = card
  const color = isRed(suit) ? '#f00' : '#000'
  return (
    <>
      {isCourt(rank) ? (
        <image href={courtPicture('standard', card)} {...COURT_BOX} />
      ) : (
        STANDARD_LAYOUT[rank]!.map(([x, y]) => <path key={`${x} ${y}`} d={STANDARD_SIGN[suit]} transform={`translate(${x} ${y})${y > 75 ? ' rotate(180)' : ''} scale(.0205)`} fill={color} />)
      )}
      <Twice>
        <path d={STANDARD_LETTER[label]} transform="translate(11.250 15.700) scale(.021)" fill="none" stroke={color} strokeWidth="80" strokeLinecap="square" strokeMiterlimit="1.5" />
        <path d={STANDARD_SIGN[suit]} transform="translate(11.250 33.500) scale(.01216)" fill={color} />
      </Twice>
    </>
  )
}

/** The scrollwork is white with holes, so the colour of the game shows through. */
export function StandardBack() {
  return (
    <>
      <rect x="5.500" y="7.500" width="89" height="135" fill="var(--block)" />
      <image href={picture('standard-back')} width="100" height="150" />
    </>
  )
}
