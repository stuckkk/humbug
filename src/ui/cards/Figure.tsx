export type FigureKind = 'king' | 'queen' | 'jack' | 'fool'

export interface Inks {
  line: string
  /** Second colour of the print. */
  tone: string
  paper: string
}

/** Garment patterns, one for each suit, so the four figures of a rank differ. */
function Garment({ pattern, inks, dark }: { pattern: number; inks: Inks; dark: boolean }) {
  const base = dark ? inks.line : inks.tone
  const cut = inks.paper
  const trim = dark ? inks.tone : inks.line
  return (
    <g>
      <path d="M-31 1V-12C-29-20-18-25-8-27H8C18-25 29-20 31-12V1Z" fill={base} stroke={inks.line} strokeWidth="1.2" />
      {pattern === 0 && (
        <g stroke={cut} strokeWidth="1.3" strokeLinecap="round">
          {[-26, -21, -16, 16, 21, 26].map(x => (
            <path key={x} d={`M${x} 0V${-13 - (26 - Math.abs(x)) * 0.55}`} />
          ))}
        </g>
      )}
      {pattern === 1 && (
        <g fill="none" stroke={cut} strokeWidth="1.2" strokeLinejoin="round">
          {[-21, 21].map(x => [-3, -9, -15].map(y => <path key={`${x}${y}`} d={`M${x - 7} ${y}l3.500-4l3.500 4l3.500-4l3.500 4`} />))}
        </g>
      )}
      {pattern === 2 && (
        <g fill={cut}>
          {[-26, -20, -14, 14, 20, 26].map((x, i) => [-3, -10].map(y => <path key={`${x}${y}`} d={`M${x} ${y - 2.400 - (i % 2) * 3}l2 2.400l-2 2.400l-2-2.400Z`} />))}
        </g>
      )}
      {pattern === 3 && (
        <g fill="none" stroke={cut} strokeWidth="1.2" strokeLinecap="round">
          {[-20, 20].map(x => [-1, -7, -13].map(y => <path key={`${x}${y}`} d={`M${x - 8} ${y - 1}q4 3.500 8 0q4 3.500 8 0`} />))}
        </g>
      )}
      {/* Front panel with buttons */}
      <path d="M-8-26L-5.500 1H5.500L8-26Z" fill={trim} stroke={inks.line} strokeWidth="1" />
      {[-16, -10, -4].map(y => (
        <circle key={y} cy={y} r="1.500" fill={cut} />
      ))}
    </g>
  )
}

function Face({ inks, smile = false, beard = false }: { inks: Inks; smile?: boolean; beard?: boolean }) {
  return (
    <g>
      <path d="M-8.500-43C-9-53 9-53 8.500-43C8.500-34 4.500-27.500 0-26.500C-4.500-27.500-8.500-34-8.500-43Z" fill={inks.paper} stroke={inks.line} strokeWidth="1.200" />
      <g fill="none" stroke={inks.line} strokeLinecap="round">
        <path d="M-6.400-43.600q2.200-2 4.800-.5M1.600-44.100q2.600-1.500 4.800 .5" strokeWidth="1.200" />
        <path d="M-.6-42.500L-1.900-37.200L.8-36.800" strokeWidth="1" strokeLinejoin="round" />
        {/* Shaded cheek: gouge strokes */}
        <path d="M8-40.500L5.200-39.700M7.600-38L4.800-37.200M6.900-35.600L4.200-34.800M5.900-33.300L3.600-32.600" strokeWidth=".8" />
        {smile ? (
          <path d="M-4.600-33.800Q0-29.200 4.600-33.800M-4.600-33.800L-5.600-34.800M4.600-33.800L5.400-34.600" strokeWidth="1.200" />
        ) : (
          !beard && <path d="M-2.600-32.800Q0-31.400 2.600-32.800M-1-30.800H1" strokeWidth="1.100" />
        )}
      </g>
      <ellipse cx="-3.900" cy="-41" rx="1.500" ry="1.100" fill={inks.line} />
      <ellipse cx="3.900" cy="-41" rx="1.500" ry="1.100" fill={inks.line} />
    </g>
  )
}

