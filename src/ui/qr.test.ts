import { describe, expect, it } from 'vitest'
import { qrCode, type QrCode } from './qr'

const print = (code: QrCode | null) => code!.map(row => row.map(dark => (dark ? '#' : '.')).join(''))
/** A short fingerprint (FNV-1a), so that a large code need not be written out. */
const fingerprint = (text: string) => [...text].reduce((hash, c) => Math.imul(hash ^ c.charCodeAt(0), 0x01000193), 0x811c9dc5) >>> 0

// The two pinned codes were read back with a real scanner (zbar), as were codes of every length from 1 to 213.
describe('QR codes', () => {
  it('draws a known small code', () => {
    expect(print(qrCode('HUMBUG'))).toEqual([
      '#######.#.#...#######',
      '#.....#.##.##.#.....#',
      '#.###.#...#.#.#.###.#',
      '#.###.#.##.##.#.###.#',
      '#.###.#..##...#.###.#',
      '#.....#..#....#.....#',
      '#######.#.#.#.#######',
      '........#............',
      '#.##.###..#...#..#.##',
      '.#..##......#..#.###.',
      '..#######...#####..##',
      '.#..##..#.#.##...#.#.',
      '.#....#.#.##.#..#.#.#',
      '........###..#....#.#',
      '#######.#.#..##.##...',
      '#.....#.#..####.###.#',
      '#.###.#..#.#..##.#.##',
      '#.###.#.##...#..#..#.',
      '#.###.#.##.#.#.......',
      '#.....#...###.##....#',
      '#######.#####..###...',
    ])
  })

  it('draws a known large code with several blocks and its version number', () => {
    const rows = print(qrCode('x'.repeat(150)))
    expect(rows).toHaveLength(49)
    expect(fingerprint(rows.join('\n'))).toBe(1658369523)
  })

  it('grows with the text and refuses what does not fit', () => {
    expect(qrCode('x'.repeat(14))).toHaveLength(21)
    expect(qrCode('x'.repeat(15))).toHaveLength(25)
    expect(qrCode('x'.repeat(213))).toHaveLength(57)
    expect(qrCode('x'.repeat(214))).toBeNull()
  })
})
