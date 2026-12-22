import { closing, from, voiced, voicings, walk, LONG_FORM, type Theme, type Written } from '../arrange'
import { hits, play } from '../notes'

const alibi: Written = {
  chords: 'Fm6 | Dbmaj7 | Gm7b5 | C7b9 | Fm6 | Bbm9 | Gm7b5 C7b9 | Fm6',
  melody:
    'c5:3 d5:1 c5:4 | af4:3 c5:1 f5:4 | df5:5 bf4:1 g4:2 | e5:3 df5:1 c5:4 |' +
    'f5:3 af5:1 c5:4 | df5:3 c5:1 af4:4 | bf4:3 g4:1 e4:4 | f4:6 -:2',
}

const tail: Written = {
  chords: 'Am6 | Am6 | Dm6 | Am6 | F7 | E7b9 | Am6 | E7b9',
  melody:
    '-:2 a4:1 c5:1 e5:2 fs5:2 | e5:3 c5:5 | -:2 a4:1 d5:1 f5:2 e5:2 | c5:3 a4:5 |' +
    'ef5:3 c5:1 a4:4 | gs4:3 b4:1 d5:4 | c5:3 b4:1 a4:4 | -:8',
}

const harbour: Written = {
  chords: 'Em9 | Cmaj7 | Am9 | B7b9 | Em9 | Am9 | F#m7b5 B7b9 | Em9',
  melody:
    'b4:5 a4:1 g4:2 | e5:3 d5:1 b4:4 | c5:5 b4:1 a4:2 | ds5:3 c5:1 b4:4 |' +
    'e5:3 fs5:1 g5:4 | e5:3 c5:1 a4:4 | fs4:3 a4:1 ds5:4 | e5:6 -:2',
}

