import type { Note, Voice } from './notes'

const frequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12)

/** Where the players sit, from −1 (left) to 1 (right); the others are in the middle. */
const PLACE: Partial<Record<Voice, number>> = {
  rhodes: -0.25, vibes: 0.3, nylon: -0.3, steel: 0.28, chug: -0.35, twang: -0.35, flute: 0.2, clarinet: 0.18, trumpet: 0.15,
  hat: 0.3, ride: 0.35, brush: 0.15, swish: 0.1, shaker: 0.4, rim: -0.2,
}

/** Things worth computing once for each audio context. */
interface Kit {
  noise: AudioBuffer
  strings: Map<string, AudioBuffer>
  reed: PeriodicWave
}

const kits = new WeakMap<BaseAudioContext, Kit>()
function kitOf(ac: BaseAudioContext): Kit {
  let kit = kits.get(ac)
  if (!kit) {
    const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    // A clarinet is nearly all odd harmonics.
    const harmonics = new Float32Array([0, 1, 0.04, 0.42, 0.06, 0.2, 0.06, 0.1, 0.04, 0.05])
    kit = { noise, strings: new Map(), reed: ac.createPeriodicWave(new Float32Array(harmonics.length), harmonics) }
    kits.set(ac, kit)
  }
  return kit
}

interface StringKind {
  seconds: number
  /** 0 dull to 1 bright: how hard the string is plucked. */
  bright: number
  /** How long it rings. */
  ring: number
}
const STRINGS: Record<'nylon' | 'steel' | 'chug' | 'twang', StringKind> = {
  nylon: { seconds: 2.4, bright: 0.28, ring: 1.7 },
  steel: { seconds: 2.2, bright: 0.62, ring: 1.5 },
  chug: { seconds: 0.9, bright: 0.5, ring: 0.7 },
  twang: { seconds: 3.2, bright: 0.42, ring: 2.8 },
}

/** A plucked string after Karplus and Strong: a burst of noise going round in a loop that dulls it. */
export function pluckString(rate: number, freq: number, { seconds, bright, ring }: StringKind, random: () => number = Math.random): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.floor(rate * seconds))
  const period = rate / freq
  const burst = Math.round(period)
  const input = new Float32Array(burst)
  let soft = 0
  let mean = 0
  for (let i = 0; i < burst; i++) {
    soft += (bright + 0.08) * (random() * 2 - 1 - soft)
    input[i] = soft
    mean += soft / burst
  }
  // Plucked a fifth of the way along, which takes out some harmonics.
  const pick = Math.round(burst / 5)
  // The loop's filter averages two samples, which is worth half a sample of delay.
  const delay = period - 0.5
  const whole = Math.floor(delay)
  const part = delay - whole
  const loss = 0.001 ** (period / rate / ring)
  let peak = 0
  const read = (i: number) => (i < 0 ? 0 : out[i])
  for (let i = 0; i < out.length; i++) {
    const x = i < burst ? input[i] - mean - (i >= pick ? (input[i - pick] - mean) * 0.7 : 0) : 0
    const a = read(i - whole) * (1 - part) + read(i - whole - 1) * part
    const b = read(i - whole - 1) * (1 - part) + read(i - whole - 2) * part
    out[i] = x + loss * 0.5 * (a + b)
    peak = Math.max(peak, Math.abs(out[i]))
  }
  if (peak > 0) for (let i = 0; i < out.length; i++) out[i] /= peak
  return out
}

/** One seat for each instrument that is not in the middle, shared by all its notes. */
const seats = new WeakMap<AudioNode, Map<Voice, AudioNode>>()
function seatOf(ac: BaseAudioContext, out: AudioNode, voice: Voice): AudioNode {
  const place = PLACE[voice]
  if (!place) return out
  let map = seats.get(out)
  if (!map) seats.set(out, (map = new Map()))
  let seat = map.get(voice)
  if (!seat) {
    const pan = ac.createStereoPanner()
    pan.pan.value = place
    pan.connect(out)
    map.set(voice, (seat = pan))
  }
  return seat
}

