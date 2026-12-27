import { suitColor } from '../ink'
import { isCourt } from '../shapes'
import { Label, Sign, type FaceProps } from './parts'

/** Quiet: a letter, a sign, and room. */
const QUIET_PAPER = '#fbfbf8'

export function QuietFace({ card: { suit, rank }, label }: FaceProps) {
  return (
    <>
      {isCourt(rank) && <rect x="5" y="5" width="90" height="140" rx="3.500" fill="none" stroke={suitColor(suit)} strokeWidth=".9" />}
      <Label text={label} x={9} y={39} size={37} fill={suitColor(suit)} fit={27} anchor="start" />
      <Sign suit={suit} x={19.5} y={58} size={19} />
      {rank === 'A' ? <Sign suit={suit} x={62} y={104} size={50} /> : <Sign suit={suit} x={79} y={129} size={19} />}
    </>
  )
}

export function QuietBack() {
  return (
    <>
      <rect x="5" y="5" width="90" height="140" rx="3.500" fill="var(--block)" />
      <circle cx="50" cy="75" r="9" fill="none" stroke={QUIET_PAPER} strokeWidth="1.600" />
    </>
  )
}
