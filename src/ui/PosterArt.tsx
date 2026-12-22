import type { GameId } from '../core/ids'
import { Figure, Head, type Inks } from './cards/Figure'
import { Pip } from './cards/Pip'

const inks: Inks = { line: 'var(--ink)', tone: 'var(--spot)', paper: 'var(--paper)' }

/** Rays carved into the block behind the figure, in rings that run off the edge of the print. */
function Rays() {
  const count = 21
  return (
    <g stroke="var(--lift)" strokeLinecap="round">
      {[40, 64, 96].flatMap((from, ring) =>
        Array.from({ length: count }, (_, i) => {
          const a = Math.PI + ((i + 0.5) / count) * Math.PI
          const thin = (i + ring) % 2 === 1
          const to = from + (ring + 2) * (thin ? 6 : 9)
          const [x, y] = [Math.cos(a), Math.sin(a)]
          return <path key={`${ring}-${i}`} d={`M${x * from} ${-34 + y * from}L${x * to} ${-34 + y * to}`} strokeWidth={(thin ? 1.2 : 2.4) * (1 + ring * 0.3)} />
        }),
      )}
    </g>
  )
}

/** The woodcut of each game: the two-headed queen, the jack with the skat, the fool. */
export function PosterArt({ game, className, place }: { game: GameId; className?: string; /** Within another drawing. */ place?: { x: number; y: number; width: number; height: number } }) {
  return (
    <svg viewBox="-60 -92 120 94" className={className} {...place} aria-hidden preserveAspectRatio="xMidYMax meet" overflow="visible">
      <Rays />
      {game === 'doppelkopf' && (
        <g>
          <Figure kind="queen" pattern={2} inks={inks} dark />
          <path d="M-20-24H20V-70H-20Z" fill="var(--block)" />
          <path d="M-18-24C-12-30 12-30 18-24L12-14L6-20L0-13L-6-20L-12-14Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.100" strokeLinejoin="round" />
          <g transform="translate(-13 1) rotate(-13 0 -26)">
            <Head kind="queen" inks={inks} />
          </g>
          <g transform="translate(13 1) rotate(13 0 -26) scale(-1 1)">
            <Head kind="queen" inks={inks} />
          </g>
        </g>
      )}
      {game === 'skat' && (
        <g>
          <Figure kind="jack" pattern={1} inks={inks} dark />
          {[-1, 1].map(s => (
            <g key={s} transform={`translate(${26 + s * 5} -17) rotate(${s * 11})`}>
              <rect x="-9" y="-14" width="18" height="27" rx="1.800" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.100" />
              <rect x="-6.500" y="-11.500" width="13" height="22" rx=".8" fill="var(--spot)" stroke="var(--ink)" strokeWidth=".7" />
              <path d="M-6.500-4L6.500 3M-6.500 3L6.500-4" stroke="var(--ink)" strokeWidth=".8" />
            </g>
          ))}
        </g>
      )}
      {game === 'durak' && (
        <g>
          <Figure kind="fool" pattern={2} inks={inks} />
          <g transform="translate(-31 -13) rotate(-14)">
            <rect x="-10" y="-15" width="20" height="30" rx="2" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.100" />
            <Pip suit="hearts" x={0} y={0} size={13} />
          </g>
        </g>
      )}
    </svg>
  )
}
