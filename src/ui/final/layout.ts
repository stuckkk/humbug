/** Width of a text in one line. */
export type Measure = (text: string) => number

/** As much of the start of a word as fits, at least one letter. */
function piece(word: string, width: number, measure: Measure, end: string): string {
  const letters = [...word]
  let n = letters.length
  while (n > 1 && measure(letters.slice(0, n).join('') + end) > width) n--
  return letters.slice(0, n).join('')
}

/** Breaks a text into lines, for drawings do not do that. A word longer than a line is divided. */
export function wrap(text: string, width: number, measure: Measure): string[] {
  const lines: string[] = []
  let line = ''
  for (const next of text.split(/\s+/).filter(Boolean)) {
    let word = next
    if (line && measure(`${line} ${word}`) <= width) {
      line += ` ${word}`
      continue
    }
    if (line) lines.push(line)
    while (measure(word) > width && [...word].length > 1) {
      const start = piece(word, width, measure, '-')
      lines.push(start.endsWith('-') ? start : `${start}-`)
      word = word.slice(start.length)
    }
    line = word
  }
  return line ? [...lines, line] : lines
}

/** The largest of the sizes (given from large to small) at which no word has to be divided and the lines are few enough. */
export function fit(text: string, width: number, sizes: readonly number[], most: number, measure: (text: string, size: number) => number): { size: number; lines: string[] } {
  const at = (size: number) => ({ size, lines: wrap(text, width, s => measure(s, size)) })
  const good = sizes.find(size => text.split(/\s+/).every(w => measure(w, size) <= width) && at(size).lines.length <= most)
  return at(good ?? sizes[sizes.length - 1])
}

/** A text for one line, cut off with dots if it is too long. */
export function shorten(text: string, width: number, measure: Measure): string {
  return measure(text) <= width ? text : `${piece(text, width, measure, '…').trimEnd()}…`
}
