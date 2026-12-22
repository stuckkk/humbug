import { closing, from, voiced, voicings, SHORT_FORM, type Theme, type Written } from '../arrange'
import { hits, play } from '../notes'

const chase: Written = {
  chords: 'Dm6 | Dm6 | Gm6 | Gm6 | Em7b5 | A7b9 | Dm6 | A7b9',
  melody:
    'd5:1 e5:1 f5:1 a5:3 f5:1 d5:1 | b4:3 a4:5 | d5:1 e5:1 g5:1 bf5:3 g5:1 e5:1 | d5:3 bf4:5 |' +
    'bf4:1 d5:1 e5:1 g5:3 e5:1 d5:1 | cs5:1 e5:1 g5:1 bf5:1 a5:1 g5:1 e5:2 | f5:1 e5:1 f5:1 d5:1 a4:4 | -:4 a4:1 b4:1 c5:1 cs5:1',
}

const sunday: Written = {
  chords: 'G6 | G6 | E7b9 | E7b9 | Am7 | D7 | G6 | D7',
  melody:
    'd5:1 e5:1 d5:1 b4:3 g4:2 | b4:1 d5:1 g5:1 e5:5 | d5:1 e5:1 d5:1 b4:3 gs4:2 | b4:1 d5:1 f5:1 e5:5 |' +
    'c5:1 d5:1 e5:1 g5:3 e5:1 c5:1 | a4:1 c5:1 fs5:1 e5:1 d5:4 | b4:3 d5:1 g4:4 | -:4 d5:1 cs5:1 c5:1 a4:1',
}

const lament: Written = {
  chords: 'Gm6 | Gm6 | Cm6 | Cm6 | D7b9 | D7b9 | Gm6 | D7b9',
  melody:
    'd5:3 ef5:1 d5:2 bf4:2 | g4:6 a4:1 bf4:1 | c5:3 d5:1 c5:2 a4:2 | ef5:6 -:2 |' +
    'fs5:3 g5:1 fs5:2 ef5:2 | d5:3 c5:1 a4:4 | bf4:3 a4:1 g4:4 | -:2 d5:1 ef5:1 fs5:2 a5:2',
}

