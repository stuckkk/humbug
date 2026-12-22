import { closing, from, voiced, voicings, SHORT_FORM, type Theme, type Written } from '../arrange'
import { hits, play } from '../notes'

const window: Written = {
  chords: 'Gm9 | C13 | Fmaj9 | Dm9 | Gm9 | A7b9 | Dm9 | Dm9',
  melody:
    '-:2 d5:1 f5:1 a5:3 f5:1 | e5:5 d5:1 c5:2 | -:2 c5:1 e5:1 g5:3 e5:1 | f5:3 d5:5 |' +
    '-:2 bf4:1 d5:1 f5:3 d5:1 | cs5:3 bf4:1 g4:4 | a4:8 | -:8',
}

const tram: Written = {
  chords: 'Amaj9 | G#m7 | F#m9 | B13 | Amaj9 | G#m7 | C#m9 | C#m9',
  melody:
    'e5:3 cs5:3 b4:2 | ds5:3 b4:5 | cs5:3 a4:3 gs4:2 | b4:6 -:2 |' +
    'e5:3 cs5:3 e5:2 | fs5:3 ds5:1 b4:4 | gs4:3 b4:1 cs5:4 | -:8',
}

const embers: Written = {
  chords: 'Fm9 | Fm9 | Dbmaj9 | Eb13 | Fm9 | Fm9 | Dbmaj9 | C7b9',
  melody:
    'c5:4 af4:2 g4:2 | -:2 af4:1 c5:1 ef5:4 | f5:3 ef5:1 c5:4 | bf4:6 -:2 |' +
    'c5:4 af4:2 g4:2 | -:2 c5:1 ef5:1 g5:4 | f5:3 ef5:1 af4:4 | g4:6 -:2',
}

