/**
 * QR codes for invite links: text as bytes, error correction level M (about 15% of the code may be
 * unreadable), versions 1 to 10. That is enough for 213 bytes; the rest of the standard is left out.
 */

/** Rows of modules; true is dark. */
export type QrCode = boolean[][]

/** Per version, starting at 1: all codewords, error correction codewords per block, blocks, alignment marks. */
const VERSIONS: [total: number, ecc: number, blocks: number, marks: number[]][] = [
  [26, 10, 1, []],
  [44, 16, 1, [6, 18]],
  [70, 26, 1, [6, 22]],
  [100, 18, 2, [6, 26]],
  [134, 24, 2, [6, 30]],
  [172, 16, 4, [6, 34]],
  [196, 18, 4, [6, 22, 38]],
  [242, 22, 4, [6, 24, 42]],
  [292, 22, 5, [6, 26, 46]],
  [346, 26, 5, [6, 28, 50]],
]

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  x => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

const bit = (value: number, i: number): boolean => ((value >>> i) & 1) === 1

/** Multiplication in the field of 256 elements that Reed-Solomon codes calculate in. */
function multiply(a: number, b: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    if (bit(b, i)) z ^= a
  }
  return z
}

function errorCorrection(data: number[], count: number): number[] {
  // The generator polynomial (x - 1)(x - 2)(x - 4)..., without its leading 1.
  const generator = [...Array<number>(count - 1).fill(0), 1]
  let root = 1
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) generator[j] = multiply(generator[j], root) ^ (generator[j + 1] ?? 0)
    root = multiply(root, 2)
  }
  const rest = Array<number>(count).fill(0)
  for (const byte of data) {
    const factor = byte ^ rest.shift()!
    rest.push(0)
    generator.forEach((g, i) => (rest[i] ^= multiply(g, factor)))
  }
  return rest
}

/** `value` followed by the remainder of dividing it by `polynomial`, which is `bits` + 1 long. */
function withRemainder(value: number, polynomial: number, bits: number): number {
  let rest = value
  for (let i = 0; i < bits; i++) rest = (rest << 1) ^ ((rest >>> (bits - 1)) * polynomial)
  return (value << bits) | rest
}

/** Text as codewords, padded to `capacity`. */
function dataCodewords(bytes: Uint8Array, version: number, capacity: number): number[] {
  const bits: boolean[] = []
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push(bit(value, i))
  }
  push(0b0100, 4) // bytes follow
  push(bytes.length, version < 10 ? 8 : 16)
  bytes.forEach(b => push(b, 8))
  push(0, 4) // the end; what is left up to the next full byte is zero as well
  const words: number[] = []
  for (let i = 0; i + 8 <= bits.length; i += 8) words.push(bits.slice(i, i + 8).reduce((n, b) => n * 2 + Number(b), 0))
  for (let pad = 0xec; words.length < capacity; pad ^= 0xec ^ 0x11) words.push(pad)
  return words
}

/** Splits the data into blocks, adds error correction and deals the blocks out in turn. */
function interleave(data: number[], [total, ecc, count]: (typeof VERSIONS)[number]): number[] {
  // Where it does not divide evenly, the last blocks are one longer.
  const short = Math.floor(total / count) - ecc
  const longer = total % count
  const blocks: number[][] = []
  for (let i = 0, at = 0; i < count; i++) {
    const length = short + (i >= count - longer ? 1 : 0)
    blocks.push(data.slice(at, at + length))
    at += length
  }
  const checks = blocks.map(b => errorCorrection(b, ecc))
  const dealt = (rows: number[][], length: number) => Array.from({ length }, (_, i) => rows.flatMap(r => (i < r.length ? [r[i]] : []))).flat()
  return [...dealt(blocks, short + 1), ...dealt(checks, ecc)]
}

