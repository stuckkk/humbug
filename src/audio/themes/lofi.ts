import { from, voiced, voicings, type Theme } from '../arrange'
import { hits, play } from '../notes'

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
  ],
  backing: ({ chords, role, bars, progress, random }) => {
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