/** Head and headgear only; also used for the two-headed poster. */
export function Head({ kind, inks }: { kind: FigureKind; inks: Inks }) {
  const { line, tone, paper } = inks
  switch (kind) {
    case 'queen':
      return (
        <g>
          <path d="M0-55C-15-55-18-41-16-22C-11-20-8-25-7-29H7C8-25 11-20 16-22C18-41 15-55 0-55Z" fill={line} />
          <g fill="none" stroke={paper} strokeWidth=".9" strokeLinecap="round">
            <path d="M-11-48C-14.500-42-14.500-33-13.200-25M-9.600-45C-11.800-39-11.400-32-10.400-27M11-48C14.500-42 14.500-33 13.200-25M9.600-45C11.800-39 11.400-32 10.400-27" />
          </g>
          <Face inks={inks} />
          <path d="M-11.500-50.500L-14-62L-6.500-56.500L0-66L6.500-56.500L14-62L11.500-50.500Q0-54 -11.500-50.500Z" fill={tone} stroke={line} strokeWidth="1.200" strokeLinejoin="round" />
          <path d="M-9.500-53.500Q0-56.800 9.500-53.500" fill="none" stroke={paper} strokeWidth="1" />
          {[-14, 0, 14].map(x => (
            <circle key={x} cx={x} cy={x ? -62.500 : -66.500} r="1.700" fill={paper} stroke={line} strokeWidth=".9" />
          ))}
        </g>
      )
    case 'king':
      return (
        <g>
          <path d="M0-54C-13-54-14-42-13.500-31C-11-29-9-32-8-36H8C9-32 11-29 13.500-31C14-42 13-54 0-54Z" fill={line} />
          <path d="M-11.500-46C-12.300-41-12.200-37-11.600-33.500M11.500-46C12.300-41 12.200-37 11.600-33.500" fill="none" stroke={paper} strokeWidth=".9" strokeLinecap="round" />
          <Face inks={inks} beard />
          <path d="M-9-38C-10-24-5-15 0-13C5-15 10-24 9-38C7-35.500 4-34.800 0-34.800C-4-34.800-7-35.500-9-38Z" fill={line} />
          <g fill="none" stroke={paper} strokeWidth=".9" strokeLinecap="round">
            <path d="M-2.500-31.800Q0-30.600 2.500-31.800M-6-32C-6-26-4.400-21-2.400-18M6-32C6-26 4.400-21 2.400-18M-3-28C-3-24-1.600-20.500 0-18M3-28C3-24 1.600-20.500 0-18" />
          </g>
          <path d="M-12-50L-13-62L-7-57.500L-4-63L0-58L4-63L7-57.500L13-62L12-50Q0-53.500-12-50Z" fill={tone} stroke={line} strokeWidth="1.200" strokeLinejoin="round" />
          <path d="M-10-53Q0-56 10-53" fill="none" stroke={paper} strokeWidth="1.100" />
          <path d="M0-69V-60M-2.800-66H2.800" stroke={line} strokeWidth="1.600" />
        </g>
      )
    case 'jack':
      return (
        <g>
          <path d="M0-54C-13-54-14-42-13-30.500C-10-28.500-8.500-31-8-35H8C8.500-31 10-28.500 13-30.500C14-42 13-54 0-54Z" fill={tone} stroke={line} strokeWidth="1.100" />
          <path d="M-10.800-45V-33.500M10.800-45V-33.500" fill="none" stroke={line} strokeWidth=".9" strokeLinecap="round" />
          <Face inks={inks} />
          {/* Feather */}
          <path d="M-8-55C-16-58-25-66-27-56C-28-50-18-48-8-53Z" fill={paper} stroke={line} strokeWidth="1.100" />
          <path d="M-9-54C-16-54-21-57-25-57M-14-54.600L-17-60M-18-55.500L-21.500-60.500M-14.500-54.300L-17-50.500M-18.500-55.300L-21.500-51.500" fill="none" stroke={line} strokeWidth=".8" strokeLinecap="round" />
          <path d="M-13.500-47.500C-17-56-8-64 3-63C15-62 18-54 13.500-47.500C5-51.500-5-51.500-13.500-47.500Z" fill={line} />
          <path d="M-9-55C-5-58.800 2-59.600 8-57.500" fill="none" stroke={paper} strokeWidth="1" strokeLinecap="round" />
        </g>
      )
    case 'fool':
      return (
        <g>
          <path d="M-9-40C-12-46-12-52-8-55H8C12-52 12-46 9-40Z" fill={line} />
          <Face inks={inks} smile />
          <path d="M-10-45.500C-13-48-21-52-27-40C-32-55-20-68-7-60Z" fill={tone} stroke={line} strokeWidth="1.200" strokeLinejoin="round" />
          <path d="M10-45.500C13-48 21-52 27-40C32-55 20-68 7-60Z" fill={line} stroke={line} strokeWidth="1.200" strokeLinejoin="round" />
          <path d="M-10-46C-12-58-6-66 1-75C6-67 12-58 10-46C4-50-4-50-10-46Z" fill={paper} stroke={line} strokeWidth="1.200" strokeLinejoin="round" />
          <path d="M-4-50C-4-58-1-64 1-69M4-50C5-57 4-62 2.500-67" fill="none" stroke={line} strokeWidth=".9" strokeLinecap="round" />
          <g fill="none" strokeLinecap="round" strokeWidth=".9">
            <path d="M-24-46C-23-52-18-57-12-57M-20-46C-18-50-15-52-12-52" stroke={line} />
            <path d="M24-46C23-52 18-57 12-57M20-46C18-50 15-52 12-52" stroke={paper} />
          </g>
          {[
            [-27, -37.500],
            [27, -37.500],
            [1, -77],
          ].map(([x, y]) => (
            <g key={x}>
              <circle cx={x} cy={y} r="2.900" fill={paper} stroke={line} strokeWidth="1.100" />
              <path d={`M${x - 1.600} ${y + 0.600}H${x + 1.600}`} stroke={line} strokeWidth=".9" />
            </g>
          ))}
        </g>
      )
  }
}

/** Collar between head and garment. */
function Collar({ kind, inks }: { kind: FigureKind; inks: Inks }) {
  if (kind === 'king') return null
  const points = kind === 'fool' ? 'M-17-25L-13-15L-8-23L-4-13L0-22L4-13L8-23L13-15L17-25Q0-31-17-25Z' : 'M-13-26Q-12-20-8-22Q-6-17.500-2.800-20.500Q0-17 2.800-20.500Q6-17.500 8-22Q12-20 13-26Q0-31-13-26Z'
  return <path d={points} fill={inks.paper} stroke={inks.line} strokeWidth="1.100" strokeLinejoin="round" />
}

/** A half figure standing on y = 0, about 62 wide and 66 high, centred on x = 0. */
export function Figure({ kind, pattern = 0, inks, dark = false }: { kind: FigureKind; pattern?: number; inks: Inks; dark?: boolean }) {
  return (
    <g>
      <Garment pattern={pattern} inks={inks} dark={dark} />
      <Collar kind={kind} inks={inks} />
      <Head kind={kind} inks={inks} />
    </g>
  )
}