/** How hard a code is to read: long runs, full squares, shapes like the corner marks, uneven ink. */
function penalty(code: QrCode): number {
  const size = code.length
  let sum = 0
  for (const rows of [code, code.map((_, x) => code.map(row => row[x]))]) {
    for (const row of rows) {
      for (let i = 0, run = 1; i < size; i++, run++) {
        if (row[i] === row[i + 1]) continue
        if (run >= 5) sum += run - 2
        run = 0
      }
      const line = row.map(Number).join('')
      for (let i = 0; i + 11 <= size; i++) if (['10111010000', '00001011101'].includes(line.slice(i, i + 11))) sum += 40
    }
  }
  for (let y = 1; y < size; y++) {
    for (let x = 1; x < size; x++) if (code[y][x] === code[y - 1][x] && code[y][x] === code[y][x - 1] && code[y][x] === code[y - 1][x - 1]) sum += 3
  }
  const dark = code.flat().filter(Boolean).length / size ** 2
  return sum + Math.floor(Math.abs(dark - 0.5) * 20) * 10
}

/** The QR code for a text, without the empty margin of 4 modules it needs. Null if the text is too long. */
export function qrCode(text: string): QrCode | null {
  const bytes = new TextEncoder().encode(text)
  const index = VERSIONS.findIndex(([total, ecc, blocks], i) => bytes.length + (i < 9 ? 2 : 3) <= total - ecc * blocks)
  if (index < 0) return null
  const version = index + 1
  const [total, ecc, blocks, marks] = VERSIONS[index]
  const size = 17 + 4 * version

  const code: QrCode = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  /** Modules that carry no data. */
  const fixed: QrCode = code.map(row => [...row])
  const set = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    code[y][x] = dark
    fixed[y][x] = true
  }
  /** Rings around a centre; `light` lists the ones that stay empty. */
  const rings = (cx: number, cy: number, radius: number, light: number[]) => {
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) set(cx + dx, cy + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))))
  }
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]]) rings(x, y, 4, [2, 4])
  const last = marks.length - 1
  marks.forEach((y, i) =>
    marks.forEach((x, j) => {
      const inCorner = (i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)
      if (!inCorner) rings(x, y, 2, [1])
    }),
  )
  if (version >= 7) {
    const info = withRemainder(version, 0x1f25, 12)
    for (let i = 0; i < 18; i++) {
      const far = size - 11 + (i % 3)
      set(far, Math.floor(i / 3), bit(info, i))
      set(Math.floor(i / 3), far, bit(info, i))
    }
  }
  /** Which mask is used, written twice; level M has the number 0. */
  const setMask = (mask: number) => {
    const info = withRemainder(mask, 0x537, 10) ^ 0x5412
    for (let i = 0; i < 15; i++) {
      const dark = bit(info, i)
      if (i < 8) {
        set(8, i < 6 ? i : i + 1, dark)
        set(size - 1 - i, 8, dark)
      } else {
        set(i === 8 ? 7 : 14 - i, 8, dark)
        set(8, size - 15 + i, dark)
      }
    }
    set(8, size - 8, true)
  }
  setMask(0)

  // The data runs up and down in columns two modules wide, starting at the bottom right.
  const words = interleave(dataCodewords(bytes, version, total - ecc * blocks), VERSIONS[index])
  let next = 0
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5
    for (let i = 0; i < size; i++) {
      const y = up ? size - 1 - i : i
      for (const x of [right, right - 1]) {
        if (fixed[y][x]) continue
        code[y][x] = next < words.length * 8 && bit(words[next >> 3], 7 - (next & 7))
        next++
      }
    }
  }

  const flip = (mask: number) => code.forEach((row, y) => row.forEach((dark, x) => !fixed[y][x] && (row[x] = dark !== MASKS[mask](x, y))))
  const scores = MASKS.map((_, mask) => {
    setMask(mask)
    flip(mask)
    const score = penalty(code)
    flip(mask)
    return score
  })
  const best = scores.indexOf(Math.min(...scores))
  setMask(best)
  flip(best)
  return code
}