/** A café in Paris: two guitars keep the beat, clarinet and solo guitar chase each other. */
export const swing: Theme = {
  tempo: 176,
  level: 0.8,
  swing: 0.6,
  pause: 2,
  form: [
    ['intro', 'intro'],
    ['a', 'head'], ['a2', 'head'], ['b', 'head'], ['a2', 'head'],
    ['a', 'solo'], ['a2', 'solo'], ['b', 'solo'], ['a2', 'solo'],
    ['b', 'head'], ['a2', 'head'],
    ['a', 'solo'], ['a2', 'solo'],
    ['b', 'head'], ['a2', 'head'],
    ['end', 'end'],
  ],
  tunes: [
    {
      intro: 'Am6 | Am6 | E7b9 | E7b9',
      end: 'Bm7b5 E7b9 | Am6 | Am6',
      parts: {
        a: {
          chords: 'Am6 | Am6 | E7b9 | E7b9 | Bm7b5 | E7b9 | Am6 | E7b9',
          melody:
            'a4:1 c5:1 e5:1 a5:1 fs5:1 a5:1 e5:2 | c5:3 a4:5 | gs4:1 b4:1 d5:1 f5:1 e5:1 f5:1 d5:2 | b4:3 gs4:5 |' +
            'a4:1 b4:1 d5:1 f5:3 e5:1 d5:1 | b4:1 d5:1 gs5:1 f5:1 e5:1 d5:1 b4:2 | c5:1 b4:1 c5:1 e5:1 a4:4 | -:4 e4:1 fs4:1 g4:1 gs4:1',
        },
        a2: {
          chords: 'Am6 | Am6 | E7b9 | E7b9 | Bm7b5 | E7b9 | Am6 | Am6',
          melody:
            'a4:1 c5:1 e5:1 a5:1 fs5:1 a5:1 e5:2 | c5:3 a4:5 | gs4:1 b4:1 d5:1 f5:1 e5:1 f5:1 d5:2 | b4:3 gs4:5 |' +
            'a4:1 b4:1 d5:1 f5:3 e5:1 d5:1 | b4:1 d5:1 gs5:1 f5:1 e5:1 d5:1 b4:2 | c5:1 b4:1 c5:1 e5:1 c5:1 a4:3 | a4:2 -:6',
        },
        b: {
          chords: 'Dm6 | Dm6 | Am6 | Am6 | B7 | B7 | E7b9 | E7b9',
          melody:
            'f5:4 e5:1 d5:3 | b4:3 d5:5 | e5:4 d5:1 c5:3 | a4:6 -:2 |' +
            'ds5:4 cs5:1 b4:3 | a4:3 fs4:5 | e5:1 f5:1 e5:1 d5:1 b4:1 gs4:1 b4:1 d5:1 | e5:4 -:4',
        },
      },
    },
    {
      intro: 'C6 | A7b9 | Dm7 | G7',
      end: 'Dm7 G7 | C6 | C6',
      parts: {
        a: {
          chords: 'C6 | C6 | A7b9 | A7b9 | Dm7 | G7 | C6 | G7',
          melody:
            'g4:1 a4:1 c5:1 e5:3 d5:1 c5:1 | a4:3 g4:5 | g4:1 a4:1 cs5:1 e5:3 d5:1 cs5:1 | bf4:3 a4:5 |' +
            'f4:1 a4:1 d5:1 f5:3 e5:1 d5:1 | b4:1 d5:1 f5:1 e5:1 d5:4 | e5:2 c5:2 g4:4 | -:5 e4:1 f4:1 fs4:1',
        },
        a2: {
          chords: 'C6 | C6 | A7b9 | A7b9 | Dm7 | G7 | C6 | C6',
          melody:
            'g4:1 a4:1 c5:1 e5:3 d5:1 c5:1 | a4:3 g4:5 | g4:1 a4:1 cs5:1 e5:3 d5:1 cs5:1 | bf4:3 a4:5 |' +
            'f4:1 a4:1 d5:1 f5:3 e5:1 d5:1 | b4:1 d5:1 f5:1 e5:1 d5:4 | c5:4 g4:2 e4:2 | c5:2 -:6',
        },
        b: {
          chords: 'E7 | E7 | Am6 | Am6 | D7 | D7 | G7 | G7',
          melody:
            'b4:1 d5:1 e5:1 gs5:5 | e5:3 d5:5 | a4:1 c5:1 e5:1 a5:5 | fs5:3 e5:5 |' +
            'a4:1 c5:1 d5:1 fs5:5 | d5:3 c5:5 | b4:1 d5:1 f5:1 a5:1 g5:4 | f5:2 d5:2 b4:2 g4:2',
        },
      },
    },
    // The fastest one, in D minor.
    {
      tempo: 190,
      intro: 'Dm6 | Dm6 | A7b9 | A7b9',
      end: 'Em7b5 A7b9 | Dm6 | Dm6',
      parts: {
        a: chase,
        a2: closing(chase, 'Dm6 | Dm6', 'f5:1 e5:1 f5:1 a5:1 d5:4 | d5:2 -:6'),
        b: {
          chords: 'D7 | D7 | Gm6 | Gm6 | C7 | C7 | A7b9 | A7b9',
          melody:
            'fs5:4 a5:1 fs5:3 | d5:3 c5:5 | bf4:4 d5:1 g5:3 | e5:6 -:2 |' +
            'e5:4 g5:1 e5:3 | c5:3 bf4:5 | a4:1 bf4:1 a4:1 g4:1 a4:1 cs5:1 e5:1 g5:1 | bf5:4 a5:2 -:2',
        },
      },
    },
    // Sunday in G, the solo guitar has the tune.
    {
      tempo: 164, voice: 'steel',
      intro: 'G6 | E7b9 | Am7 | D7',
      end: 'Am7 D7 | G6 | G6',
      parts: {
        a: sunday,
        a2: closing(sunday, 'G6 | G6', 'b4:1 d5:1 e5:1 d5:1 g5:4 | g5:2 -:6'),
        b: {
          chords: 'B7 | B7 | Em7 | Em7 | A7 | A7 | D7 | D7',
          melody:
            'ds5:1 fs5:1 a5:1 fs5:5 | b4:1 ds5:1 fs5:1 ds5:5 | e5:1 g5:1 b5:1 g5:5 | d5:3 b4:5 |' +
            'cs5:1 e5:1 g5:1 e5:5 | a4:1 cs5:1 e5:1 cs5:5 | d5:1 fs5:1 a5:1 c6:1 b5:1 a5:1 fs5:2 | d5:4 -:4',
        },
      },
    },
    // Slower, in G minor: the last guests are leaving.
    {
      tempo: 126, form: SHORT_FORM, soft: true, level: 1.15,
      intro: 'Gm6 | Gm6 | Am7b5 | D7b9',
      end: 'Am7b5 D7b9 | Gm6 | Gm6',
      parts: {
        a: lament,
        a2: closing(lament, 'Gm6 | Gm6', 'bf4:2 d5:2 g5:4 | g5:2 -:6'),
        b: {
          chords: 'Cm7 | F7 | Bb6 | Eb6 | Am7b5 | D7b9 | Gm6 | D7b9',
          melody:
            'ef5:3 g5:1 ef5:4 | c5:3 ef5:1 a4:4 | d5:3 f5:1 d5:4 | bf4:3 c5:1 g4:4 |' +
            'c5:3 ef5:1 g5:4 | fs5:3 ef5:1 c5:4 | bf4:3 d5:1 g5:4 | a5:3 fs5:1 d5:4',
        },
      },
    },
  ],
  backing: ({ chords, role, soft, random }) => {
    const grip = voicings(chords, 52)
    if (role === 'end') {
      return chords.slice(0, 3).flatMap((c, i) => [
        ...play('chug', 0.15, c.at, i === 2 ? 0.6 : 0.5, ...grip[i]),
        ...(i < 2 ? play('chug', 0.15, c.at + 1, 0.3, ...grip[i]) : play('steel', 0.12, c.at + 2, 5, ...grip[i].map(p => p + 12))),
        ...play('upright', 0.32, c.at, i === 2 ? 1 : 1.6, from(33, c.root)),
      ])
    }
    const out = chords.flatMap((c, i) => {
      const root = from(33, c.root)
      const fifth = root + c.tones[2] > 46 ? root + c.tones[2] - 12 : root + c.tones[2]
      return Array.from({ length: c.beats }, (_, b) => [
        // "La pompe": a ringing beat, then a short dry one.
        ...(soft && b % 2 === 0 ? [] : play('chug', b % 2 ? (soft ? 0.095 : 0.125) : 0.085, c.at + b, b % 2 ? (soft ? 0.3 : 0.16) : 0.5, ...grip[i])),
        ...(b % 2 && !soft && random() < 0.3 ? play('chug', 0.045, c.at + b + 0.5, 0.1, ...grip[i]) : []),
        ...(b % 2 ? [] : play('upright', 0.32, c.at + b, 0.95, b % 4 === 2 ? fifth : root)),
      ]).flat()
    })
    return role === 'intro' ? [...out, ...hits('brush', 0.05, 13, 15)] : out
  },
  lead: (line, { role, turn }) => {
    const guitar = role === 'solo' && turn % 4 < 2
    return guitar ? voiced(line, 'steel', 0.25) : voiced(line.map(n => ({ ...n, length: n.length * 0.94 })), 'clarinet', 0.1)
  },
  soloing: ({ turn, soft }) => ({ calm: soft, ...(turn % 4 < 2 ? { low: 64, high: 86 } : { low: 62, high: 84 }) }),
}
