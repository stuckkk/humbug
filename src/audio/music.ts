import { getSettings, onSettingsChange, type ClientSettings, type MusicStyle } from '../settings/clientSettings'
import { composePhrase, PHRASE_BARS, SCORES, type Note } from './compose'
import { audioContext } from './context'

const AHEAD_S = 1
const TICK_MS = 200
const VOLUME: Record<ClientSettings['musicVolume'], number> = { low: 0.22, medium: 0.5, high: 1 }

const frequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12)

const noises = new WeakMap<BaseAudioContext, AudioBuffer>()
function noise(ac: BaseAudioContext): AudioBuffer {
  let buffer = noises.get(ac)
  if (!buffer) {
    buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noises.set(ac, buffer)
  }
  return buffer
}

/** Plays one note on one of the built-in instruments; `length` in seconds. */
export function playNote(ac: BaseAudioContext, out: AudioNode, note: Note, start: number, length: number): void {
  const f = frequency(note.midi)
  const amp = ac.createGain()
  amp.connect(out)
  const filter = (type: BiquadFilterType, cutoff: number) => {
    const node = ac.createBiquadFilter()
    node.type = type
    node.frequency.value = cutoff
    node.connect(amp)
    return node
  }
  const osc = (type: OscillatorType, freq: number, to: AudioNode, end: number, level = 1, detune = 0) => {
    const node = ac.createOscillator()
    const gain = ac.createGain()
    node.type = type
    node.frequency.value = freq
    node.detune.value = detune
    gain.gain.value = level
    node.connect(gain).connect(to)
    node.start(start)
    node.stop(end)
    return gain
  }
  /** Held while the note lasts, like a bow or bellows. */
  const hold = (attack: number, release: number): number => {
    amp.gain.setValueAtTime(0, start)
    amp.gain.linearRampToValueAtTime(note.gain, start + attack)
    amp.gain.setValueAtTime(note.gain, Math.max(start + attack, start + length - release))
    amp.gain.linearRampToValueAtTime(0, Math.max(start + attack, start + length - release) + release)
    return Math.max(start + attack + release, start + length) + 0.05
  }
  /** Struck or plucked: loud at once, then dying away. */
  const strike = (decay: number): number => {
    amp.gain.setValueAtTime(0, start)
    amp.gain.linearRampToValueAtTime(note.gain, start + 0.006)
    amp.gain.exponentialRampToValueAtTime(0.0001, start + decay)
    return start + decay + 0.02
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
    case 'keys': {
      // A sine shaking another one: the sound of an electric piano.
      const end = strike(0.5 + length * 0.9)
      const carrier = ac.createOscillator()
      carrier.frequency.value = f
      carrier.connect(amp)
      carrier.start(start)
      carrier.stop(end)
      const depth = osc('sine', f, amp, end, 0)
      depth.disconnect()
      depth.connect(carrier.frequency)
      depth.gain.setValueAtTime(f * 1.3, start)
      depth.gain.exponentialRampToValueAtTime(f * 0.08, start + 0.5)
      break
    }
    case 'reed': {
      const end = hold(0.04, 0.07)
      const body = filter('lowpass', 2200)
      osc('square', f, body, end, 0.45, -6)
      osc('sawtooth', f, body, end, 0.5, 8)
      break
    }
    case 'bass': {
      const end = strike(0.3 + length * 0.9)
      osc('sine', f, amp, end)
      osc('triangle', f, amp, end, 0.35)
      break
    }
    case 'brush': {
      strike(Math.max(0.06, length * 0.7))
      const source = ac.createBufferSource()
      source.buffer = noise(ac)
      source.connect(filter('highpass', 5200))
      source.start(start, (start * 7) % 0.5, 0.3)
      break
    }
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

interface Player {
  style: MusicStyle
  setVolume(v: number): void
  stop(): void
}

function startPlayer(ac: AudioContext, style: MusicStyle, volume: number): Player {
  const score = SCORES[style]
  const beat = 60 / score.tempo
  const seed = Math.floor(Math.random() * 2 ** 31)
  const master = ac.createGain()
  master.gain.value = 0
  master.gain.setTargetAtTime(volume, ac.currentTime, 0.5)
  master.connect(ac.destination)
  const room = buildRoom(ac, master)

  let phrase = 0
  let queue = composePhrase(style, seed, phrase)
  let phraseStart = ac.currentTime + 0.2
  const tick = () => {
    const now = ac.currentTime
    for (;;) {
      if (!queue.length) {
        phraseStart += PHRASE_BARS * score.beats * beat
        queue = composePhrase(style, seed, ++phrase)
      }
      const at = phraseStart + queue[0].at * beat
      if (at > now + AHEAD_S) return
      // The page was held up (a sleeping laptop): go on from here instead of rushing after the beat.
      if (at < now - 0.1) phraseStart += now - at
      const note = queue.shift()!
      playNote(ac, room, note, Math.max(now, phraseStart + note.at * beat), note.length * beat)
    }
  }
  tick()
  const timer = setInterval(tick, TICK_MS)
  return {
    style,
    setVolume: v => master.gain.setTargetAtTime(v, ac.currentTime, 0.15),
    stop: () => {
      clearInterval(timer)
      master.gain.cancelScheduledValues(ac.currentTime)
      master.gain.setTargetAtTime(0, ac.currentTime, 0.25)
      setTimeout(() => master.disconnect(), 2000)
    },
  }
}

let holders = 0
let player: Player | null = null

/** Starts, changes or stops the music to fit the settings and what is on the screen. */
function sync(): void {
  const { music, musicStyle, musicVolume } = getSettings()
  const ac = holders > 0 && music && !document.hidden ? audioContext() : null
  if (player && (!ac || player.style !== musicStyle)) {
    player.stop()
    player = null
  }
  if (!ac) return
  if (player) player.setVolume(VOLUME[musicVolume])
  else player = startPlayer(ac, musicStyle, VOLUME[musicVolume])
}
if (typeof document !== 'undefined') {
  onSettingsChange(sync)
  document.addEventListener('visibilitychange', sync)
}

/** Music plays (if switched on) as long as at least one screen asks for it; returns how to let go. */
export function holdMusic(): () => void {
  holders += 1
  sync()
  return () => {
    holders -= 1
    sync()
  }
}
