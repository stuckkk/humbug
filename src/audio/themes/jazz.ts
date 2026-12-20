import { from, voiced, voicings, walk, type Theme } from '../arrange'
import { hits, play } from '../notes'

/** A quartet in a small club: vibraphone and electric piano take turns over a walking bass. */
export const jazz: Theme = {
  tempo: 132,
  level: 0.7,
  swing: 0.64,
  pause: 2,
  form: [
    ['intro', 'intro'],
    ['a', 'head'], ['a2', 'head'], ['b', 'head'], ['a2', 'head'],
    ['a', 'solo'], ['a2', 'solo'], ['b', 'solo'], ['a2', 'solo'],
    ['b', 'head'], ['a2', 'head'],
    ['end', 'end'],
  ],
  tunes: [
    {
      intro: 'F6 D7b9 | Gm7 C7 | F6 D7b9 | Gm7 C7',
      end: 'Gm7 C7 | F6 | F6',
      parts: {
        a: {
          chords: 'F6 | D7b9 | Gm7 | C7 | Am7 D7b9 | Gm7 C7 | F6 D7b9 | Gm7 C7',
          melody:
            '-:1 c5:1 d5:1 c5:2 a4:1 f4:2 | -:1 fs4:1 a4:1 c5:2 ef5:3 | d5:3 bf4:1 g4:4 | -:2 e4:1 g4:1 bf4:1 g4:3 |' +
            '-:1 c5:1 e5:1 c5:2 a4:1 fs4:2 | -:1 bf4:1 d5:1 bf4:2 g4:1 e4:2 | f4:3 a4:1 c5:4 | -:4 g4:1 a4:1 bf4:1 b4:1',
        },
        a2: {
          chords: 'F6 | D7b9 | Gm7 | C7 | Am7 D7b9 | Gm7 C7 | F6 | F6',
          melody:
            '-:1 c5:1 d5:1 c5:2 a4:1 f4:2 | -:1 fs4:1 a4:1 c5:2 ef5:3 | d5:3 bf4:1 g4:4 | -:2 e4:1 g4:1 bf4:1 g4:3 |' +
            '-:1 c5:1 e5:1 c5:2 a4:1 fs4:2 | -:1 bf4:1 d5:1 bf4:2 g4:1 e4:2 | f4:3 c4:1 d4:1 f4:3 | -:8',
        },
        b: {
          chords: 'Cm7 | F7 | Bbmaj7 | Bbmaj7 | Dm7 | G7 | Gm7 | C7',
          melody:
            'ef5:4 d5:1 c5:1 bf4:1 g4:1 | a4:5 c5:1 ef5:2 | d5:6 -:2 | -:1 f4:1 bf4:1 d5:1 f5:4 |' +
            'f5:4 e5:1 d5:1 c5:1 a4:1 | b4:5 d5:1 f5:2 | d5:3 bf4:1 g4:4 | -:2 e4:1 g4:1 bf4:1 d5:1 c5:1 b4:1',
        },
      },
    },
    {
      intro: 'Dm6 | Em7b5 A7b9 | Dm6 | Em7b5 A7b9',
      end: 'Em7b5 A7b9 | Dm6 | Dm6',
      parts: {
        a: {
          chords: 'Dm6 | Dm6 | Gm7 | Gm7 | Em7b5 | A7b9 | Dm6 | Em7b5 A7b9',
          melody:
            '-:1 a4:1 d5:1 a4:1 f5:2 e5:1 d5:1 | -:1 a4:1 d5:1 a4:1 d5:4 | -:1 bf4:1 d5:1 bf4:1 g5:2 f5:1 d5:1 | f5:6 -:2 |' +
            'e5:2 d5:1 bf4:1 g4:4 | a4:1 cs5:1 e5:1 g5:3 f5:1 e5:1 | d5:3 a4:5 | -:4 a4:1 bf4:1 b4:1 cs5:1',
        },
        a2: {
          chords: 'Dm6 | Dm6 | Gm7 | Gm7 | Em7b5 | A7b9 | Dm6 | Dm6',
          melody:
            '-:1 a4:1 d5:1 a4:1 f5:2 e5:1 d5:1 | -:1 a4:1 d5:1 a4:1 d5:4 | -:1 bf4:1 d5:1 bf4:1 g5:2 f5:1 d5:1 | f5:6 -:2 |' +
            'e5:2 d5:1 bf4:1 g4:4 | a4:1 cs5:1 e5:1 g5:3 e5:1 cs5:1 | d5:6 -:2 | -:8',
        },
        b: {
          chords: 'Am7b5 | D7b9 | Gm7 | Gm7 | Gm7 | C7 | Fmaj7 | Em7b5 A7b9',
          melody:
            'ef5:5 d5:1 c5:2 | fs4:1 a4:1 c5:1 ef5:5 | d5:3 bf4:5 | -:8 |' +
            'd5:5 c5:1 bf4:2 | e4:1 g4:1 bf4:1 d5:1 c5:4 | c5:3 a4:5 | -:2 g4:2 a4:1 cs5:1 e5:2',
        },
      },
    },
  ],
  backing: ({ chords, next, role, bars, progress, random }) => {
    const beats = bars * 4
    const comp = voicings(chords, 54)
    if (role === 'end') {
      return [
        ...chords.flatMap((c, i) => play('rhodes', 0.055, c.at, i < 2 ? 1.6 : i === 2 ? 7.5 : 0.1, ...(i < 3 ? comp[i] : []))),
        ...chords.slice(0, 3).flatMap((c, i) => play('upright', 0.3, c.at, i < 2 ? 1.8 : 6, from(33, c.root))),
        ...hits('ride', 0.05, 0, 1, 2, 3),
        ...hits('ride', 0.09, 4),
        ...hits('kick', 0.12, 4),
      ]
    }
    const out = voiced(walk(chords, next, 31, random), 'upright', 0.3)
    // Off-beat chords, a different pattern every other bar.
    chords.forEach((c, i) => {
      const patterns = c.beats === 4 ? [[1.5], [0, 2.5], [0.5, 3.5], [1.5, 3]] : [[0.5], [0], [1.5]]
      for (const at of patterns[Math.floor(random() * patterns.length)]) out.push(...play('rhodes', role === 'solo' ? 0.038 : 0.044, c.at + at, random() < 0.6 ? 0.45 : 1.2, ...comp[i]))
    })
    for (let bar = 0; bar < bars; bar++) {
      const b = bar * 4
      const fill = bar === bars - 1
      out.push(...hits('ride', progress > 0.3 ? 0.05 : 0.036, b, b + 1, b + 1.5, b + 2, b + 3, b + 3.5), ...hits('hat', 0.06, b + 1, b + 3))
      out.push(...hits('swish', 0.035, b, b + 2), ...hits('kick', 0.05, b, b + 2))
      if (fill) out.push(...hits('brush', 0.1, b + 2, b + 2.5, b + 3), ...hits('snare', 0.06, b + 3.5))
      else if (random() < 0.35) out.push(...hits('snare', 0.035, b + (random() < 0.5 ? 1.5 : 3.5)))
    }
    return role === 'intro' ? out.filter(n => n.voice !== 'ride' || n.at >= beats / 2) : out
  },
  lead: (line, { role, turn }) => {
    const piano = turn % 2 === 0
    return role === 'solo' && piano ? voiced(line.map(n => ({ ...n, length: n.length * 0.95 })), 'rhodes', 0.13) : voiced(line, 'vibes', 0.15)
  },
  soloing: ({ turn }) => (turn % 2 === 0 ? { low: 62, high: 84 } : { low: 65, high: 86 }),
}
