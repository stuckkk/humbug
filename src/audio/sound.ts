import { getSettings } from '../settings/clientSettings'
import { audioContext } from './context'

/**
 * What can be heard at the table, all synthesised (no sound files). What hands do with cards is paper and
 * wood; only your turn and the end of a round or session are tones.
 */
export const CUES = ['deal', 'card', 'beat', 'trick', 'take', 'lift', 'bid', 'pass', 'call', 'turn', 'round', 'win'] as const
export type Cue = (typeof CUES)[number]

export interface CueOptions {
  /** Seconds from now. */
  after?: number
  /** Where it happens, from −1 (left) to 1 (right). */
  pan?: number
  /** How many cards it is about, for dealing and picking up. */
  cards?: number
}

/** A little different every time, as by hand. */
const about = (value: number, spread = 0.1): number => value * (1 + (Math.random() * 2 - 1) * spread)

const noises = new WeakMap<BaseAudioContext, AudioBuffer>()
function noiseOf(ac: BaseAudioContext): AudioBuffer {
  let noise = noises.get(ac)
  if (!noise) {
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noises.set(ac, noise)
  }
  return noise
}

interface Hiss {
  from: number
  /** The filter glides here, as when something moves away. */
  to?: number
  q?: number
  length: number
  gain: number
  /** Part of the length until it is loudest: 0 for a click, more for a slide. */
  rise?: number
}

/** Filtered noise: paper, and the click at the start of anything hard. */
function hiss(ac: BaseAudioContext, out: AudioNode, at: number, { from, to = from, q = 0.9, length, gain, rise = 0 }: Hiss): void {
  const source = ac.createBufferSource()
  source.buffer = noiseOf(ac)
  source.loop = true
  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(from, at)
  filter.frequency.exponentialRampToValueAtTime(to, at + length)
  const amp = ac.createGain()
  const top = at + Math.max(0.001, rise * length)
  amp.gain.setValueAtTime(0, at)
  amp.gain.linearRampToValueAtTime(gain, top)
  amp.gain.exponentialRampToValueAtTime(0.0005, at + length)
  source.connect(filter).connect(amp).connect(out)
  source.start(at, Math.random() * 0.9)
  source.stop(at + length + 0.02)
}

/** The table top, struck: two short, dull tones that sag a little. */
function wood(ac: BaseAudioContext, out: AudioNode, at: number, freq: number, length: number, gain: number): void {
  for (const [ratio, level, ring] of [[1, 1, 1], [2.31, 0.4, 0.55]]) {
    const osc = ac.createOscillator()
    const amp = ac.createGain()
    osc.frequency.setValueAtTime(freq * ratio * 1.25, at)
    osc.frequency.exponentialRampToValueAtTime(freq * ratio, at + 0.018)
    amp.gain.setValueAtTime(0, at)
    amp.gain.linearRampToValueAtTime(gain * level, at + 0.0015)
    amp.gain.exponentialRampToValueAtTime(0.0005, at + length * ring)
    osc.connect(amp).connect(out)
    osc.start(at)
    osc.stop(at + length + 0.02)
  }
}

/** A struck bar, like a kalimba. */
function bar(ac: BaseAudioContext, out: AudioNode, at: number, freq: number, length: number, gain: number): void {
  for (const [ratio, level, ring] of [[1, 1, 1], [5.4, 0.12, 0.12]]) {
    const osc = ac.createOscillator()
    const amp = ac.createGain()
    osc.type = ratio === 1 ? 'triangle' : 'sine'
    osc.frequency.value = freq * ratio
    amp.gain.setValueAtTime(0, at)
    amp.gain.linearRampToValueAtTime(gain * level, at + 0.005)
    amp.gain.exponentialRampToValueAtTime(0.0001, at + length * ring)
    osc.connect(amp).connect(out)
    osc.start(at)
    osc.stop(at + length + 0.05)
  }
}

/** A card slides over the table. */
const slide = (ac: BaseAudioContext, out: AudioNode, at: number, gain: number, length = 0.09): void =>
  hiss(ac, out, at, { from: about(3400), to: about(1900), length: about(length), gain, rise: 0.55, q: 0.7 })

/** A card is put down flat. */
function snap(ac: BaseAudioContext, out: AudioNode, at: number, gain: number, freq = 190): void {
  hiss(ac, out, at, { from: about(2600), length: 0.022, gain: gain * 0.9, q: 0.6 })
  hiss(ac, out, at, { from: about(820), length: 0.05, gain: gain * 0.8, q: 1 })
  wood(ac, out, at, about(freq), 0.075, gain * 0.55)
}

/** Knuckles on the table. */
function knock(ac: BaseAudioContext, out: AudioNode, at: number, gain: number, freq = 230): void {
  hiss(ac, out, at, { from: about(1300), length: 0.014, gain: gain * 0.5 })
  wood(ac, out, at, about(freq, 0.04), 0.11, gain)
}

