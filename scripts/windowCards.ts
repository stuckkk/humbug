/** The stained glass of the Window deck, as SVG text; cardPictures.ts turns it into pictures. */
import type { Rank, Suit } from '../src/core/cards'
import { SHAPE } from '../src/ui/cards/shapes'
import { f, rnd, seedOf } from './pen'

const LEAD = '#1a1e23', CLEAR = '#eef0e0'
const GOLD = '#f0b431', SKIN = '#f3d3b0', WHITE = '#e9ebdc'
interface Palette { main: string; side: string; hair: string; sky: string[]; gem: string; gem2: string; ring: string; edge: string[] }
const T: Record<Suit, Palette> = {
  clubs: { main: '#1f7a4b', side: '#d9912a', hair: '#8a5a2e', sky: ['#cfe3d0', '#dcebc9', '#bcdccf', '#e6eccf'], gem: '#17375f', gem2: '#2f66a8', ring: '#e8c04a', edge: ['#1f7a4b', '#e0a52e', '#2c4f77'] },
  spades: { main: '#22509a', side: '#7a4fa0', hair: '#4d4a55', sky: ['#c9d9ea', '#d8dcef', '#b7d0e4', '#dfe6ec'], gem: '#17375f', gem2: '#2f66a8', ring: '#b9d3e8', edge: ['#22509a', '#7d9fc6', '#5b3f86'] },
  hearts: { main: '#b51f2d', side: '#e08a2c', hair: '#c98832', sky: ['#f6e2b0', '#f8ebc8', '#f2d49b', '#f5e6d2'], gem: '#c01f2c', gem2: '#e2503f', ring: '#f3c653', edge: ['#b51f2d', '#eab03a', '#7a2350'] },
  diamonds: { main: '#d2622a', side: '#1f7f8c', hair: '#6d3d25', sky: ['#cfe6e4', '#f4e0cf', '#dcebe4', '#f3e8cf'], gem: '#c01f2c', gem2: '#e2503f', ring: '#f0b46a', edge: ['#d2622a', '#f0c05a', '#1f7f8c'] },
}
/** A number is glass in the colour of what lies behind it: lighter from 0 to 1, darker from 0 to -1. */
type Colour = string | number
const shade = (c: Colour, k: number): string => {
  if (typeof c === 'number') { const v = Math.max(-0.9, Math.min(0.9, c + k * 0.6)); return v > 0 ? `rgba(255,255,255,${f(v)})` : `rgba(0,0,0,${f(-v)})` }
  return '#' + [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).map(v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))).toString(16).padStart(2, '0')).join('')
}
/** Collects panes, each with its lead and a slightly different tint. */
class Glass {
  readonly r: () => number
  svg = ''
  constructor(seed: number) { this.r = rnd(seed) }
  raw(x: string) { this.svg += x; return this }
  pane(d: string, c: Colour, lead = 1.5, tr = '') { return this.raw(`<path d="${d}" fill="${shade(c, (this.r() - .5) * .3)}" stroke="${LEAD}" stroke-width="${lead}" stroke-linejoin="round" ${tr}/>`) }
  both(d: string, c: Colour, lead = 1.5, x = 52) { return this.pane(d, c, lead).pane(d, c, lead, `transform="translate(${2 * x} 0) scale(-1 1)"`) }
  line(d: string, w = 1.2) { return this.raw(`<path d="${d}" fill="none" stroke="${LEAD}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`) }
  /** Brown lines painted on the glass. */
  paint(d: string, w = .8, fill = 'none') { return this.raw(`<path d="${d}" fill="${fill}" stroke="#3b271f" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`) }
  sign(s: Suit, x: number, y: number, size: number, c: string, lead = 1.3) { return this.raw(`<path d="${SHAPE[s]}" transform="translate(${x} ${y}) scale(${size / 20})" fill="${c}" stroke="${LEAD}" stroke-width="${f(lead * 20 / size)}" stroke-linejoin="round"/>`) }
}
const P = (cx: number, cy: number, r: number, a: number) => `${f(cx + r * Math.sin(a))} ${f(cy - r * Math.cos(a))}`
const sector = (cx: number, cy: number, r0: number, r1: number, a: number, b: number) => `M${P(cx, cy, r0, a)}L${P(cx, cy, r1, a)}A${r1} ${r1} 0 0 1 ${P(cx, cy, r1, b)}L${P(cx, cy, r0, b)}A${r0} ${r0} 0 0 0 ${P(cx, cy, r0, a)}Z`
/** Rays of glass from a point to the edge of the card, cut twice on the way. */
function rays(g: Glass, cx: number, cy: number, n: number, cols: Colour[], cuts: number[]) {
  const a0 = .13
  for (let i = 0; i < n; i++) { const a = a0 + i / n * 2 * Math.PI, b = a0 + (i + 1) / n * 2 * Math.PI; let r = 0; for (const q of [...cuts, 170]) { const c = q + (g.r() - .5) * 9 * (q < 170 ? 1 : 0); g.pane(`M${P(cx, cy, r, a)}L${P(cx, cy, c, a)}L${P(cx, cy, c, b)}L${P(cx, cy, r, b)}Z`, cols[Math.floor(g.r() * cols.length)], .9); r = c } }
}
/** Diamond panes, as in an old window with clear glass. */
function quarries(g: Glass, cols: Colour[], w = 20, h = 30) { for (let j = -1; j < 11; j++) for (let i = -1; i < 6; i++) { const x = i * w + (j % 2 ? w / 2 : 0) + 0, y = j * h / 2; g.pane(`M${x} ${y - h / 2}L${x + w / 2} ${y}L${x} ${y + h / 2}L${x - w / 2} ${y}Z`, cols[Math.floor(g.r() * cols.length)], .9) } }
/** Small coloured panes all round. */
function border(g: Glass, cols: Colour[]) { const W = 3.6, step = 12.5; for (let i = 0; i < 8; i++) for (const y of [0, 150 - W]) g.pane(`M${i * step} ${y}h${step}v${W}h${-step}Z`, cols[(i + (y ? 1 : 0)) % 3], 1); for (let i = 0; i < 11; i++) { const h = (150 - 2 * W) / 11; for (const x of [0, 100 - W]) g.pane(`M${x} ${f(W + i * h)}h${W}v${f(h)}h${-W}Z`, cols[(i + (x ? 2 : 0) + 1) % 3], 1) } }
const face = (g: Glass, brow = 0) => g.paint(`M44.500 ${48.500 - brow}C46 ${47 - brow} 48.500 ${47 - brow} 50 ${48.500 + brow * .3}M59.500 ${48.500 - brow}C58 ${47 - brow} 55.500 ${47 - brow} 54 ${48.500 + brow * .3}`, .9).paint('M45.200 52C46.500 50.300 49 50.300 50 52C48.800 53.100 46.300 53.100 45.200 52ZM58.800 52C57.500 50.300 55 50.300 54 52C55.200 53.100 57.700 53.100 58.800 52Z', .55, '#fff').paint('M47.700 51.700h.01M56.300 51.700h.01', 1.5).paint('M52.300 50C52 53 50.600 56 50.700 57C51 57.900 52.500 57.900 53.400 57.500', .7)
function king(g: Glass, t: Palette, s: Suit) {
  g.both('M22 88C16 104 14 126 14 150H36L36 96Z', t.main).line('M27 92C24 110 24 130 25 150M77 92C80 110 80 130 79 150', 1)
  g.pane('M36 96C40 90 46 88 52 92C58 88 64 90 68 96V150H36Z', t.side).line('M36 113H68M36 131H68M52 92V150', 1)
  g.both('M42 38C35 48 34 62 36 74L47 78L46 42Z', WHITE, 1.2)
  g.both('M37 70C29 72 23 78 20 88L35 99C38 92 43 87 48 84L43 72Z', WHITE).paint('M28 80l1.500 3M33 78l1 3.500M31 87l1.500 3M37 86l1 3M41 80l.5 3M76 80l-1.500 3M71 78l-1 3.500M73 87l-1.500 3M67 86l-1 3M63 80l-.5 3', 1.3)
  g.pane('M42 39H62V54C62 62 57 67 52 67C47 67 42 62 42 54Z', SKIN, 1.2); face(g, .6)
  g.pane('M42 53C43.500 58 48 57 52 59C56 57 60.500 58 62 53C66 66 63 84 52 95C41 84 38 66 42 53Z', WHITE, 1.3).line('M52 66V95M46.500 65C46 76 48 86 52 93M57.500 65C58 76 56 86 52 93', .9).paint('M48.500 62.300C50.500 61.200 51 62 52 62.300C53 62 53.500 61.200 55.500 62.300C54 64 50 64 48.500 62.300Z', .5, '#b5483c')
  g.pane('M39 33L35 17L45 26L52 12L59 26L69 17L65 33Z', GOLD).line('M45 26V33M59 26V33', 1).pane('M39 33H65V41H39Z', shade(GOLD, -.18)); for (const [x, c] of [[45, t.main], [52, t.gem2], [59, t.main]] as const) g.raw(`<circle cx="${x}" cy="37" r="2.200" fill="${c}" stroke="${LEAD}" stroke-width=".8"/>`)
  g.pane('M77 26L81 14L85 26V84H77Z', '#c4dbe6').line('M81 26V84', .8).pane('M70 84H92V89H70Z', GOLD).pane('M79 89H83V100H79Z', shade(GOLD, -.3), 1).pane('M57 118C60 106 68 98 75 95L83 104C76 111 70 120 62 127Z', shade(t.main, .15)).pane('M74 95C75 90.500 87 90.500 88 95C89 101 78 104 74 100Z', SKIN, 1.2).line('M78.500 92V99.500M82.500 91.500V99', .7)
  g.pane('M16 118C22 129 38 129 46 116L49 122C42 137 20 138 13 127Z', shade(t.main, .15)).raw(`<circle cx="31" cy="113" r="12" fill="${t.ring}" stroke="${LEAD}" stroke-width="1.500"/>`).sign(s, 31, 113, 14, t.gem, 1)
}
function queen(g: Glass, t: Palette, s: Suit) {
  g.pane('M38 112H66C78 122 86 136 90 150H14C18 136 26 122 38 112Z', t.main).pane('M45 112H59L66 150H38Z', t.side).line('M38 112C30 124 26 138 25 150M66 112C74 124 78 138 79 150M41 130H63', 1)
  g.both('M42 34C31 44 33 64 25 86L38 98C45 86 44 60 44 44Z', t.hair).line('M37 50C37 66 34 80 31 91M67 50C67 66 70 80 73 91', .9)
  g.pane('M46.500 62H57.500L60 75L52 90L44 75Z', SKIN, 1.2)
  g.pane('M44 75C38 77 35 80 35 84C33 96 35 106 38 112H66C69 106 71 96 69 84C69 80 66 77 60 75L52 90Z', t.main).pane('M52 90L46 97L48 112H56L58 97Z', GOLD, 1.2).line('M44 75L52 90L60 75', 1.4)
  g.pane('M35 81C24 88 18 102 21 118L33 116C32 106 34 98 38 95Z', shade(t.main, .18)).pane('M20 118C20 125 27 128 33 124L33 116Z', SKIN, 1.1).pane('M69 81C77 84 83 91 85 100L76 106C73 101 70 98 66 95Z', shade(t.main, .18))
  g.pane('M42.500 38H61.500V53C61.500 60 57 66 52 66C47 66 42.500 60 42.500 53Z', SKIN, 1.2); face(g, .2)
  g.paint('M49 61.300C50.500 60.200 51.300 60.700 52 61C52.700 60.700 53.500 60.200 55 61.300C54 63 50 63 49 61.300Z', .5, '#c23a37').pane('M41.500 34H52V38.500C50 42.500 46 44.500 41.500 48ZM62.500 34H52V38.500C54 42.500 58 44.500 62.500 48Z', t.hair, 1)
  g.pane('M40 36L37 22L45 29L52 17L59 29L67 22L64 36C58 33.500 46 33.500 40 36Z', GOLD); for (const [x, y] of [[37, 21], [52, 16], [67, 21]]) g.raw(`<circle cx="${x}" cy="${y}" r="2.100" fill="${t.gem2}" stroke="${LEAD}" stroke-width=".9"/>`)
  g.line('M80 98C80 90 81 86 81 78', 1.6); for (let i = 0; i < 8; i++) { g.raw(`<path d="M81 66C76 62 77 54 81 52C85 54 86 62 81 66Z" transform="rotate(${i * 45} 81 66)" fill="${shade(i % 2 ? t.ring : shade(t.ring, .35), (g.r() - .5) * .2)}" stroke="${LEAD}" stroke-width="1"/>`) }
  g.raw(`<circle cx="81" cy="66" r="7.600" fill="${WHITE}" stroke="${LEAD}" stroke-width="1.200"/>`).sign(s, 81, 66, 9.5, t.gem, .7).pane('M75 101C75 95 85 93 87 98C88 104 81 108 77 106Z', SKIN, 1.1)
}
function jack(g: Glass, t: Palette, s: Suit) {
  g.pane('M84 14L88 24V31H80V24Z', '#c4dbe6', 1.2).pane('M82.300 31H85.700V150H82.300Z', GOLD, 1)
  g.pane('M36 76C28 78 23 84 22 92L34 104V150H52V84Z', t.main).pane('M68 76C76 78 81 84 82 92L70 104V150H52V84Z', t.side).line('M34 112L52 124L70 112M34 132L52 144L70 132M36 90L52 102L68 90', 1); for (const y of [95, 104, 114, 134]) g.raw(`<circle cx="52" cy="${y}" r="1.700" fill="${GOLD}" stroke="${LEAD}" stroke-width=".8"/>`)
  g.pane('M22 92C15 104 14 116 18 126L31 123C28 114 30 108 34 104Z', t.side).pane('M82 92C88 100 90 106 88 113L77 113C76 108 73 106 70 104Z', t.main).pane('M77 112C77 107 89 107 90 112C90 119 78 119 77 112Z', SKIN, 1.1)
  g.both('M43 38C34 46 34 62 36 70C40 74 45 72 46 68V42Z', t.hair, 1.2)
  g.pane('M47 62H57V74H47Z', SKIN, 1).pane('M42 67L52 77L62 67L71 76L60 80L52 90L44 80L33 76Z', WHITE, 1.3).line('M52 77V90', 1)
  g.pane('M42.500 38H61.500V54C61.500 61 57 67 52 67C47 67 42.500 61 42.500 54Z', SKIN, 1.2); face(g, .9)
  g.paint('M48.800 61.800C51 63 54 62.600 55.800 60.800', .9)
  g.pane('M62 26C66 12 78 6 90 8C87 12 88 16 82 18C82 22 76 22 74 26C70 27 68 30 66 32Z', WHITE, 1.2).paint('M65 28C70 20 78 14 87 9.500', .8)
  g.pane('M36 38C30 28 40 19 54 20C68 21 74 29 68 38C58 33 46 33 36 38Z', t.main).line('M46 21C43 26 43 30 44 34.500M60 21.500C62 26 61.500 30 60.500 34.500', 1).pane('M36 38C46 33 58 33 68 38L67 42C57 37.500 47 37.500 37 42Z', GOLD, 1.2)
  g.pane('M20 100H48V117C48 129 41 136 34 140C27 136 20 129 20 117Z', t.ring).sign(s, 34, 116.5, 18, t.gem, 1.1)
}
/** A rose window around a sign. */
function rose(g: Glass, cx: number, cy: number, R: number, [ring, petals, middle, ground]: [Colour[], Colour[], string, string], n = 12) {
  for (let i = 0; i < n; i++) { const a = (i - .5) / n * 2 * Math.PI, b = (i + .5) / n * 2 * Math.PI; g.pane(sector(cx, cy, R * .78, R, a, b), ring[i % ring.length], 1.1) }
  g.raw(`<circle cx="${cx}" cy="${cy}" r="${f(R * .78)}" fill="${ground}" stroke="${LEAD}" stroke-width="1.300"/>`)
  for (let i = 0; i < n; i++) { const w = R * .78 * Math.PI / n * .86; g.raw(`<path d="M${cx} ${f(cy - R * .4)}C${f(cx - w * .7)} ${f(cy - R * .52)} ${f(cx - w)} ${f(cy - R * .6)} ${f(cx - w)} ${f(cy - R * .66)}A${f(w)} ${f(w * .75)} 0 0 1 ${f(cx + w)} ${f(cy - R * .66)}C${f(cx + w)} ${f(cy - R * .6)} ${f(cx + w * .7)} ${f(cy - R * .52)} ${cx} ${f(cy - R * .4)}Z" transform="rotate(${i / n * 360} ${cx} ${cy})" fill="${shade(petals[i % petals.length], (g.r() - .5) * .25)}" stroke="${LEAD}" stroke-width="1.100"/>`) }
  g.raw(`<circle cx="${cx}" cy="${cy}" r="${f(R * .42)}" fill="${middle}" stroke="${LEAD}" stroke-width="1.600"/>`)
}
const LIGHT = '<radialGradient id="sun" cx=".5" cy=".36" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".45" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#0a1430" stop-opacity=".12"/></radialGradient>'
const DEFS = `<clipPath id="card"><rect width="100" height="150" rx="7"/></clipPath>${LIGHT}<filter id="glass" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".014 .05" numOctaves="3" seed="4" result="n"/><feColorMatrix in="n" values=".7 0 0 0 .75  .7 0 0 0 .75  .7 0 0 0 .75  0 0 0 0 1" result="streak"/>
  <feTurbulence type="fractalNoise" baseFrequency=".11" numOctaves="2" seed="9" result="m"/><feColorMatrix in="m" values="0 .5 0 0 .75  0 .5 0 0 .75  0 .5 0 0 .75  0 0 0 0 1" result="seed"/>
  <feComposite in="SourceGraphic" in2="streak" operator="arithmetic" k1="1.0" result="a"/><feComposite in="a" in2="seed" operator="arithmetic" k1="1" result="b"/>
  <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3 -3 -3 0 1.450" result="lead"/><feGaussianBlur in="lead" stdDeviation="5" result="soft"/><feComponentTransfer in="soft" result="shadow"><feFuncA type="linear" slope=".3"/></feComponentTransfer>
  <feColorMatrix in="b" type="saturate" values="1.3" result="c"/><feMerge><feMergeNode in="c"/><feMergeNode in="shadow"/></feMerge></filter>
  <filter id="came" x="0" y="0" width="1" height="1"><feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3 -3 -3 0 1.450" result="lead"/><feGaussianBlur in="lead" stdDeviation="1.300" result="h"/><feSpecularLighting in="h" surfaceScale="3" specularConstant=".55" specularExponent="14" lighting-color="#b9c6d2" result="s"><feDistantLight azimuth="235" elevation="38"/></feSpecularLighting><feComposite in="s" in2="lead" operator="in" result="s2"/><feMerge><feMergeNode in="lead"/><feMergeNode in="s2"/></feMerge></filter>`

