import { closing, from, voiced, voicings, walk, LONG_FORM, SHORT_FORM, type Theme, type Written } from '../arrange'
import { hits, play } from '../notes'

const ballad: Written = {
  chords: 'Ebmaj7 | Cm7 | Fm7 | Bb7 | Gm7 | C7b9 | Fm7 | Bb7',
  melody:
    'g4:3 bf4:1 d5:4 | c5:3 bf4:1 g4:4 | af4:3 c5:1 ef5:4 | d5:3 c5:1 bf4:4 |' +
    'bf4:3 d5:1 f5:4 | e5:3 df5:1 c5:4 | -:2 af4:1 c5:1 ef5:3 c5:1 | d5:4 f4:2 bf4:2',
}

const minor: Written = {
  chords: 'Cm7 | Cm7 | Fm7 | Fm7 | Dm7b5 | G7b9 | Cm7 | Dm7b5 G7b9',
  melody:
    '-:1 g4:1 c5:1 ef5:2 c5:1 g4:2 | -:1 g4:1 bf4:1 c5:5 | -:1 c5:1 f5:1 af5:2 f5:1 c5:2 | -:1 c5:1 ef5:1 f5:5 |' +
    'af5:3 f5:1 d5:4 | b4:1 d5:1 f5:1 af5:2 f5:1 d5:2 | ef5:3 d5:1 c5:4 | -:4 d5:1 c5:1 b4:1 g4:1',
}

const bright: Written = {
  chords: 'Bb6 | G7b9 | Cm7 | F7 | Dm7 | G7b9 | Cm7 F7 | Bb6',
  melody:
    'f5:2 d5:1 bf4:1 g4:1 bf4:3 | af4:1 b4:1 d5:1 f5:3 d5:2 | ef5:2 c5:1 bf4:1 g4:1 c5:3 | a4:1 c5:1 ef5:1 g5:3 f5:2 |' +
    'f5:3 d5:1 a4:4 | b4:3 d5:1 f5:4 | ef5:2 c5:2 a4:1 c5:1 ef5:2 | d5:3 bf4:5',
}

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
    // A ballad in E flat, trumpet and brushes.
    {
      tempo: 72, form: SHORT_FORM, voice: 'trumpet', soft: true, level: 1.32,
      intro: 'Ebmaj7 Cm7 | Fm7 Bb7 | Ebmaj7 Cm7 | Fm7 Bb7',
      end: 'Fm7 Bb7 | Ebmaj7 | Ebmaj7',
      parts: {
        a: ballad,
        a2: closing(ballad, 'Fm7 Bb7 | Ebmaj7', 'af4:2 c5:2 d5:2 f5:2 | ef5:8'),
        b: {
          chords: 'Abmaj7 | Abmaj7 | Gm7 | C7b9 | Fm7 | Fm7 | Bb7 | Bb7',
          melody:
            'ef5:5 c5:1 af4:2 | g5:3 ef5:1 c5:4 | d5:5 bf4:1 g4:2 | bf4:3 df5:1 e5:4 |' +
            'f5:5 ef5:1 c5:2 | af4:3 c5:1 ef5:4 | d5:3 f5:1 af5:4 | f5:3 d5:1 bf4:4',
        },
      },
    },
    // A quick riff in C minor.
    {
      tempo: 152, form: LONG_FORM,
      intro: 'Cm7 | Cm7 | Dm7b5 | G7b9',
      end: 'Dm7b5 G7b9 | Cm7 | Cm7',
      parts: {
        a: minor,
        a2: closing(minor, 'Cm7 | Cm7', 'c5:2 g4:2 c5:4 | -:8'),
        b: {
          chords: 'Fm7 | Bb7 | Ebmaj7 | Ebmaj7 | Am7b5 | D7b9 | Dm7b5 | G7b9',
          melody:
            'af4:1 c5:1 ef5:1 g5:3 f5:1 ef5:1 | d5:4 f5:2 d5:2 | g4:1 bf4:1 d5:1 f5:3 ef5:1 d5:1 | bf4:6 -:2 |' +
            'c5:1 ef5:1 g5:1 a5:3 g5:1 ef5:1 | fs5:4 ef5:2 c5:2 | af4:1 c5:1 d5:1 f5:3 d5:1 c5:1 | b4:6 -:2',
        },
      },
    },
    // Clarinet in B flat, with a bridge from the swing years.
    {
      tempo: 144, form: LONG_FORM, voice: 'clarinet',
      intro: 'Bb6 G7b9 | Cm7 F7 | Bb6 G7b9 | Cm7 F7',
      end: 'Cm7 F7 | Bb6 | Bb6',
      parts: {
        a: bright,
        a2: closing(bright, 'Cm7 F7 | Bb6', 'ef5:2 c5:2 a4:2 f4:2 | bf4:4 -:4'),
        b: {
          chords: 'D7 | D7 | G7 | G7 | C7 | C7 | F7 | F7',
          melody:
            'fs4:1 a4:1 c5:1 e5:3 d5:1 c5:1 | a4:3 fs4:5 | b4:1 d5:1 f5:1 a5:3 g5:1 f5:1 | d5:3 b4:5 |' +
            'e5:1 g5:1 bf5:1 a5:3 g5:1 e5:1 | c5:3 g4:5 | ef5:3 c5:1 a4:4 | c5:1 d5:1 ef5:1 e5:1 f5:4',
        },
      },
    },
  ],
  backing: ({ chords, next, role, bars, progress, soft, random }) => {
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
    if (soft) {
      // Two long bass notes to the bar, held chords, and brushes instead of the cymbal.
      const out = chords.flatMap((c, i) => {
        const root = from(33, c.root)
        const fifth = root + c.tones[2] > 46 ? root + c.tones[2] - 12 : root + c.tones[2]
        return [
          ...play('upright', 0.3, c.at, 1.8, root),
          ...(c.beats === 4 ? play('upright', 0.26, c.at + 2, 1.7, random() < 0.7 ? fifth : root) : []),
          ...comp[i].flatMap((p, k) => play('rhodes', 0.05, c.at + k * 0.06, c.beats * 0.9, p)),
        ]
      })
      for (let bar = 0; bar < bars; bar++) out.push(...hits('swish', 0.05, bar * 4, bar * 4 + 2), ...hits('brush', 0.04, bar * 4 + 1, bar * 4 + 3), ...(bar % 4 === 3 ? hits('ride', 0.03, bar * 4 + 3.5) : []))
      return out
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
  soloing: ({ turn, soft }) => ({ calm: soft, ...(turn % 2 === 0 ? { low: 62, high: 84 } : { low: 65, high: 86 }) }),
}
