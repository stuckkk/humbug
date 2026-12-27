import { sample, type Stroke, rnd } from './strokes'

const f = (n: number) => +n.toFixed(1)

export function Paint({ s, color, paper, seed }: { s: Stroke; color: string; paper: string; seed: number }) {
  const r = rnd(seed * 7919 + 13), pts = sample(s.p, Math.max(1.2, s.w * 0.28)), n = pts.length - 1, tail = s.tail ?? 0.3
  const nor = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] })
  const width = (t: number) => (s.w / 2) * Math.min(1, (s.head ?? 0.55) + t * (s.head === undefined ? 5 : 2.4)) * (1 - (1 - tail) * t ** 2.2) * (1 + 0.12 * Math.sin(t * 9 + seed))
  const L: string[] = [], R: string[] = []
  pts.forEach(([x, y], i) => { const h = width(i / n), j = s.w * 0.07; const a = h + (r() - 0.5) * j, b = h + (r() - 0.5) * j; L.push(`${f(x + nor[i][0] * a)} ${f(y + nor[i][1] * a)}`); R.push(`${f(x - nor[i][0] * b)} ${f(y - nor[i][1] * b)}`) })
  const hairs = Array.from({ length: Math.round((s.dry ?? 0) * 7) }, () => {
    const off = (r() - 0.5) * 1.7, from = Math.floor(n * (0.25 + r() * 0.5)), to = Math.min(n, from + Math.ceil(n * (0.2 + r() * 0.5)))
    return to - from < 2 ? '' : 'M' + pts.slice(from, to + 1).map(([x, y], k) => { const h = width((from + k) / n) * off; return `${f(x + nor[from + k][0] * h)} ${f(y + nor[from + k][1] * h)}` }).join('L')
  }).join('')
  const [sx, sy] = pts[0], e = pts[n]
  return (
    <g opacity={s.o}>
      <path d={`M${L.join('L')}L${R.reverse().join('L')}Z`} fill={s.c ?? color} stroke={s.c ?? color} strokeWidth=".3" strokeLinejoin="round" />
      <circle cx={f(sx)} cy={f(sy)} r={f(width(0) * 0.98)} fill={s.c ?? color} />{tail > 0.4 && <circle cx={f(e[0])} cy={f(e[1])} r={f(width(1) * 0.98)} fill={s.c ?? color} />}
      {hairs && <path d={hairs} fill="none" stroke={paper} strokeWidth={f(Math.max(0.35, s.w * 0.055))} strokeLinecap="round" />}
    </g>
  )
}

/** Several strokes, each a little different. */
export const Strokes = ({ list, color, paper, seed }: { list: Stroke[]; color: string; paper: string; seed: number }) => (
  <>
    {list.map((s, i) => (
      <Paint key={i} s={s} color={color} paper={paper} seed={seed + i} />
    ))}
  </>
)