/** Rain on the window, a worn record: warm electric piano over slow drums. */
export const lofi: Theme = {
  tempo: 76,
  level: 1.15,
  swing: 0.58,
  fine: true,
  pause: 1,
  form: [
    ['intro', 'intro'],
    ['a', 'head'], ['b', 'head'], ['a2', 'head'],
    ['a', 'solo'], ['b', 'head'], ['a2', 'head'],
    ['end', 'end'],
  ],
  tunes: [
    {
      intro: 'Abmaj9 | Gm7 | Cm9 | Bb13',
      end: 'Fm9 Bb13 | Ebmaj9 | Ebmaj9',
      parts: {
        a: {
          chords: 'Abmaj9 | Gm7 | Cm9 | Ebmaj9 | Abmaj9 | G7b9 | Cm9 | Bb13',
          melody:
            '-:2 c5:1 ef5:1 g5:2 f5:1 ef5:1 | d5:5 bf4:3 | -:2 c5:1 d5:1 ef5:2 d5:1 c5:1 | bf4:6 -:2 |' +
            '-:2 c5:1 ef5:1 g5:2 f5:1 ef5:1 | f5:3 d5:1 b4:4 | c5:3 g4:5 | -:8',
        },
        a2: {
          chords: 'Abmaj9 | Gm7 | Cm9 | Ebmaj9 | Abmaj9 | G7b9 | Cm9 | Cm9',
          melody:
            '-:2 c5:1 ef5:1 g5:2 f5:1 ef5:1 | d5:5 bf4:3 | -:2 c5:1 d5:1 ef5:2 d5:1 c5:1 | bf4:6 -:2 |' +
            'c5:4 ef5:2 c5:2 | b4:3 d5:1 af4:4 | g4:8 | -:8',
        },
        b: {
          chords: 'Fm9 | Bb13 | Ebmaj9 | Cm9 | Fm9 | G7b9 | Cm9 | Cm9',
          melody:
            'af4:3 c5:1 ef5:4 | d5:3 c5:1 g4:4 | -:2 g4:1 bf4:1 d5:4 | ef5:3 d5:1 bf4:4 |' +
            'af4:3 c5:1 g5:4 | f5:2 d5:2 af4:2 b4:2 | c5:8 | -:8',
        },
      },
    },
    {
      intro: 'Fmaj9 | Em7 | Dm9 | Cmaj9',
      end: 'Dm9 G13 | Cmaj9 | Cmaj9',
      parts: {
        a: {
          chords: 'Fmaj9 | Em7 | Dm9 | Cmaj9 | Fmaj9 | E7b9 | Am9 | Am9',
          melody:
            '-:1 e5:2 c5:1 a4:4 | -:1 d5:2 b4:1 g4:4 | -:1 c5:2 a4:1 f4:2 a4:2 | b4:3 g4:5 |' +
            '-:1 e5:2 c5:1 a4:2 c5:2 | d5:3 b4:1 gs4:4 | a4:3 b4:1 c5:4 | -:8',
        },
        a2: {
          chords: 'Fmaj9 | Em7 | Dm9 | Cmaj9 | Fmaj9 | E7b9 | Am9 | Am9',
          melody:
            '-:1 e5:2 c5:1 a4:4 | -:1 d5:2 b4:1 g4:4 | -:1 c5:2 a4:1 f4:2 a4:2 | b4:3 g4:5 |' +
            'a4:4 c5:2 e5:2 | d5:3 b4:1 gs4:4 | a4:8 | -:8',
        },
        b: {
          chords: 'Dm9 | G13 | Cmaj9 | Am9 | Dm9 | G13 | E7b9 | Am9',
          melody:
            'f5:4 e5:2 c5:2 | e5:3 d5:1 b4:4 | d5:4 b4:2 g4:2 | c5:6 -:2 |' +
            'f5:4 e5:2 c5:2 | a4:3 b4:1 e5:4 | d5:3 f5:1 gs4:4 | a4:8',
        },
      },
    },
    // Flute in D minor.
    {
      tempo: 72, voice: 'flute', level: 0.87,
      intro: 'Bbmaj9 | Am7 | Gm9 | C13',
      end: 'Gm9 A7b9 | Dm9 | Dm9',
      parts: {
        a: window,
        a2: closing(window, 'A7b9 | Dm9 | Dm9', 'cs5:3 e5:1 g4:4 | f4:3 a4:5 | -:8'),
        b: {
          chords: 'Bbmaj9 | Am7 | Gm9 | C13 | Bbmaj9 | Am7 D7b9 | Gm9 | C13',
          melody:
            'd5:3 f5:1 a5:4 | g5:3 e5:1 c5:4 | bf4:3 d5:1 f5:4 | e5:3 d5:1 bf4:4 |' +
            'd5:3 c5:1 a4:4 | c5:2 e5:2 ef5:2 c5:2 | bf4:8 | -:8',
        },
      },
    },
    // A little brighter, in A: the first tram of the day.
    {
      tempo: 84, form: SHORT_FORM,
      intro: 'Amaj9 | G#m7 | F#m9 | B13',
      end: 'F#m9 B13 | Emaj9 | Emaj9',
      parts: {
        a: tram,
        a2: closing(tram, 'G#m7 | C#m9 | C#m9', 'ds5:3 b4:1 gs4:4 | cs5:8 | -:8'),
        b: {
          chords: 'F#m9 | G#m7 | Amaj9 | B13 | F#m9 | G#m7 | Amaj9 | B13',
          melody:
            '-:2 a4:1 cs5:1 e5:3 cs5:1 | -:2 b4:1 ds5:1 fs5:3 ds5:1 | -:2 cs5:1 e5:1 gs5:3 e5:1 | fs5:3 ds5:1 cs5:4 |' +
            'a4:3 gs4:1 cs5:4 | b4:3 ds5:1 gs4:4 | a4:3 b4:1 e5:4 | ds5:6 -:2',
        },
      },
    },
    // Dark and slow in F minor, a trumpet two rooms away.
    {
      tempo: 66, voice: 'trumpet', soft: true,
      intro: 'Fm9 | Fm9 | Dbmaj9 | C7b9',
      end: 'Dbmaj9 C7b9 | Fm9 | Fm9',
      parts: {
        a: embers,
        a2: closing(embers, 'Dbmaj9 C7b9 | Fm9', 'f5:2 ef5:2 e5:2 c5:2 | f4:3 af4:5'),
        b: {
          chords: 'Bbm9 | Eb13 | Abmaj9 | Dbmaj9 | Bbm9 | C7b9 | Fm9 | Fm9',
          melody:
            'df5:3 f5:1 af5:4 | g5:3 f5:1 ef5:4 | c5:3 ef5:1 g5:4 | f5:3 ef5:1 c5:4 |' +
            'bf4:3 df5:1 f5:4 | e5:3 df5:1 bf4:4 | af4:3 g4:1 c5:4 | -:8',
        },
      },
    },
  ],
  backing: ({ chords, role, bars, progress, soft, random }) => {
    const beats = bars * 4
    const keys = voicings(chords, 53)
    // The record crackles all the way through.
    const out = Array.from({ length: Math.round(beats * 1.1) }, () => hits('crackle', 0.008 + random() * 0.02, random() * beats)).flat()
    chords.forEach((c, i) => {
      const last = role === 'end' && i >= 2
      if (last && i > 2) return
      out.push(...play('rhodes', 0.075, c.at, last ? 7.5 : c.beats * 0.9, ...keys[i]))
      if (!last && c.beats === 4 && random() < 0.6) out.push(...play('rhodes', 0.04, c.at + 2.5, 1, ...keys[i].slice(1)))
      {
        const root = from(34, c.root)
        out.push(...play('bass', 0.24, c.at, last ? 6 : 1.4, root))
        if (!last) out.push(...play('bass', 0.18, c.at + c.beats - 1.25, 0.5, root), ...(c.beats === 4 ? play('bass', 0.2, c.at + 1.75, 0.9, root + c.tones[2]) : []))
      }
    })
    if (role === 'end') return out
    // The intro only hints at the beat.
    if (role === 'intro') return [...out, ...Array.from({ length: bars * 4 }, (_, i) => hits('hat', i % 2 ? 0.03 : 0.045, i)).flat()]
    for (let bar = 0; bar < bars; bar++) {
      const b = bar * 4
      // The drums drop out for the last bar of a section now and then.
      if (bar === bars - 1 && random() < 0.5) {
        out.push(...hits('kick', 0.3, b), ...hits('snare', 0.06, b + 3, b + 3.5, b + 3.75))
        continue
      }
      if (soft) {
        // Half as many beats: the snare only answers once a bar.
        out.push(...hits('kick', 0.28, b, b + 1.75), ...hits('rim', 0.09, b + 2), ...hits('hat', 0.03, b, b + 1, b + 2, b + 3))
        continue
      }
      out.push(...hits('kick', 0.32, b, b + 2.5), ...hits('snare', 0.13, b + 1, b + 3))
      if (random() < 0.4) out.push(...hits('kick', 0.2, b + 1.75))
      for (let i = 0; i < 8; i++) if (progress > 0.2 || i % 2 === 0) out.push(...hits('hat', i % 2 ? 0.035 : 0.055, b + i / 2))
      if (random() < 0.3) out.push(...hits('hat', 0.03, b + 3.75))
    }
    return out
  },
  lead: (line, { role, turn }) => (role === 'solo' ? voiced(line, 'nylon', 0.22) : voiced(line, turn % 2 ? 'vibes' : 'rhodes', turn % 2 ? 0.13 : 0.15)),
  soloing: () => ({ low: 62, high: 81, calm: true }),
}