/** Two in the morning, somebody at this table is lying: muted trumpet, tremolo guitar, brushes. */
export const noir: Theme = {
  tempo: 84,
  level: 0.78,
  swing: 0.62,
  pause: 1,
  form: [
    ['intro', 'intro'],
    ['a', 'head'], ['a2', 'head'], ['b', 'head'], ['a2', 'head'],
    ['a2', 'solo'], ['b', 'head'], ['a2', 'head'],
    ['end', 'end'],
  ],
  tunes: [
    {
      intro: 'Cm6 | Cm6 | Dm7b5 | G7b9',
      end: 'Dm7b5 G7b9 | Cm6 | Cm6',
      parts: {
        a: {
          chords: 'Cm6 | Cm6 | Fm9 | Fm9 | Dm7b5 | G7b9 | Cm6 | G7b9',
          melody:
            'g4:3 ef5:5 | a4:3 b4:1 c5:4 | -:2 c5:1 ef5:1 g5:4 | f5:3 ef5:1 af4:4 |' +
            '-:2 d5:1 f5:1 af5:3 f5:1 | f5:3 d5:1 b4:4 | c5:3 ef5:1 g4:4 | -:8',
        },
        a2: {
          chords: 'Cm6 | Cm6 | Fm9 | Fm9 | Dm7b5 | G7b9 | Cm6 | Cm6',
          melody:
            'g4:3 ef5:5 | a4:3 b4:1 c5:4 | -:2 c5:1 ef5:1 g5:4 | f5:3 ef5:1 af4:4 |' +
            '-:2 d5:1 f5:1 af5:3 f5:1 | d5:3 b4:1 af4:4 | g4:2 c5:6 | -:8',
        },
        b: {
          chords: 'Fm9 | Bb13 | Ebmaj9 | Abmaj7 | Dm7b5 | G7b9 | Cm6 | G7b9',
          melody:
            'af4:2 c5:2 ef5:4 | d5:3 c5:1 bf4:4 | -:2 g4:1 bf4:1 d5:4 | c5:3 ef5:1 g4:4 |' +
            'f5:4 ef5:1 d5:3 | b4:3 d5:1 f5:4 | ef5:3 d5:1 c5:4 | -:4 b4:2 g4:2',
        },
      },
    },
    {
      intro: 'Gm6 | Gm6 | Am7b5 | D7b9',
      end: 'Am7b5 D7b9 | Gm6 | Gm6',
      parts: {
        a: {
          chords: 'Gm6 | Ebmaj7 | Am7b5 | D7b9 | Gm6 | Cm9 | Am7b5 D7b9 | Gm6',
          melody:
            'd5:5 bf4:1 g4:2 | bf4:3 g4:5 | c5:5 a4:1 g4:2 | fs4:3 a4:5 |' +
            'bf4:2 d5:2 g5:4 | g5:3 ef5:1 d5:4 | c5:3 a4:1 fs4:4 | g4:6 -:2',
        },
        a2: {
          chords: 'Gm6 | Ebmaj7 | Am7b5 | D7b9 | Gm6 | Cm9 | Am7b5 D7b9 | Gm6',
          melody:
            'd5:5 bf4:1 g4:2 | bf4:3 g4:5 | c5:5 a4:1 g4:2 | fs4:3 a4:5 |' +
            'bf4:2 d5:2 g5:4 | g5:3 ef5:1 d5:4 | ef5:3 c5:1 a4:2 fs4:2 | g4:8',
        },
        b: {
          chords: 'Cm9 | F13 | Bbmaj9 | Ebmaj7 | Am7b5 | D7b9 | Gm6 | D7b9',
          melody:
            'ef5:4 d5:2 c5:2 | a4:3 c5:1 d5:4 | -:2 d5:1 f5:1 a5:4 | g5:3 d5:1 bf4:4 |' +
            'c5:4 ef5:2 g5:2 | fs5:3 ef5:1 c5:4 | bf4:3 a4:1 g4:4 | -:8',
        },
      },
    },
    // Clarinet in F minor: the alibi has a hole.
    {
      tempo: 76, voice: 'clarinet',
      intro: 'Fm6 | Fm6 | Gm7b5 | C7b9',
      end: 'Gm7b5 C7b9 | Fm6 | Fm6',
      parts: {
        a: alibi,
        a2: closing(alibi, 'Gm7b5 C7b9 | Fm6', 'df5:3 bf4:1 g4:2 e4:2 | f4:8'),
        b: {
          chords: 'Bbm9 | Eb13 | Abmaj9 | Dbmaj7 | Gm7b5 | C7b9 | Fm6 | C7b9',
          melody:
            'f5:4 df5:2 c5:2 | bf4:3 df5:1 g5:4 | ef5:4 c5:2 bf4:2 | af4:3 c5:1 f5:4 |' +
            'df5:3 f5:1 g5:4 | e5:3 g5:1 bf4:4 | af4:3 g4:1 f4:4 | -:4 c5:2 e5:2',
        },
      },
    },
    // Somebody is following: quicker, the guitar in front.
    {
      tempo: 104, form: LONG_FORM, voice: 'twang',
      intro: 'Am6 | Am6 | Bm7b5 | E7b9',
      end: 'Bm7b5 E7b9 | Am6 | Am6',
      parts: {
        a: tail,
        a2: closing(tail, 'E7b9 | Am6 | Am6', 'f5:3 d5:1 b4:4 | a4:8 | -:8'),
        b: {
          chords: 'Dm6 | G13 | Cmaj7 | Fmaj7 | Bm7b5 | E7b9 | Am6 | E7b9',
          melody:
            'a4:2 d5:2 f5:4 | e5:3 d5:1 b4:4 | g4:2 c5:2 e5:4 | c5:3 b4:1 a4:4 |' +
            'd5:4 f5:2 a5:2 | gs5:3 f5:1 d5:4 | c5:3 e5:1 a4:4 | -:4 b4:2 gs4:2',
        },
      },
    },
    // Fog over the harbour, in E minor.
    {
      tempo: 80,
      intro: 'Em9 | Em9 | F#m7b5 | B7b9',
      end: 'F#m7b5 B7b9 | Em9 | Em9',
      parts: {
        a: harbour,
        a2: closing(harbour, 'F#m7b5 B7b9 | Em9', 'c5:3 a4:1 fs4:4 | e4:8'),
        b: {
          chords: 'Am9 | D13 | Gmaj9 | Cmaj7 | F#m7b5 | B7b9 | Em9 | B7b9',
          melody:
            'c5:4 e5:2 g5:2 | fs5:3 e5:1 c5:4 | b4:4 d5:2 fs5:2 | e5:3 d5:1 g4:4 |' +
            'a4:4 c5:2 e5:2 | ds5:3 fs5:1 a5:4 | g5:3 fs5:1 e5:4 | -:4 ds5:2 b4:2',
        },
      },
    },
  ],
  backing: ({ chords, next, role, bars, random }) => {
    const guitar = voicings(chords, 55)
    if (role === 'end') {
      return [
        ...chords.slice(0, 3).flatMap((c, i) => [
          ...guitar[i].flatMap((p, k) => play('twang', 0.1, c.at + k * (i === 2 ? 0.2 : 0.06), i === 2 ? 7 : 1.8, p)),
          ...play('upright', 0.32, c.at, i === 2 ? 6 : 1.7, from(31, c.root)),
        ]),
        ...hits('swish', 0.05, 0, 2, 4),
        ...hits('ride', 0.06, 4),
      ]
    }
    const out = role === 'solo' ? voiced(walk(chords, next, 31, random), 'upright', 0.3) : []
    chords.forEach((c, i) => {
      const root = from(31, c.root)
      if (role !== 'solo') {
        out.push(...play('upright', 0.33, c.at, 1.5, root))
        if (c.beats === 4) out.push(...play('upright', 0.22, c.at + 1.5, 0.45, root + 12), ...play('upright', 0.28, c.at + 2, 1, root + c.tones[2]), ...play('upright', 0.22, c.at + 3, 0.9, root + c.tones[1]))
      }
      // Broken chords at first, held ones behind the solo.
      if (role === 'solo') out.push(...play('twang', 0.055, c.at + 0.02, c.beats * 0.9, ...guitar[i]))
      else [0.5, 1, 1.5, 2.5].slice(0, c.beats).forEach((at, k) => at < c.beats && out.push(...play('twang', 0.095, c.at + at, 2, guitar[i][k % 4])))
      out.push(...play('pad', 0.018, c.at, c.beats, ...guitar[i].slice(0, 3)))
    })
    for (let bar = 0; bar < bars; bar++) {
      const b = bar * 4
      out.push(...hits('swish', 0.055, b, b + 2), ...hits('brush', 0.05, b + 1, b + 3), ...hits('hat', 0.03, b + 1, b + 3))
      if (bar === bars - 1) out.push(...hits('brush', 0.05, b + 3.5), ...hits('kick', 0.1, b + 2))
      else if (random() < 0.4) out.push(...hits('ride', 0.025, b + 1.5, b + 2))
    }
    return out
  },
  lead: (line, { role, turn }) => (role === 'solo' && turn % 2 ? voiced(line, 'twang', 0.2) : voiced(line, 'trumpet', 0.1)),
  soloing: ({ turn }) => (turn % 2 ? { low: 58, high: 79, calm: true } : { low: 62, high: 82, calm: true }),
}