/** Plays one note on one of the built-in instruments; `length` in seconds. */
export function playNote(ac: BaseAudioContext, out: AudioNode, note: Note, start: number, length: number): void {
  const f = frequency(note.midi)
  const amp = ac.createGain()
  amp.connect(seatOf(ac, out, note.voice))

  const filter = (type: BiquadFilterType, cutoff: number, to: AudioNode = amp, q?: number) => {
    const node = ac.createBiquadFilter()
    node.type = type
    node.frequency.value = cutoff
    if (q !== undefined) node.Q.value = q
    node.connect(to)
    return node
  }
  const osc = (type: OscillatorType | PeriodicWave, freq: number, to: AudioNode | AudioParam, end: number, level = 1, detune = 0) => {
    const node = ac.createOscillator()
    const gain = ac.createGain()
    if (type instanceof PeriodicWave) node.setPeriodicWave(type)
    else node.type = type
    node.frequency.value = freq
    node.detune.value = detune
    gain.gain.value = level
    node.connect(gain)
    if (to instanceof AudioNode) gain.connect(to)
    else gain.connect(to)
    node.start(start)
    node.stop(end)
    return { node, gain }
  }
  /** Held while the note lasts, like a bow or bellows. */
  const hold = (attack: number, release: number): number => {
    const until = Math.max(start + attack, start + length - release)
    amp.gain.setValueAtTime(0, start)
    amp.gain.linearRampToValueAtTime(note.gain, start + attack)
    amp.gain.setValueAtTime(note.gain, until)
    amp.gain.linearRampToValueAtTime(0, until + release)
    return Math.max(start + attack + release, start + length) + 0.05
  }
  /** Struck or plucked: loud at once, then dying away. */
  const strike = (decay: number, attack = 0.006): number => {
    amp.gain.setValueAtTime(0, start)
    amp.gain.linearRampToValueAtTime(note.gain, start + attack)
    amp.gain.exponentialRampToValueAtTime(0.0001, start + decay)
    return start + decay + 0.02
  }
  /** A swaying pitch that sets in once the note stands. */
  const vibrato = (targets: OscillatorNode[], rate: number, cents: number, end: number) => {
    if (length < 0.35) return
    const { gain } = osc('sine', rate, targets[0].detune, end, 0)
    for (const t of targets.slice(1)) gain.connect(t.detune)
    gain.gain.setValueAtTime(0, start + 0.18)
    gain.gain.linearRampToValueAtTime(cents, start + Math.min(0.7, length))
  }
  const noise = (to: AudioNode, seconds: number) => {
    const source = ac.createBufferSource()
    source.buffer = kitOf(ac).noise
    source.loop = true
    source.connect(to)
    source.start(start, (start * 7.13) % 0.9)
    source.stop(start + seconds)
  }
  /** A string that rings for the length of the note and is then damped. */
  const string = (kind: keyof typeof STRINGS, to: AudioNode, damp: number): number => {
    const { strings } = kitOf(ac)
    const key = `${kind}${note.midi}`
    let buffer = strings.get(key)
    if (!buffer) {
      const data = pluckString(ac.sampleRate, f, STRINGS[kind])
      buffer = ac.createBuffer(1, data.length, ac.sampleRate)
      buffer.copyToChannel(data, 0)
      strings.set(key, buffer)
    }
    const source = ac.createBufferSource()
    source.buffer = buffer
    source.connect(to)
    const until = start + Math.min(length, STRINGS[kind].seconds - damp - 0.02)
    amp.gain.setValueAtTime(note.gain, start)
    amp.gain.setValueAtTime(note.gain, until)
    amp.gain.linearRampToValueAtTime(0, until + damp)
    source.start(start)
    source.stop(until + damp + 0.01)
    return until + damp
  }

  switch (note.voice) {
    case 'pad': {
      const end = hold(Math.min(1.2, length / 3), Math.min(1.4, length / 3))
      const soft = filter('lowpass', 900)
      osc('sawtooth', f, soft, end, 0.5, -7)
      osc('sawtooth', f, soft, end, 0.5, 7)
      break
    }
    case 'bell': {
      const end = strike(Math.max(1.4, length * 1.6))
      osc('sine', f, amp, end)
      osc('sine', f * 3.01, amp, end, 0.14)
      break
    }
    case 'pluck': {
      const end = strike(0.35 + length * 0.5)
      osc('triangle', f, filter('lowpass', Math.min(5000, f * 5)), end)
      break
    }
    case 'bass': {
      const end = strike(0.3 + length * 0.9)
      osc('sine', f, amp, end)
      osc('triangle', f, amp, end, 0.35)
      break
    }
    case 'rhodes': {
      // One sine shaking another gives the body, a short high one the hammer on the tine.
      const ring = Math.min(5, 0.5 + length * 1.1)
      const end = strike(ring, 0.004)
      const { node } = osc('sine', f, amp, end)
      const { gain } = osc('sine', f, node.frequency, end, 0)
      gain.gain.setValueAtTime(f * Math.min(1.1, 0.5 + note.gain * 4), start)
      gain.gain.exponentialRampToValueAtTime(f * 0.12, start + Math.min(0.7, ring))
      const tine = osc('sine', Math.min(f * 7, 9000), amp, start + 0.12, 0)
      tine.gain.gain.setValueAtTime(0.12, start)
      tine.gain.gain.exponentialRampToValueAtTime(0.001, start + 0.1)
      if (ring > 2.5) osc('sine', 4.6, amp.gain, end, note.gain * 0.06)
      break
    }
    case 'vibes': {
      const end = strike(Math.min(3.2, 0.9 + length * 1.3), 0.003)
      // The motor under the bars makes the sound breathe.
      const breath = ac.createGain()
      breath.gain.value = 0.85
      breath.connect(amp)
      osc('sine', 5.2, breath.gain, end, 0.15)
      osc('sine', f, breath, end)
      const over = osc('sine', f * 4, breath, end, 0)
      over.gain.gain.setValueAtTime(0.22, start)
      over.gain.gain.exponentialRampToValueAtTime(0.001, start + 0.7)
      break
    }
    case 'upright': {
      const end = strike(0.35 + length * 1.1, 0.01)
      const body = filter('lowpass', 900)
      body.frequency.setValueAtTime(1100, start)
      body.frequency.exponentialRampToValueAtTime(260, start + 0.3)
      osc('triangle', f, body, end, 0.9)
      osc('sawtooth', f, body, end, 0.22)
      osc('sine', f, amp, end, 0.5)
      const finger = ac.createGain()
      finger.gain.setValueAtTime(0.25, start)
      finger.gain.exponentialRampToValueAtTime(0.001, start + 0.05)
      finger.connect(amp)
      noise(filter('bandpass', 700, finger, 0.8), 0.06)
      break
    }
    case 'nylon':
      string('nylon', filter('lowpass', 3200), 0.12)
      break
    case 'steel':
      string('steel', filter('highpass', 180), 0.07)
      break
    case 'chug':
      string('chug', filter('highpass', 220), 0.05)
      break
    case 'twang': {
      const shake = ac.createGain()
      shake.gain.value = 0.72
      shake.connect(amp)
      const until = string('twang', filter('lowpass', 2600, shake), 0.3)
      osc('sine', 5.4, shake.gain, until, 0.28)
      break
    }
    case 'flute': {
      const end = hold(0.06, 0.09)
      const a = osc('sine', f, amp, end)
      const b = osc('sine', f * 2, amp, end, 0.16)
      const c = osc('sine', f * 3, amp, end, 0.05)
      vibrato([a.node, b.node, c.node], 5.1, 14, end)
      const air = ac.createGain()
      air.gain.value = 0.1
      air.connect(amp)
      noise(filter('bandpass', f * 2, air, 1.5), end - start)
      break
    }
    case 'clarinet': {
      const end = hold(0.03, 0.05)
      const { node } = osc(kitOf(ac).reed, f, filter('lowpass', 2600), end)
      node.detune.setValueAtTime(-35, start)
      node.detune.linearRampToValueAtTime(0, start + 0.06)
      vibrato([node], 5.8, 12, end)
      break
    }
    case 'trumpet': {
      // The mute swallows the low end and leaves a nasal edge.
      const end = hold(0.05, 0.08)
      const tone = filter('lowpass', 3400)
      tone.frequency.setValueAtTime(900, start)
      tone.frequency.linearRampToValueAtTime(3400, start + 0.12)
      const edge = filter('peaking', 1700, tone, 1.6)
      edge.gain.value = 11
      const { node } = osc('sawtooth', f, filter('highpass', 520, edge), end, 0.55)
      node.detune.setValueAtTime(-40, start)
      node.detune.linearRampToValueAtTime(0, start + 0.08)
      vibrato([node], 5.3, 16, end)
      break
    }
    case 'kick': {
      const end = strike(0.24, 0.003)
      const { node } = osc('sine', 110, amp, end)
      node.frequency.setValueAtTime(110, start)
      node.frequency.exponentialRampToValueAtTime(46, start + 0.09)
      break
    }
    case 'snare': {
      strike(0.17, 0.002)
      noise(filter('bandpass', 2100, amp, 0.5), 0.18)
      osc('triangle', 190, amp, start + 0.08, 0.5)
      break
    }
    case 'rim': {
      const end = strike(0.06, 0.001)
      osc('triangle', 1650, amp, end)
      osc('sine', 820, amp, end, 0.6)
      break
    }
    case 'hat':
      strike(0.06, 0.001)
      noise(filter('highpass', 7800), 0.07)
      break
    case 'ride': {
      // A narrow ring in the noise sounds like metal.
      strike(0.5, 0.001)
      const ring = filter('bandpass', 5400, amp, 4)
      noise(ring, 0.5)
      noise(filter('highpass', 8000), 0.5)
      break
    }
    case 'brush':
      strike(0.14, 0.004)
      noise(filter('bandpass', 3600, amp, 0.6), 0.15)
      break
    case 'swish': {
      // A brush drawn across the skin.
      amp.gain.setValueAtTime(0, start)
      amp.gain.linearRampToValueAtTime(note.gain, start + 0.16)
      amp.gain.linearRampToValueAtTime(0, start + 0.44)
      noise(filter('bandpass', 4200, amp, 0.7), 0.45)
      break
    }
    case 'shaker':
      strike(0.08, 0.022)
      noise(filter('highpass', 6000), 0.09)
      break
    case 'crackle':
      strike(0.012, 0.001)
      noise(filter('bandpass', 2600, amp, 2), 0.013)
      break
  }
}

/** A little room around the instruments, and a guard against overload. */
export function buildRoom(ac: BaseAudioContext, out: AudioNode): AudioNode {
  const input = ac.createGain()
  const limiter = ac.createDynamicsCompressor()
  limiter.threshold.value = -14
  const reverb = ac.createConvolver()
  const tail = ac.createBuffer(2, Math.floor(ac.sampleRate * 1.8), ac.sampleRate)
  for (let c = 0; c < 2; c++) {
    const data = tail.getChannelData(c)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  }
  reverb.buffer = tail
  const wet = ac.createGain()
  wet.gain.value = 0.22
  input.connect(limiter)
  input.connect(reverb).connect(wet).connect(limiter)
  limiter.connect(out)
  return input
}
