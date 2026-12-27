/** The courts of the Brush deck as ink-wash scenes: a warlord, a lady with a parasol, a wanderer in the grass. Drawn once by cardPictures.tsx. */
import type { Rank, Suit } from '../src/core/cards'
import { Paint } from '../src/ui/cards/decks/Paint'
import { BRUSH_PAPER, rnd, type Stroke } from '../src/ui/cards/decks/strokes'
import { isRed } from '../src/ui/cards/ink'
import { SHAPE } from '../src/ui/cards/shapes'

const INKS = '#15181c', BLOOD = '#c02a1e', SKIN = '#f3e6d2'
const f = (n: number) => +n.toFixed(1)
const Filters = () => (
  <defs>
    <filter id="sumi" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".18" numOctaves="3" seed="4" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" /></filter>
    <filter id="dry" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05 .5" numOctaves="3" seed="9" result="n" /><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 5.6" result="m" /><feComposite in="SourceGraphic" in2="m" operator="in" result="c" /><feDisplacementMap in="c" in2="n" scale="3.4" xChannelSelector="R" yChannelSelector="G" /></filter>
    <filter id="wash" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="4" seed="2" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="15" xChannelSelector="R" yChannelSelector="G" result="d" /><feGaussianBlur in="d" stdDeviation="1.1" result="b" /><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.6 -.5" result="m" /><feComposite in="b" in2="m" operator="in" /></filter>
    <clipPath id="sheet"><rect x="1" y="1" width="98" height="148" rx="6.5" /></clipPath>
  </defs>
)
const Fill = ({ d, c = INKS, o }: { d: string; c?: string; o?: number }) => <path d={d} fill={c} opacity={o} />
const S = ({ list, seed }: { list: Stroke[]; seed: number }) => <>{list.map((s, i) => <Paint key={i} s={s} color={INKS} paper={BRUSH_PAPER} seed={seed + i} />)}</>
/** Drops flung from the brush. */
function Splash({ x, y, r, n, c, seed }: { x: number; y: number; r: number; n: number; c: string; seed: number }) {
  const q = rnd(seed * 31 + 5)
  return <g fill={c}>{Array.from({ length: n }, (_, i) => { const a = q() * 6.28, d = r * (0.3 + q() ** 0.6), s = 0.25 + q() ** 5 * 1.9; return <ellipse key={i} cx={f(x + Math.cos(a) * d)} cy={f(y + Math.sin(a) * d)} rx={f(s)} ry={f(s * (0.7 + q() * 0.6))} /> })}</g>
}
/** Pampas grass, all bent by the same wind. */
function Grass({ seed, n = 26, y = 150, tall = 34, c = INKS, o = 1, plumes = 5 }: { seed: number; n?: number; y?: number; tall?: number; c?: string; o?: number; plumes?: number }) {
  const q = rnd(seed * 17 + 3)
  return <g opacity={o} strokeLinecap="round" fill="none" stroke={c}>{Array.from({ length: n }, (_, i) => {
    const x = -4 + (i / n) * 104 + q() * 4, h = tall * (0.45 + q() * 0.6), b = h * (0.35 + q() * 0.25), ex = x + b, ey = y - h
    return <g key={i}><path d={`M${f(x)} ${y}Q${f(x + b * 0.15)} ${f(y - h * 0.7)} ${f(ex)} ${f(ey)}`} strokeWidth={f(0.5 + q() * 0.9)} />{i % Math.round(n / plumes) === 2 && Array.from({ length: 9 }, (_, k) => <path key={k} d={`M${f(ex - k * 0.7)} ${f(ey + k * 1.1)}q${f(3 + q() * 3)} ${f(-1.5 + q() * 1.5)} ${f(6 + q() * 4)} ${f(1.5 + q() * 2.5)}`} strokeWidth=".5" />)}</g>
  })}</g>
}
/** Each suit has its own weather. */
function Air({ suit, seed }: { suit: Suit; seed: number }) {
  const q = rnd(seed * 13 + 1)
  if (suit === 'hearts') return <g fill={BLOOD}>{Array.from({ length: 15 }, (_, i) => <path key={i} transform={`translate(${f(24 + q() * 72)} ${f(12 + q() * 125)}) rotate(${f(q() * 360)}) scale(${f(0.5 + q() * 0.7)})`} d="M0-3.200L.9-1.200L3-1.700L1.700 .2L2.600 2.200L.4 1.500L0 3.600L-.4 1.500L-2.600 2.200L-1.700 .2L-3-1.700L-.9-1.200Z" />)}</g>
  if (suit === 'spades') return <g stroke={INKS} strokeLinecap="round" opacity=".5">{Array.from({ length: 34 }, (_, i) => { const x = 22 + q() * 84, y = q() * 140, l = 6 + q() * 13; return <path key={i} d={`M${f(x)} ${f(y)}l${f(-l * 0.32)} ${f(l)}`} strokeWidth={f(0.25 + q() * 0.4)} /> })}</g>
  if (suit === 'diamonds') return <g fill="none" stroke={INKS} strokeLinecap="round">{[[84, 14, 1], [92, 20, 0.7], [77, 21, 0.75], [88, 27, 0.55]].map(([x, y, k]) => <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M-5-1.500C-3-3-1-1.500 0 .6C1.200-1.800 3.200-3 5.500-1.800" strokeWidth="1.300" />)}</g>
  return <g><S seed={seed} list={[{ p: [[101, 8], [88, 13], [76, 12], [66, 17]], w: 2.4, tail: 0.2, dry: 0.6 }, { p: [[90, 13], [84, 21], [77, 24]], w: 1.4, tail: 0.2 }]} />{[[87, 9], [76, 9], [68, 15], [78, 22], [94, 17]].map(([x, y], i) => <g key={i} stroke={INKS} strokeWidth=".7" strokeLinecap="round">{Array.from({ length: 13 }, (_, k) => { const a = Math.PI + (k / 12) * Math.PI; return <path key={k} d={`M${x} ${y}l${f(Math.cos(a) * 6.5)} ${f(Math.sin(a) * 4.2)}`} /> })}</g>)}</g>
}
function Ground({ suit, seed, sun: [x, y, r] }: { suit: Suit; seed: number; sun: [number, number, number] }) {
  const red = isRed(suit)
  return (
    <>
      <g filter="url(#wash)">
        <Fill d="M0 92C20 80 34 96 52 84C70 74 84 88 102 78V152H-2Z" c="#6c7780" o={0.3} />
        {suit === 'diamonds' && <Fill d="M8 98L34 62L44 74L62 48L84 82L104 70V110H0Z" c="#59646e" o={0.42} />}
        {suit === 'spades' && <Fill d="M36-6C40 6 46 15 56 20C66 29 74 20 84 32C92 41 98 35 108 40V-6Z" c="#3f4850" o={0.5} />}
      </g>
      <g filter="url(#dry)"><circle cx={x} cy={y} r={r} fill={red ? BLOOD : '#59636c'} opacity={red ? 0.94 : 0.62} /></g>
      <Splash x={x} y={y} r={r + 9} n={red ? 26 : 16} c={red ? BLOOD : INKS} seed={seed} />
    </>
  )
}
const lines = (n: number, at: (i: number) => string, c = BRUSH_PAPER, w = 0.7) => <path d={Array.from({ length: n }, (_, i) => at(i)).join('')} stroke={c} strokeWidth={w} fill="none" strokeLinecap="round" />

function Warlord({ suit, seed }: { suit: Suit; seed: number }) {
  const red = isRed(suit), cloth = red ? BLOOD : '#2a3038', crest = red ? INKS : BLOOD
  return (
    <>
      <g filter="url(#sumi)">
        <path d="M89 26V150" stroke={INKS} strokeWidth="1.300" /><Fill d="M72 27C78 25 86 29 90 26V72C84 75 79 71 73 74Z" c={cloth} /><path d={SHAPE[suit]} transform="translate(81 49) scale(.62)" fill={BRUSH_PAPER} />
      </g>
      <g filter="url(#dry)"><Fill d="M22 152C20 128 24 110 40 100H80C96 108 102 126 101 152Z" c={cloth} /></g>
      <g filter="url(#sumi)">
        <Fill d="M40 152L44 98H74L80 152Z" />
        <Fill d="M43 92L20 104L15 137L37 141L45 116Z" /><Fill d="M75 92L97 104L103 137L82 141L73 116Z" />
        {lines(5, i => `M${f(21 - i * 1.1)} ${108 + i * 6.4}L${f(43 - i * 1.4)} ${f(104 + i * 7.6)}M${f(96 + i * 1.1)} ${108 + i * 6.4}L${f(75 + i * 1.4)} ${f(104 + i * 7.6)}`, red ? '#e9b7a5' : BLOOD, 0.8)}
        {lines(5, i => `M${f(47 - i * 0.8)} ${114 + i * 7}Q59 ${118 + i * 7} ${f(72 + i * 0.9)} ${114 + i * 7}`, BRUSH_PAPER, 0.6)}
        <path d="M47 100Q59 111 71 100" stroke={crest === INKS ? BLOOD : crest} strokeWidth="2.600" fill="none" /><path d="M59 107L56 122M59 107L63 121" stroke={crest === INKS ? BLOOD : crest} strokeWidth="1.400" />
        <Fill d="M45 58H73C75 76 70 92 59 97C48 92 43 76 45 58Z" c={SKIN} />
        <Fill d="M44 58H74V68C66 64 52 64 44 68Z" c="#39424a" o={0.6} />
        <Fill d="M41 56C34 66 26 74 21 84C28 89 38 90 46 87C43 78 44 68 46 60Z" /><Fill d="M77 56C84 66 92 74 97 84C90 89 80 90 72 87C75 78 74 68 72 60Z" />
        {lines(3, i => `M${32 - i * 4} ${f(70 + i * 5.5)}Q${38 - i * 2} ${f(76 + i * 4)} 44 ${f(74 + i * 4.500)}M${86 + i * 4} ${f(70 + i * 5.5)}Q${80 + i * 2} ${f(76 + i * 4)} 74 ${f(74 + i * 4.500)}`)}
        <Fill d="M41 60C40 42 49 33 59 33C69 33 78 42 77 60C66 54 52 54 41 60Z" /><Fill d="M38 61C48 53 70 53 80 61L78 65C68 59 50 59 40 65Z" />
        {lines(4, i => `M${f(47 + i * 2.3)} ${f(54 - i * 0.4)}Q${f(50 + i * 2)} 42 ${f(56 + i * 0.7)} 35M${f(71 - i * 2.3)} ${f(54 - i * 0.4)}Q${f(68 - i * 2)} 42 ${f(62 - i * 0.7)} 35`, '#8a949c', 0.35)}
        <Fill d="M59 52C43 49 33 31 38 8C42 27 50 37 59 39C68 37 76 27 80 8C85 31 75 49 59 52Z" c={crest} /><circle cx="59" cy="46" r="3" fill={BRUSH_PAPER} />
        <path d="M48 70L56 73M70 70L62 73" stroke={INKS} strokeWidth="2" strokeLinecap="round" /><path d="M50 75.500L55.500 76M68 75.500L62.500 76" stroke={INKS} strokeWidth="1.500" strokeLinecap="round" /><path d="M60 74L61 81L57.500 81.500" stroke={INKS} strokeWidth=".9" fill="none" />
      </g>
      <S seed={seed} list={[{ p: [[59, 84.5], [52, 85.5], [47, 92]], w: 3.4, tail: 0.1 }, { p: [[59, 84.5], [66, 85.5], [71, 92]], w: 3.4, tail: 0.1 }, { p: [[59, 90], [59, 98], [60, 107]], w: 5.5, tail: 0.1, dry: 1.2 }]} />
    </>
  )
}
function Lady({ suit, seed }: { suit: Suit; seed: number }) {
  const red = isRed(suit), cloth = red ? BLOOD : '#3a434c', shade = red ? BLOOD : INKS, sash = red ? INKS : BLOOD
  const rib = Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (1 + (i / 14)); return `M62 48L${f(62 + Math.cos(a) * 38)} ${f(48 + Math.sin(a) * 38)}` }).join('')
  return (
    <>
      <g filter="url(#sumi)"><path d="M62 10L79 118" stroke={INKS} strokeWidth="1.500" /></g>
      <g filter="url(#dry)"><Fill d="M22 50C22 24 40 9 62 9C86 9 102 26 102 50C96 45 91 45 87 50C82 45 76 45 72 50C67 45 58 45 54 50C49 45 42 45 38 50C33 45 27 45 22 50Z" c={shade} /></g>
      <g filter="url(#sumi)"><path d={rib} stroke={BRUSH_PAPER} strokeWidth=".6" opacity=".85" /></g>
      <S seed={seed} list={[
        { p: [[60, 48], [76, 58], [82, 78], [96, 90], [104, 88]], w: 13, dry: 2.4, tail: 0.05 }, { p: [[62, 60], [74, 78], [80, 98], [94, 110], [104, 107]], w: 10, dry: 2.4, tail: 0.05 }, { p: [[66, 56], [84, 72], [100, 74]], w: 5, dry: 1.4, tail: 0.05 }, { p: [[48, 58], [44, 76], [46, 94], [41, 106]], w: 7, dry: 1.6, tail: 0.05 },
      ]} />
      <g filter="url(#dry)"><Fill d="M52 100C38 106 28 122 20 152H96C94 130 86 110 70 100Z" c={cloth} /></g>
      <g filter="url(#sumi)">
        <Fill d="M54 90H66L67 104L60 112L52 104Z" c={SKIN} />
        <Fill d="M47 60C45 76 49 91 58 95C68 92 73 80 72 62C66 52 52 52 47 60Z" c={SKIN} />
        <Fill d="M45 68C42 50 50 41 60 41C72 41 78 52 75 72C73 78 72 80 71 84C71 72 69 66 66 60C60 64 52 65 47.500 64C46.500 66 46.500 70 46 74Z" />
        <path d="M49.500 69.500L55 68.500M61 68.500L66.500 69.500" stroke={INKS} strokeWidth=".9" strokeLinecap="round" /><path d="M50 74C52 75.500 54 75.500 55.800 74.500M61 74.500C63 75.500 65 75.500 67 74" stroke={INKS} strokeWidth="1.300" fill="none" strokeLinecap="round" /><path d="M58 74L57 81.500L59 82" stroke={INKS} strokeWidth=".7" fill="none" />
        <Fill d="M55.500 86.500C57 85.300 57.800 85.500 58.500 86C59.200 85.500 60 85.300 61.500 86.500C60 89 57 89 55.500 86.500Z" c={BLOOD} />
        <path d="M50 101L60 116L78 142" stroke={BRUSH_PAPER} strokeWidth="3.400" fill="none" /><path d="M69 101L60 116L48 130" stroke={BRUSH_PAPER} strokeWidth="3.400" fill="none" /><path d="M47 103L58 119M72 103L61 117" stroke={INKS} strokeWidth="1.400" fill="none" />
        <Fill d="M38 128C50 133 70 133 84 127L87 141C70 147 50 147 35 142Z" c={sash} /><path d="M37 135Q60 141 85 134" stroke={red ? BLOOD : BRUSH_PAPER} strokeWidth="1.100" fill="none" />
        <path d="M70 47L80 41M71 49L81 47" stroke={sash === INKS ? BRUSH_PAPER : BLOOD} strokeWidth="1.200" strokeLinecap="round" /><circle cx="81" cy="41" r="1.800" fill={sash === INKS ? BRUSH_PAPER : BLOOD} />
      </g>
    </>
  )
}
function Wanderer({ suit, seed }: { suit: Suit; seed: number }) {
  const red = isRed(suit), scarf = BLOOD
  return (
    <>
      <S seed={seed} list={[
        { p: [[62, 74], [80, 80], [92, 94], [104, 96]], w: 13, dry: 2.6, tail: 0.06, c: red ? INKS : '#2a3038' }, { p: [[62, 84], [78, 96], [92, 112], [103, 114]], w: 12, dry: 2.6, tail: 0.06 },
        { p: [[60, 68], [74, 64], [86, 70], [100, 62]], w: 5, dry: 1, tail: 0.1, c: scarf }, { p: [[60, 69], [76, 71], [88, 79], [101, 76]], w: 3.4, dry: 0.8, tail: 0.1, c: scarf },
      ]} />
      <g filter="url(#sumi)">
        <path d="M30 116L75 96" stroke={INKS} strokeWidth="2.300" strokeLinecap="round" /><path d="M66 97L70 104" stroke={scarf} strokeWidth="2" /><path d="M75 96L83 92" stroke={red ? '#6b2a22' : '#59636c'} strokeWidth="2.600" strokeLinecap="round" />
        <Fill d="M50 66C43 74 40 90 40 104C38 122 34 138 32 152H54L60 122L68 152H88C84 134 78 112 76 100C76 86 74 74 67 66Z" />
        {lines(4, i => `M${f(45 + i * 1)} ${114 + i * 2}Q${f(43 + i * 1.5)} 132 ${f(39 + i * 4)} 150`, '#7d868e', 0.45)}
        <path d="M50 72L62 92M66 71L56 96" stroke={BRUSH_PAPER} strokeWidth="1.300" /><path d="M41 101Q58 107 76 100" stroke={scarf} strokeWidth="2.400" fill="none" />
        <Fill d="M52 56H66L65 66C61 70 56 70 53 66Z" c={SKIN} /><Fill d="M52 55H67V61C62 59 56 59 52 61Z" c="#39424a" o={0.75} /><Fill d="M50 65C56 71 63 71 69 65L70 72C62 77 56 77 49 72Z" c={scarf} />
        <Fill d="M32 57C44 46 53 37 58 30C64 37 74 45 87 54C70 62 48 63 32 57Z" />
        {lines(9, i => `M58 33Q${f(47 + i * 2.8)} 45 ${f(37 + i * 5.6)} ${f(57.5 + Math.sin((i / 8) * 3.14) * 1.4 - i * 0.35)}`, '#a9b1b7', 0.4)}
        <path d="M49 60Q55 74 63 60" stroke={INKS} strokeWidth=".6" fill="none" />
      </g>
    </>
  )
}
export function Scene({ suit, rank }: { suit: Suit; rank: Rank }) {
  const seed = 'JQK'.indexOf(rank) * 11 + ['clubs', 'spades', 'hearts', 'diamonds'].indexOf(suit) * 5 + 2
  const sun: [number, number, number] = rank === 'K' ? [58, 50, 34] : rank === 'Q' ? [80, 112, 20] : [62, 58, 31]
  const Who = rank === 'K' ? Warlord : rank === 'Q' ? Lady : Wanderer
  return (
    <>
      <Filters />
      <g clipPath="url(#sheet)">
        <Ground suit={suit} seed={seed} sun={sun} />
        <Air suit={suit} seed={seed} />
        <Grass seed={seed} c="#59636c" o={0.55} tall={rank === 'J' ? 52 : 26} plumes={4} n={20} />
        <Splash x={56} y={112} r={44} n={24} c={INKS} seed={seed + 4} />
        <Who suit={suit} seed={seed} />
        <g filter="url(#sumi)"><Grass seed={seed + 3} tall={rank === 'J' ? 38 : 17} plumes={rank === 'J' ? 6 : 3} n={rank === 'J' ? 34 : 24} /></g>
        <path d="M0 0H30C27 14 29 32 25 47C17 53 8 50 0 52Z" fill={BRUSH_PAPER} opacity=".9" filter="url(#sumi)" />
      </g>
    </>
  )
}
