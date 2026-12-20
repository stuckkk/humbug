import { from, voiced, voicings, type Theme } from '../arrange'
import { hits, play } from '../notes'

/** Late afternoon by the sea: nylon guitar, flute, a shaker. */
export const bossa: Theme = {
  tempo: 126,
  level: 0.76,
  swing: 0.5,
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
      intro: 'Gmaj9 | Em9 | Am9 | D9',
      end: 'Am9 D9 | Gmaj9 | Gmaj9',
      parts: {
        a: {
          chords: 'Gmaj9 | Em9 | Am9 | D9 | Bm7 | E7b9 | Am9 | D9',
          melody:
            '-:2 d5:1 e5:1 d5:3 b4:1 | g4:6 -:2 | -:2 c5:1 d5:1 c5:3 b4:1 | fs4:3 a4:3 c5:2 |' +
            'a4:3 d5:5 | -:1 gs4:1 b4:1 d5:2 f5:3 | e5:3 c5:3 b4:2 | a4:3 fs4:5',
        },
        a2: {
          chords: 'Gmaj9 | Em9 | Am9 | D9 | Bm7 E7b9 | Am9 D9 | Gmaj9 | Gmaj9',
          melody:
            '-:2 d5:1 e5:1 d5:3 b4:1 | g4:6 -:2 | -:2 c5:1 d5:1 c5:3 b4:1 | fs4:3 a4:3 c5:2 |' +
            'a4:3 d5:1 gs4:1 b4:1 d5:2 | c5:3 e5:1 fs4:1 a4:1 c5:2 | b4:8 | -:8',
        },
        b: {
          chords: 'Cmaj9 | F9 | Bm7 | E7b9 | Am9 | Cm6 | Bm7 E7b9 | Am9 D9',
          melody:
            'e5:3 d5:3 b4:2 | c5:3 a4:3 g4:2 | -:2 d5:1 e5:1 fs5:3 d5:1 | f5:3 d5:3 b4:2 |' +
            'e5:3 c5:3 a4:2 | ef5:3 c5:3 a4:2 | d5:3 b4:1 gs4:4 | a4:3 c5:1 fs4:4',
        },
      },
    },
    {
      intro: 'Am9 | Dm9 | Bm7b5 | E7b9',
      end: 'Bm7b5 E7b9 | Am9 | Am9',
      parts: {
        a: {
          chords: 'Am9 | Am9 | Dm9 | E7b9 | Am9 | Fmaj7 | Bm7b5 | E7b9',
          melody:
            'e5:5 d5:1 c5:2 | b4:6 -:2 | -:2 f4:1 a4:1 c5:1 e5:3 | d5:3 b4:1 gs4:4 |' +
            '-:2 a4:1 b4:1 c5:1 e5:3 | e5:3 c5:3 a4:2 | d5:3 f5:3 a4:2 | gs4:3 b4:5',
        },
        a2: {
          chords: 'Am9 | Am9 | Dm9 | E7b9 | Am9 | Fmaj7 | Bm7b5 E7b9 | Am9',
          melody:
            'e5:5 d5:1 c5:2 | b4:6 -:2 | -:2 f4:1 a4:1 c5:1 e5:3 | d5:3 b4:1 gs4:4 |' +
            '-:2 a4:1 b4:1 c5:1 e5:3 | e5:3 c5:3 a4:2 | d5:3 a4:1 gs4:4 | a4:8',
        },
        b: {
          chords: 'Dm9 | G9 | Cmaj9 | Fmaj7 | Bm7b5 | E7b9 | Am9 | A7b9',
          melody:
            'f5:3 e5:3 c5:2 | b4:3 a4:5 | -:2 g4:1 b4:1 d5:1 e5:3 | c5:3 a4:5 |' +
            '-:2 b4:1 d5:1 f5:1 a5:3 | gs5:3 f5:1 d5:2 b4:2 | c5:3 a4:5 | -:2 a4:1 cs5:1 e5:1 g5:3',
        },
      },
    },
  ],
  backing: ({ chords, role, bars, random }) => {
    const guitar = voicings(chords, 54)
    if (role === 'end') {
      return chords.slice(0, 3).flatMap((c, i) => [
        // The last chord is rolled from the bottom up.
        ...guitar[i].flatMap((p, k) => play('nylon', 0.17, c.at + (i === 2 ? k * 0.12 : 0), i === 2 ? 7 : 1.8, p)),
        ...play('upright', 0.26, c.at, i === 2 ? 6 : 1.8, from(31, c.root)),
      ])
    }
    const out = chords.flatMap((c, i) => {
      const root = from(33, c.root)
      const fifth = c.tones[2] + root > 47 ? root + c.tones[2] - 12 : root + c.tones[2]
      const bass = c.beats === 4 ? [...play('upright', 0.28, c.at, 1.4, root), ...play('upright', 0.2, c.at + 1.5, 0.45, root), ...play('upright', 0.28, c.at + 2, 1.4, fifth), ...play('upright', 0.2, c.at + 3.5, 0.45, fifth)] : [...play('upright', 0.28, c.at, 1.4, root), ...play('upright', 0.2, c.at + 1.5, 0.45, fifth)]
      // The guitar's two-bar pattern leans over the bar line.
      const pattern = Math.floor(c.at / 4) % 2 ? [0.5, 1.5, 2, 3] : [0, 1, 2.5, 3.5]
      const offset = c.at % 4
      const strums = pattern.filter(t => t >= offset && t < offset + c.beats).flatMap(t => play('nylon', 0.1 + (random() < 0.3 ? 0.02 : 0), c.at - offset + t, 0.7, ...guitar[i]))
      return [...bass, ...strums]
    })
    for (let bar = 0; bar < bars; bar++) {
      const b = bar * 4
      if (role === 'intro' && bar < 2) continue
      for (let i = 0; i < 8; i++) out.push(...hits('shaker', i % 2 ? 0.022 : 0.035, b + i / 2))
      out.push(...hits('rim', 0.07, ...(bar % 2 ? [b + 1, b + 2.5] : [b, b + 1.5, b + 3])), ...hits('kick', 0.07, b, b + 2))
    }
    return out
  },
  lead: (line, { role, turn }) => (role === 'solo' && turn % 2 === 0 ? voiced(line, 'nylon', 0.26) : voiced(line, 'flute', 0.105)),
  soloing: ({ turn }) => (turn % 2 === 0 ? { low: 60, high: 81, calm: false } : { low: 67, high: 88, calm: true }),
}
