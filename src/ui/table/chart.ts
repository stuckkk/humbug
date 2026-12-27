/** Round numbers for an axis from `low` to `high`, about four steps, always with 0. */
export function ticks(low: number, high: number): number[] {
  const span = Math.max(1, high - low)
  const size = 10 ** Math.floor(Math.log10(span / 4))
  const step = Math.max(1, [1, 2, 5, 10].map(k => k * size).find(s => span / s <= 5) ?? size * 10)
  const out: number[] = []
  for (let v = Math.floor(low / step) * step; v < high + step; v += step) out.push(v)
  return out
}

/** For each seat, how far its line moves aside where several have the same score, so that all stay visible. */
export function aside(totals: readonly number[], gap: number): number[] {
  return totals.map((v, s) => {
    const same = totals.flatMap((x, i) => (x === v ? [i] : []))
    return (same.indexOf(s) - (same.length - 1) / 2) * gap
  })
}

/** Moves marks apart to at least `gap`, in their order, as little as possible and within the limits. */
export function spread(ys: readonly number[], gap: number, top: number, bottom: number): number[] {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b] || a - b)
  const out = [...ys]
  // Marks that touch form a block around their common middle.
  const blocks: { seats: number[]; middle: number }[] = []
  for (const i of order) {
    blocks.push({ seats: [i], middle: ys[i] })
    for (;;) {
      const [a, b] = blocks.slice(-2)
      if (!b || b.middle - a.middle >= ((a.seats.length + b.seats.length) / 2) * gap) break
      const n = a.seats.length + b.seats.length
      blocks.splice(-2, 2, { seats: [...a.seats, ...b.seats], middle: (a.middle * a.seats.length + b.middle * b.seats.length) / n })
    }
  }
  for (const { seats, middle } of blocks) seats.forEach((s, k) => (out[s] = middle + (k - (seats.length - 1) / 2) * gap))
  let edge = top
  for (const i of order) edge = (out[i] = Math.max(out[i], edge)) + gap
  edge = bottom
  for (const i of [...order].reverse()) edge = (out[i] = Math.min(out[i], edge)) - gap
  return out
}
