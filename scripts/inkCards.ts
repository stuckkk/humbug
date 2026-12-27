/** The brush lines of the Ink deck, as SVG text; cardPictures.ts turns them into pictures. */
import { SUITS, type Rank, type Suit } from '../src/core/cards'
import { SHAPE } from '../src/ui/cards/shapes'
import { inkColor, INK, INK_PAPER as PAPER, INK_RED as RED } from '../src/ui/cards/decks/inkColors'
import { f, rnd, seedOf } from './pen'

type Point = [number, number]
/** How dry the brush is, and how thin it starts and ends. */
interface Pull { dry?: number; color?: string; paper?: string; head?: number; tail?: number }
const pts = (t: string) => t.trim().split(/\s+/).map(p => p.split(',').map(Number) as Point)
function curve(P: Point[], n = 14) { // through all points
  const o: Point[] = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] ?? P[i], b = P[i], c = P[i + 1], d = P[i + 2] ?? c; for (let k = 0; k < n; k++) { const t = k / n, q = (j: 0 | 1) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); o.push([q(0), q(1)]) } } o.push(P[P.length - 1]); return o }
/** One pull of the brush: swells after the start, thins at the end, and the hairs part where it runs dry. */
function pull(r: () => number, text: string | Point[], w = 1, { dry = .5, color = INK, paper = PAPER, head = .55, tail = .15 }: Pull = {}) {
  const C = curve(typeof text === 'string' ? pts(text) : text), len = [0]; for (let i = 1; i < C.length; i++) len.push(len[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1])); const T = len[len.length - 1] || 1
  const wob = r() * 9, N = C.map((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] })
  const width = (i: number) => { const t = len[i] / T, up = head + (1 - head) * Math.min(1, t / .22), down = t > .55 ? 1 - (1 - tail) * ((t - .55) / .45) ** 1.5 : 1; return (w > 1.05 && w < 3 ? w * 1.3 : w) * up * down * (.94 + .1 * Math.sin(len[i] * .9 + wob) + .05 * Math.sin(len[i] * 2.7 + wob)) }
  const at = (i: number, k: number) => `${f(C[i][0] + N[i][0] * width(i) * k)} ${f(C[i][1] + N[i][1] * width(i) * k)}`
  const q1 = r() * 9, q2 = r() * 9, rough = (i: number, q: number) => 1 / Math.max(1, w / 2) * (.035 * Math.sin(len[i] * 1.7 + q) + .025 * Math.sin(len[i] * 4.3 + q * 2) + (len[i] / T > .7 ? .05 * Math.sin(len[i] * 7 + q) : 0))
  const L = C.map((_, i) => at(i, .5 + rough(i, q1))), R = C.map((_, i) => at(i, -.5 + rough(i, q2))).reverse()
  let out = `<path d="M${L.join('L')}L${R.join('L')}Z" fill="${color}" stroke="${color}" stroke-width=".12" stroke-linejoin="round"/>`
  if (dry && w > .9) for (let h = 0; h < 3 + w * 2.2; h++) { const k = (r() - .5) * .86, from = Math.floor(C.length * (1 - dry * (.35 + r() * .65))), to = Math.min(C.length - 1, from + Math.floor(C.length * (.12 + r() * .5))); if (to - from > 2) out += `<path d="M${Array.from({ length: to - from }, (_, j) => at(from + j, k)).join('L')}" fill="none" stroke="${paper}" stroke-width="${f(.1 + r() * .2)}" stroke-linecap="round"/>` }
  return out
}
const blot = (r: () => number, s: Suit, x: number, y: number, size: number, c: string, turn = 0) => { let hairs = ''; for (let i = 0; i < 6; i++) { const a = -8 + r() * 14, b = -7 + r() * 11; hairs += `<path d="M${f(a)} ${f(b)}q${f(1.6 + r())} ${f(1.2 + r())} ${f(2.4 + r() * 1.500)} ${f(3.500 + r() * 2)}" stroke="${PAPER}" stroke-width="${f(.1 + r() * .16)}" stroke-linecap="round" fill="none" opacity=".6"/>` } return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size / 20})" filter="url(#rag)"><path d="${SHAPE[s]}" fill="${c}"/>${size > 9 ? `<g clip-path="url(#in-${s})">${hairs}</g>` : ''}</g>` }
class Brush {
  readonly r: () => number
  svg = ''
  constructor(seed: number) { this.r = rnd(seed) }
  raw(x: string) { this.svg += x; return this }
  p(t: string | Point[], w?: number, o?: Pull) { return this.raw(pull(this.r, t, w, o)) }
  ps(list: string[], w?: number, o?: Pull) { for (const t of list) this.p(t, w, o); return this }
  /** Paper laid over what lies behind. */
  f(t: string, c = PAPER) { return this.raw(`<path d="M${curve(pts(t)).map(p => p.map(f).join(' ')).join('L')}Z" fill="${c}"/>`) }
  fs(t: string, w: number, o?: Pull) { return this.f(t).p(t, w, o) }
  poly(d: string) { return this.raw(`<path d="${d}" fill="${PAPER}"/>`) }
  s(s: Suit, x: number, y: number, size: number, c: string, turn?: number) { return this.raw(blot(this.r, s, x, y, size, c, turn)) }
  dot(x: number, y: number, q: number, c = INK) { return this.raw(`<circle cx="${x}" cy="${y}" r="${q}" fill="${c}"/>`) }
  at(tr: string, fn: () => void) { this.raw(`<g transform="${tr}">`); fn(); return this.raw('</g>') }
}
/** Three-quarter face looking right; 0 0 between the eyes, chin at 12. */
function head(g: Brush, who: 'K' | 'Q' | 'J') {
  g.f('6.500,-10 7.300,-4.500 6.700,-1.800 7.600,2 6.300,6.500 2.800,11.500 -1.500,11.800 -6.500,7.500 -8.500,0 -8,-8 0,-12 6.500,-10')
  g.p('6.600,-9 7.300,-4.600 6.700,-1.900 7.600,1.800 6.500,6.400 3,11.300 -1.300,11.700 -6.300,7.600 -8.200,1', .75, { dry: 0, head: .5, tail: .4 })
  const lift = who === 'Q' ? .5 : 0
  g.p(`-5.400,${-3.9 - lift} -2.600,${-5.3 - lift} .600,${-4.3}`, who === 'Q' ? .7 : 1.15, { dry: 0, tail: .3 }).p(`3.900,-4.500 5.400,${-5.3 - lift} 6.900,${-4.5 - lift}`, who === 'Q' ? .65 : 1.05, { dry: 0, tail: .4 })
  g.p('-4.900,-.7 -2.600,-2.300 -.200,-.9', .85, { dry: 0, head: .4, tail: .5 }).p('3.900,-1 5.300,-2.200 6.600,-1.200', .8, { dry: 0, head: .5, tail: .4 }).dot(-2.2, -1.1, .85).dot(5.3, -1.1, .75).p('-4,.3 -2.400,.8 -.900,.3', .3, { dry: 0 }).p('4.300,.2 5.300,.6 6.200,.2', .3, { dry: 0 })
  g.p('3,-3.300 3.400,-.500 5.300,2.900 4.600,3.700 2.900,3.400', .6, { dry: 0, tail: .5 })
  if (who === 'Q') g.f('.9,6.700 2.500,5.900 3.200,6.200 4,5.900 5.300,6.600 3.300,8.200 .900,6.700', RED).p('.8,6.700 3.200,6.900 5.400,6.600', .4, { dry: 0 }); else g.p('.9,6.800 3.200,6.700 5.400,6.300', .75, { dry: 0 }).p('2,8.400 3.200,8.700 4.400,8.300', .45, { dry: 0 })
}
function king(g: Brush, s: Suit, c: string) {
  // sword behind the shoulder
  g.poly('M71.500 24L75 14L78.500 24V66H71.500Z').ps(['71.500,66 71.300,40 71.600,24 75,13.500', '75,13.500 78.500,24 78.700,40 78.500,66'], 1.1).p('75,21 75,58', .55, { dry: .8 })
  g.f('41,44 31,49 24,57 21,70 20,92 80,92 80,72 75,57 68,49 59,44 41,44')
  g.ps(['42,45 32,48.500 25,55.500 21.500,66 20.500,88'], 2.5).ps(['58,45 68,48.500 74.500,55.500 78,64 79,72'], 2.3)
  g.ps(['30,57 28,66 29,82', '34,55 32,66 34,84', '69,56 71,62 70,72', '65,54 66,63 64,74'], 1.1, { dry: .9, tail: .05 })
  g.f('41,43 36,51 37,64 45,84 55,84 63,64 64,51 59,43 50,48 41,43').ps(['41,44 36,51.500 37,64 45,84', '59,44 64,51.500 63,64 55,84'], 1.7).ps(['46,50 44.500,58 50,74', '54,50 55.500,58 50,74'], 1.2)
  for (const [x, y, a] of [[40.5, 54, 8], [41.5, 62.5, -14], [59.5, 54, -8], [58.5, 62.5, 14]]) g.s(s, x, y, 5.5, c, a)
  // hand on the hilt
  g.poly('M66 62H84V66H66Z').p('65.500,64 75,63.300 84.500,64.200', 2.6, { dry: .4, tail: .6 }).f('70,68 74,66.500 79.500,67.500 80,74 76,77 70,75 70,68').p('70.500,68.500 74,66.800 79.300,67.800 80.300,72 78,76.500 71.500,75.500 70,71 70.500,68.500', 1, { dry: 0, tail: .7 }).ps(['73.500,68.500 73.800,75', '76.600,68.500 76.800,75.500'], .6, { dry: 0 }).ps(['60,70 65,72 70,71', '58,79 65,79.500 71,76'], 1.4)
  g.at('translate(49.500 33) scale(1.05)', () => {
    g.f('-7,-10 -12,-3 -13,6 -10,13 -5,11 -7,0 -7,-10').ps(['-7.500,-9 -11,-3 -10.500,4 -13.500,9 -10,13.500 -7.500,10.500', '-7,-5 -8.800,1 -8,6 -10.500,9.500', '7,-9 10,-4 9.500,3 12,7.500 9.500,11.500 7.200,9'], 1.15, { dry: .3 })
    head(g, 'K')
    g.f('-7.500,2 -7.500,10 -3,18 2,21.500 7,16 8.500,8 7.500,3 5.500,5 1,4.500 -3,6.500 -7.500,2').ps(['-7.800,1.500 -8,9 -4,16.500 1.500,21.500', '7.800,2.500 8.600,8 6.500,15.500 1.500,21.500'], 1.3, { dry: .4 }).ps(['-5,7.500 -4,13 -.500,18', '-1.500,9.500 -.5,14 1.500,19', '2.500,10 2.800,14 2,19', '5.800,8 5.500,12.500 3.500,17'], .75, { dry: 0 })
    g.p('3.300,5 0,4.800 -3,7 -5.300,6.200', 1.3, { dry: 0, tail: .1 }).p('3.700,5 6,4.700 7.500,6.500 9.300,5.700', 1.2, { dry: 0, tail: .1 }).p('1.500,7.400 3.200,7.700 5,7.200', .6, { dry: 0 })
    g.poly('M-9.500 -9L-12 -21L-5.500 -15.500L0 -24L5 -15.500L11 -20.500L9 -9Q0 -12 -9.500 -9Z').ps(['-9.300,-9 -10.500,-15 -12,-21', '-12,-21 -8.500,-18.500 -5.500,-15.500', '-5.500,-15.500 -2.500,-19 0,-24', '0,-24 2,-19 5,-15.500', '5,-15.500 8,-18.500 11,-20.500', '11,-20.500 9.800,-15 9,-9'], 1.05, { dry: 0, tail: .7 }).p('-9.600,-9 0,-11.500 9.300,-9', 1.5, { dry: .3, tail: .7 }).p('-10,-12.500 0,-14.800 9.700,-12.500', .6, { dry: 0 }); for (const [x, y] of [[-12, -21.5], [0, -24.5], [11, -21]]) g.dot(x, y, 1.35, c)
  })
}
function queen(g: Brush, s: Suit, c: string) {
  // veil
  g.f('39,24 33,40 30,56 24,72 22,92 78,92 76,72 69,56 66,40 61,24 39,24').ps(['39,25 33.500,39 31.500,53 25.500,66 21,80'], 2.4).ps(['61,25 66.500,39 68.500,52 74,63 79,72'], 2.2).ps(['37,34 35.500,46 31,60 28,74', '64,38 65,48 70,60 73,72'], .9, { dry: .9 })
  g.f('43,46 36,52 32,62 33,78 40,92 62,92 68,76 68,62 64,52 57,46 43,46').ps(['43,47 36,51.500 32.500,60 33,72 37,86', '57,47 64,51.500 67.500,60 67,70 64,80'], 1.7)
  g.ps(['38,53 43,60 50,62.500 57,60 62,53'], 1.2, { dry: 0, tail: .6 }).ps(['43,62 41.500,71 44,84', '57,62 58.500,71 56,82', '36.500,64 38,74 37,84', '63.500,64 62,72 63,78'], 1, { dry: .8 })
  g.f('46.500,42 46,49 50,52 54.500,49 54,42 46.500,42').ps(['46.300,43 46.200,47.500 44,49.500', '54,43 54.200,47.500 56.500,49.500'], .8, { dry: 0 }).p('44.500,51 50,54 56,51', .6, { dry: 0 }).s(s, 50.2, 57.3, 6, c); g.s(s, 50.2, 69, 8, c)
  g.at('translate(49.500 32.500) scale(1)', () => {
    g.f('-8,-9 -11,0 -10,10 -6,9 -7,0 -8,-9'); head(g, 'Q')
    g.ps(['1,-11.500 -5,-8 -8.300,-2 -8.800,5 -11.500,11', '1.200,-11.500 5,-9.500 7.700,-5 8.800,2 10.300,8', '-.500,-10.500 -5,-5 -7.500,0 -8,4.500', '2,-10.500 6,-7 8,-1 9,4'], 2.1, { dry: .4 }).ps(['-3,-11 -8,-6 -10.200,1 -12.500,8'], .8)
    g.poly('M-8.500 -9.500L-10 -18.500L-4.500 -14L0 -21.500L4.500 -14L9.500 -18.500L8 -9.500Q0 -12.500 -8.500 -9.500Z').ps(['-8.300,-9.500 -9.300,-14 -10,-18.500', '-10,-18.500 -7,-15.500 -4.500,-14', '-4.500,-14 -2,-17 0,-21.500', '0,-21.500 2,-17 4.500,-14', '4.500,-14 7,-15.500 9.500,-18.500', '9.500,-18.500 8.800,-14 8,-9.500'], .9, { dry: 0, tail: .7 }).p('-8.600,-9.500 0,-12.300 8.300,-9.500', 1.4, { dry: .3, tail: .7 }); for (const [x, y] of [[-10, -19], [0, -22], [9.5, -19]]) g.dot(x, y, 1.15, c)
  })
  // the rose and the hand that holds it
  g.ps(['28,72 27,60 29,50 28,44'], 1, { dry: 0, tail: .6 }).fs('27.500,60 23,58.500 20.500,54.500 25,55 27.500,60', .8, { dry: 0 }).fs('28.500,54 32.500,53.500 35,49.500 30.500,50 28.500,54', .8, { dry: 0 })
  g.f('22,38 21.500,43 27.500,46.500 33.500,43 34,37 28,33.500 22,38').ps(['22,37.500 21.800,43 27.500,46.500 33.300,43 33.700,37'], 1.2, { dry: 0, tail: .6 }).ps(['22,37.500 25.500,39.500 27.800,45.500', '33.700,37 30.500,39.500 27.800,45.500', '24.500,38 25.500,34.500 28.500,33.500 31.500,35 31.500,38.500', '26.500,38.500 28,36.500 30,37.500 29,40.500'], .9, { dry: 0, tail: .4 })
  g.f('23,64 27,61.500 32,63 32.500,69 28,72 23.500,70 23,64').p('23.300,65 26.500,61.800 31.500,63 33,67 30,71.500 24.500,70.500 23.300,65', 1, { dry: 0, tail: .7 }).ps(['24.500,65 27.800,65.300', '24.500,67.500 28,67.900'], .6, { dry: 0 })
}
function jack(g: Brush, s: Suit, c: string) {
  g.f('42,46 32,50 25,58 22,70 21,92 79,92 79,72 75,58 68,50 58,46 42,46')
  g.ps(['42,47 32,50 25.500,57 22.500,67 21,86'], 2.4).ps(['58,47 68,50 74.500,57 77.500,66 79,72'], 2.2)
  g.ps(['50,56 50.500,68 49.500,84'], 1.3).ps(['44,58 38,66 37,78', '56,58 62,64 63.500,72', '40,54 33,62 31,74', '60,54 67,61 69,70', '46,62 43,72 43,82', '54.500,62 57.500,70 57.500,78'], 1.15, { dry: .9, tail: .05 }); for (const y of [62, 68.5]) g.dot(47.6, y, .85)
  // collar
  g.f('42,45 34,51 40,58 50,53 60,58 66,51 58,45 50,49 42,45').p('42.500,45.500 34,51 40,58 50,52.500 60,58 66,51 57.500,45.500', 1.4, { dry: .2, tail: .7 }).ps(['45,46 41,51.500', '55,46 59,51.500'], .7, { dry: 0 })
  g.at('translate(49.500 34)', () => {
    g.f('-8,-8 -13,2 -13,12 -7,13 -6,4 -8,-8').f('7,-8 10.500,0 11,9 7.500,11 7,4 7,-8')
    g.ps(['-7.500,-8 -11.500,-1 -11.500,6 -14.500,10 -11,13.500 -8,11', '-7,-6 -9.300,1 -9,7 -11,10.500', '-8,-8 -13,-1 -13.500,5', '7,-8 9.800,-2 9.500,5 12,9 9,11.800 7,10'], 1.7, { dry: .4 })
    head(g, 'J')
    // cap with a long feather
    g.f('8,-13 14,-20 22,-23 29,-20 24,-16 17,-12 9,-10 8,-13').p('8,-12 14,-18.500 21,-21.500 29,-20', 1.2, { dry: 0 }).ps(['29,-20 24.500,-15.500 19,-13.500', '19,-13.500 14,-11 9,-10', '12,-16 14,-13', '16.500,-19 19,-14.500', '21,-21 23.500,-17'], .8, { dry: 0 })
    g.f('-11,-9 -13,-16 -5,-21.500 5,-20.500 11.500,-15 9.500,-9.500 0,-11.500 -11,-9').p('-10.500,-9.500 -13.300,-15 -6,-21 4,-20.800 11.500,-15.500 9.500,-9.500', 2, { dry: .5, tail: .6 }).p('-11,-8.500 0,-11.500 10,-9', 1.9, { dry: .3, tail: .6 }).ps(['-3,-20 -5.500,-16 -4.500,-12', '4,-20 5.500,-16 4,-12'], .8); g.s(s, 5.5, -13.5, 4.6, c)
  })
  // a fan of cards, one of them the card he is on
  const card = (a: number, sign = false) => g.at(`translate(28 76) rotate(${a})`, () => { g.poly('M-6 -27H6V-9H-6Z').ps(['-6,-9 -6,-27', '-6,-27 6,-27', '6,-27 6,-9'], .85, { dry: 0, tail: .7, head: .8 }); if (sign) g.s(s, 0, -19.5, 6.5, c) }); card(-34); card(-6); card(22, true)
  g.f('22,63 27,60.500 34,62.500 34.500,69 29,72 23,70 22,63').p('22.500,64 27,61 33.500,62.800 35,67 31.500,71.500 24,70.500 22.500,64', 1.05, { dry: 0, tail: .7 }).ps(['26,62.500 26.300,66.500', '29.300,62.500 29.600,66.700'], .6, { dry: 0 })
}
const DEFS = SUITS.map(s => `<clipPath id="in-${s}"><path d="${SHAPE[s]}"/></clipPath>`).join('') + '<filter id="rag" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale=".7" xChannelSelector="R" yChannelSelector="G"/></filter><clipPath id="half"><path d="M0 0H100V66L0 84Z"/></clipPath><filter id="soft"><feGaussianBlur stdDeviation=".06"/></filter>'
// The ace: one sign in a few wide pulls.
const ACE: Record<Suit, [string, number][]> = {
  spades: [['50,41 45,52 33,64 25,78 28,93 40,96 49,86', 7.5], ['50,41 56,53 68,64 75,78 72,93 60,96 51,86', 7], ['50,82 49,98 43,110', 4.5], ['40,111 50,108.500 61,110.500', 4]],
  hearts: [['50,60 43,47 31,46 24,57 27,74 38,90 50,107', 7.5], ['50,60 58,47 69,46 76,57 73,74 62,90 50,107', 7]],
  diamonds: [['50,37 41,57 26,75', 6.5], ['26,75 40,91 50,113', 7], ['50,37 60,58 74,75', 6.5], ['74,75 61,92 50,113', 6]],
  clubs: [['47,69 38,62 38,48 50,41 62,48 62,62 53,69', 7], ['47,77 40,69 28,69 22,81 28,93 41,92 48,82', 7], ['53,77 60,69 72,69 78,81 72,93 59,92 52,82', 6.5], ['50,76 49.500,96 43,110', 4.5], ['39,111.500 50,109 62,111', 4]],
}
const twice = (x: string) => `${x}<g transform="rotate(180 50 75)">${x}</g>`
const card = (inner: string) => `<defs>${DEFS}</defs><rect x="1" y="1" width="98" height="148" rx="6.500" fill="${PAPER}"/>${inner}`

/** A court or an ace; the app adds the corners. */
export function inkCard(s: Suit, r: Rank): string {
  const g = new Brush(seedOf(s + r)), c = inkColor(s)
  if (r === 'A') {
    for (const [t, w] of ACE[s]) g.p(t, w, { color: c, dry: .75, head: .7, tail: .25 })
    return card(g.p(s === 'diamonds' ? '30,121 44,92 60,62 76,30' : '27,120 42,96 62,66 77,34', 1.5, { color: c, dry: .95, head: .15, tail: .05 }).svg)
  }
  ;(r === 'K' ? king : r === 'Q' ? queen : jack)(g, s, c)
  const frame = new Brush(3).p('30,7.500 60,7 88,7.300 92.300,10 92.600,40 92.500,98', 1.25, { dry: .5, tail: .1 }).svg
  const cut = new Brush(seedOf(s)).p('18,81 34,77.600 66,72.400 82,69', 3.1, { dry: .5, tail: .5 }).svg
  return card(`${twice(frame)}<g filter="url(#soft)">${twice(`<g clip-path="url(#half)">${g.svg}</g>`)}</g>${cut}`)
}

/** One sign, 20 units high, around the origin. */
export const inkSign = (s: Suit) => `<defs>${DEFS}</defs>${new Brush(seedOf(s)).s(s, 0, 0, 20, inkColor(s)).svg}`

/** An open circle and a frame; between the hairs of the brush the colour of the game shows. */
export function inkBack(): string {
  const g = new Brush(12), o = { color: '#fff', paper: '#000' }
  g.p(Array.from({ length: 26 }, (_, i): Point => { const t = -2.2 + i / 25 * 5.95; return [50 + 27 * Math.cos(t), 75 + 27.5 * Math.sin(t)] }), 7.5, { ...o, dry: .8, head: .8, tail: .2 })
  g.ps(['12,14 40,11.500 88,12.500', '88,138 60,139.500 12,137.500', '12,137 10.500,80 11.500,14', '88.500,13 90,70 88.500,137'], 1.5, o)
  return `<defs><mask id="strokes">${g.svg}</mask></defs><rect width="100" height="150" fill="${PAPER}" mask="url(#strokes)"/>`
}
