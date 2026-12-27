import type { Rank, Suit } from '../../../core/cards'
import { isRed, suitColor } from '../ink'
import { isCourt } from '../shapes'
import { Label, Pips, Sign, Twice, type FaceProps } from './parts'

/** Club: the deck in every pub, with frames and mirrored courts. */
const CLUB_PAPER = '#fffdf6'
const INK = 'var(--ink)'
const RED = 'var(--red)'
const f = (n: number) => +n.toFixed(2)
const BLUE = '#27507f', GOLD = '#e0ab2e', SKIN = '#f7e6d5'
const SERIF = "Georgia,'Times New Roman','Liberation Serif',serif"
function ClubHalf({ suit, rank }: { suit: Suit; rank: Rank }) {
  const [main, side] = isRed(suit) ? [RED, BLUE] : [BLUE, RED]
  const hair = { clubs: '#3a2b25', spades: '#16202a', hearts: '#b9772d', diamonds: '#8a4b2a' }[suit]
  const o = { stroke: INK, strokeWidth: 0.8, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  return (
    <g {...o}>
      {rank === 'K' && <><path d="M19-62H22V-18H19Z" fill="#cfd9e2" /><path d="M14.500-20H26V-17H14.500Z" fill={GOLD} /></>}
      {rank === 'J' && <><path d="M20-60V0" stroke={INK} strokeWidth="2.600" /><path d="M20-60V0" stroke={GOLD} strokeWidth="1.300" /><path d="M20-61C26-58 26-48 21-45L20-50C17-52 17-57 20-61Z" fill="#cfd9e2" /></>}
      {rank === 'Q' && <path d="M-10-46C-18-40-17-26-13-18H13C17-26 18-40 10-46Z" fill={hair} />}
      {rank === 'K' && <path d="M-10-46C-14-40-13-32-9-28H9C13-32 14-40 10-46Z" fill={hair} />}
      {rank === 'J' && <path d="M-9-47C-15-42-14-33-13-30C-10-28-8-30-7-32H7C8-30 10-28 13-30C14-33 15-42 9-47Z" fill={hair} />}
      <path d="M-26 0V-9C-22-19-12-21-6-22H6C12-21 22-19 26-9V0Z" fill={main} />
      <path d="M-26-9C-20-12-17-6-16 0H-26ZM26-9C20-12 17-6 16 0H26Z" fill={side} />
      <path d="M-22-9L-20-2M22-9L20-2" stroke={GOLD} strokeWidth="1.200" />
      <path d="M-5-23H5L4 0H-4Z" fill={GOLD} />
      {[-15, -9, -3].map(y => <path key={y} d={`M0 ${y - 2}L2 ${y}L0 ${y + 2}L-2 ${y}Z`} fill={side} strokeWidth=".5" />)}
      <path d="M-11-5L-8-9L-11-13L-14-9ZM11-5L14-9L11-13L8-9Z" fill={GOLD} strokeWidth=".5" />
      <path d="M-4-30H4V-23H-4Z" fill={SKIN} />
      <path d="M-13-22C-8-26-5-24 0-19C5-24 8-26 13-22C10-16 4-15 0-13C-4-15-10-16-13-22Z" fill="#fff" />
      {rank === 'K' && <path d="M-8-20V-18.500M-4-18V-16.500M4-18V-16.500M8-20V-18.500" strokeWidth="1.200" />}
      <path d="M-7.500-46C-8.500-36-6-28.500 0-27C6-28.500 8.500-36 7.500-46Z" fill={SKIN} />
      {rank === 'K' && <path d="M-8-38C-8-28-5-19 0-17C5-19 8-28 8-38C6-34 3-34.500 0-34.500C-3-34.500-6-34-8-38Z" fill={hair} />}
      {rank === 'Q' && <path d="M-8-47H8C8-42 4-44 0-46C-4-44-8-42-8-47Z" fill={hair} />}
      {rank === 'J' && <path d="M-8-47H8L7-43H-7Z" fill={hair} />}
      <path d="M-5.300-42.300C-4.300-43.300-2.800-43.200-2-42.500M5.300-42.300C4.300-43.300 2.800-43.200 2-42.500M.3-41.500C-.2-39.500-1.200-38-.8-37.300C-.4-36.800 .5-36.900 1-37.100" fill="none" strokeWidth=".7" />
      <circle cx="-3.500" cy="-40.500" r=".75" fill={INK} stroke="none" /><circle cx="3.500" cy="-40.500" r=".75" fill={INK} stroke="none" />
      <path d="M-2-32.800C-1-33.500-.4-33.400 0-33C.4-33.400 1-33.500 2-32.800C1-31.600-1-31.600-2-32.800Z" fill={RED} stroke="none" />
      {rank === 'K' && <path d="M-9-46L-11-57L-5.500-52L0-61L5.500-52L11-57L9-46Z" fill={GOLD} />}
      {rank === 'Q' && <path d="M-9-46C-10-50-12-53-11-55C-8-55-6-53-5-51C-4-54-2-57 0-59C2-57 4-54 5-51C6-53 8-55 11-55C12-53 10-50 9-46Z" fill={GOLD} />}
      {rank !== 'J' && <><path d="M-9.300-48.500H9.300V-45.500H-9.300Z" fill={side} /><circle cy="-47" r="1.100" fill={GOLD} strokeWidth=".5" /></>}
      {rank === 'J' && <><path d="M-11-47C-13-55-4-58 3-57C10-56 13-52 11-47Z" fill={side} /><path d="M-11.500-48.500H11.500V-45.500H-11.500Z" fill={GOLD} /><path d="M6-55C10-62 16-60 17-55C13-56 10-54 8-50Z" fill="#fff" /></>}
      {rank === 'Q' && <><path d="M19-34C20-26 17-20 14-14" fill="none" strokeWidth="1.200" /><g fill={side}>{[0, 72, 144, 216, 288].map(a => <circle key={a} cx={f(19 + 3.4 * Math.sin((a * Math.PI) / 180))} cy={f(-37 - 3.4 * Math.cos((a * Math.PI) / 180))} r="2.500" strokeWidth=".5" />)}</g><circle cx="19" cy="-37" r="1.900" fill={GOLD} strokeWidth=".5" /></>}
      {rank !== 'J' ? <path d="M12-15C13-19 18-20 20-17C21-14 18-12 14-12Z" fill={SKIN} /> : <path d="M15-16C16-19 22-19 23-16C23-13 18-12 15-13Z" fill={SKIN} />}
    </g>
  )
}

export function ClubFace({ card: { suit, rank }, label }: FaceProps) {
  return (
    <>
      {isCourt(rank) ? (
        <>
          {[0, 180].map(turn => (
            <g key={turn} transform={`rotate(${turn} 50 75) translate(50 75)`}>
              <ClubHalf suit={suit} rank={rank} />
              <Sign suit={suit} x={-18.5} y={-54} size={11} />
            </g>
          ))}
          <path d="M24 75H76" stroke={INK} strokeWidth=".9" />
          <rect x="24" y="11" width="52" height="128" fill="none" stroke={BLUE} strokeWidth="1.100" />
        </>
      ) : rank === 'A' ? (
        <>
          <Sign suit={suit} x={50} y={75} size={suit === 'spades' ? 60 : 40} />
          {suit === 'spades' && (
            <>
              <Sign suit={suit} x={50} y={75} size={46} line={1} color={CLUB_PAPER} />
              <Sign suit={suit} x={50} y={75} size={16} color={CLUB_PAPER} />
            </>
          )}
        </>
      ) : (
        <Pips rank={rank} draw={() => <Sign suit={suit} x={0} y={0} size={20} />} />
      )}
      <Twice>
        <Label text={label} x={12.5} y={24} size={23} fill={suitColor(suit)} fit={18} font={SERIF} weight={700} />
        <Sign suit={suit} x={12.5} y={35.5} size={13} />
      </Twice>
    </>
  )
}

const LATTICE = Array.from({ length: 27 }, (_, i) => `M${i * 8 - 130} 0L${i * 8} 130M${i * 8} 0L${i * 8 - 130} 130`).join('')

export function ClubBack() {
  return (
    <>
      <rect x="6" y="6" width="88" height="138" rx="3" fill="var(--block)" />
      <svg x="10" y="10" width="80" height="130" viewBox="0 0 80 130">
        <path d={LATTICE} stroke={CLUB_PAPER} strokeWidth="1.100" />
        <rect x=".5" y=".5" width="79" height="129" fill="none" stroke={CLUB_PAPER} strokeWidth="1.600" />
      </svg>
    </>
  )
}