/** Puts a cue on the clock of any audio context, from second `at` on. */
export function sound(ac: BaseAudioContext, out: AudioNode, cue: Cue, at: number, cards = 0): void {
  switch (cue) {
    case 'deal': {
      // Two packets riffled together, closed up, then card after card around the table.
      const flicks = 22
      for (let i = 0; i < flicks; i++) {
        const x = i / flicks
        hiss(ac, out, at + 0.42 * x ** 0.8 + Math.random() * 0.006, { from: about(3200 + x * 900, 0.15), length: 0.016, gain: about(0.16 + 0.12 * Math.sin(x * Math.PI), 0.3), q: 0.8 })
      }
      knock(ac, out, at + 0.5, 0.12, 260)
      for (let i = 0; i < Math.min(12, Math.max(4, cards)); i++) {
        const t = at + 0.66 + i * 0.072 + Math.random() * 0.012
        slide(ac, out, t, 0.2, 0.06)
        hiss(ac, out, t + 0.045, { from: about(1500), length: 0.02, gain: 0.16 })
      }
      break
    }
    case 'card':
      slide(ac, out, at, 0.16, 0.06)
      snap(ac, out, at + 0.04, about(0.42, 0.15))
      break
    case 'beat':
      // Slapped on top of the other card.
      snap(ac, out, at, 0.55, 150)
      hiss(ac, out, at + 0.012, { from: about(1700), length: 0.07, gain: 0.3, q: 0.5 })
      break
    case 'trick':
      // Pushed together and drawn in.
      snap(ac, out, at, 0.12, 240)
      hiss(ac, out, at + 0.05, { from: 2600, to: 900, length: about(0.3), gain: 0.3, rise: 0.4, q: 0.6 })
      snap(ac, out, at + 0.31, 0.2, 170)
      break
    case 'take': {
      // Card after card scraped up from the table and squared.
      const n = Math.min(9, Math.max(3, cards))
      for (let i = 0; i < n; i++) slide(ac, out, at + i * 0.055 + Math.random() * 0.015, about(0.24, 0.25), 0.11)
      const end = at + n * 0.055 + 0.12
      knock(ac, out, end, 0.14, 300)
      knock(ac, out, end + 0.11, 0.1, 320)
      break
    }
    case 'lift':
      slide(ac, out, at, 0.24, 0.13)
      slide(ac, out, at + 0.1, 0.2, 0.12)
      break
    case 'bid':
      knock(ac, out, at, 0.26, 330)
      break
    case 'pass':
      // Two knocks: "not me", as at any card table.
      knock(ac, out, at, 0.3, 215)
      knock(ac, out, at + 0.135, 0.24, 205)
      break
    case 'call':
      // A fist, and the glasses on the table hear it too.
      knock(ac, out, at, 0.75, 105)
      hiss(ac, out, at, { from: 420, length: 0.09, gain: 0.5, q: 0.7 })
      wood(ac, out, at + 0.03, 1870, 0.2, 0.025)
      wood(ac, out, at + 0.05, 2430, 0.16, 0.018)
      break
    case 'turn':
      bar(ac, out, at, 392, 0.45, 0.1)
      bar(ac, out, at + 0.11, 523.3, 0.6, 0.09)
      break
    case 'round':
      for (const [i, f] of [392, 493.9, 587.3].entries()) bar(ac, out, at + i * 0.1, f, 0.8, 0.085)
      break
    case 'win':
      for (const [i, f] of [392, 493.9, 587.3, 784, 987.8].entries()) bar(ac, out, at + i * 0.11, f, 1.1, 0.08)
      for (const f of [392, 587.3, 784]) bar(ac, out, at + 0.62, f, 1.8, 0.06)
      break
  }
}

/** Every cue goes through here: many cards at once must not overload the speaker. */
const outputs = new WeakMap<BaseAudioContext, AudioNode>()
function outputOf(ac: BaseAudioContext): AudioNode {
  let out = outputs.get(ac)
  if (!out) {
    const limiter = ac.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.attack.value = 0.002
    limiter.release.value = 0.12
    limiter.connect(ac.destination)
    outputs.set(ac, (out = limiter))
  }
  return out
}

/** Longer than this after the event, a sound would only confuse. */
const STALE_MS = 400

export function play(cue: Cue, { after = 0, pan = 0, cards }: CueOptions = {}): void {
  const ac = getSettings().sound ? audioContext() : null
  if (!ac) return
  const start = () => {
    const place = ac.createStereoPanner()
    place.pan.value = pan * 0.6
    place.connect(outputOf(ac))
    sound(ac, place, cue, ac.currentTime + 0.01 + after, cards)
    setTimeout(() => place.disconnect(), (after + 4) * 1000)
  }
  if (ac.state === 'running') return start()
  // The clock stands still until the page was touched: without this, everything missed would sound at once.
  const asked = performance.now()
  ac.resume().then(() => performance.now() - asked < STALE_MS && start(), () => {})
}