/** Clear panes in two corners, where the app writes the index. */
const CORNERS = [0, 180].map(a => `<path d="M3.600 3.600H24V37C24 41 20 44 14 45.500C8 44 3.600 42 3.600 40Z" transform="rotate(${a} 50 75)" fill="${CLEAR}" stroke="${LEAD}" stroke-width="1.600"/>`).join('')
const card = (inner: string) => `<defs>${DEFS}</defs><g clip-path="url(#card)">${inner}</g><rect x=".5" y=".5" width="99" height="149" rx="6.500" fill="none" stroke="#16202a" stroke-opacity=".35"/>`

/** A court, an ace, or (without a rank) the window that the signs of a number card are set into. */
export function windowCard(s: Suit, r?: Rank): string {
  const g = new Glass(seedOf(s + (r ?? ''))), t = T[s]
  if (r === 'A') { quarries(g, [CLEAR, WHITE, ...t.sky]); rose(g, 50, 75, 41, [t.edge, [t.main, t.side], CLEAR, t.ring]); g.sign(s, 50, 75, 24, t.gem) }
  else if (r) {
    rays(g, 52, 50, 14, t.sky, [30, 62])
    for (let i = 0; i < 14; i++) g.pane(sector(52, 47, 18, 27, .13 + i / 14 * 2 * Math.PI, .13 + (i + 1) / 14 * 2 * Math.PI), i % 2 ? t.ring : shade(t.ring, .4), 1)
    ;(r === 'K' ? king : r === 'Q' ? queen : jack)(g, t, s)
  } else quarries(g, [CLEAR, CLEAR, WHITE, WHITE, ...t.sky])
  border(g, t.edge)
  return card(`<rect width="100" height="150" fill="${LEAD}"/><g filter="url(#glass)">${g.svg}${CORNERS}</g><rect width="100" height="150" fill="url(#sun)" opacity=".9"/>`)
}

/** The back lets the colour of the game shine through everything but the rose. */
export function windowBack(): string {
  const lattice = new Glass(77), g = new Glass(78), cream = '#f4ecc8', gold = '#e8c04a'
  quarries(lattice, [.05, .2, -.08, .32])
  rose(g, 50, 75, 42, [[.45, .1], [.85, gold], cream, 'rgba(0,0,0,.3)'])
  for (let i = 0; i < 8; i++) g.pane(sector(50, 75, 5, 17.5, (i - .5) / 8 * 2 * Math.PI, (i + .5) / 8 * 2 * Math.PI), i % 2 ? cream : '#cfd8c0', 1)
  g.raw(`<circle cx="50" cy="75" r="6" fill="${gold}" stroke="${LEAD}" stroke-width="1.400"/>`)
  border(g, [.85, .5, .7])
  return card(`<defs><mask id="open"><rect x="3.600" y="3.600" width="92.800" height="142.800" fill="#fff"/><circle cx="50" cy="75" r="42"/></mask><filter id="streaks" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".014 .05" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.200 0 0 0 .720"/></filter></defs>
    <g mask="url(#open)">${lattice.svg}</g>${g.svg}<rect width="100" height="150" filter="url(#streaks)"/><rect width="100" height="150" fill="url(#sun)" opacity=".9"/>`)
}
