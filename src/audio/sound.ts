import { getSettings } from '../settings/clientSettings'
import { audioContext } from './context'

/** Small synthesised cues (no sound files): wood and paper, like cards on a table. */
export type Cue = 'card' | 'trick' | 'turn' | 'call' | 'round' | 'win'

/** A knock: a short burst of filtered noise. */
function knock(ac: AudioContext, freq: number, start: number, length: number, gain: number): void {
  const frames = Math.ceil(ac.sampleRate * length)
  const buffer = ac.createBuffer(1, frames, ac.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 3
  const source = ac.createBufferSource()
  source.buffer = buffer
  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq
  filter.Q.value = 1.4
  const amp = ac.createGain()
  amp.gain.value = gain
  source.connect(filter).connect(amp).connect(ac.destination)
  source.start(ac.currentTime + start)
}

/** A struck bar, like a kalimba. */
function bar(ac: AudioContext, freq: number, start: number, length: number, gain: number): void {
  const osc = ac.createOscillator()
  const amp = ac.createGain()
  osc.type = 'triangle'
  osc.frequency.value = freq
  const t = ac.currentTime + start
  amp.gain.setValueAtTime(0, t)
  amp.gain.linearRampToValueAtTime(gain, t + 0.006)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(amp).connect(ac.destination)
  osc.start(t)
  osc.stop(t + length + 0.05)
}

export function play(cue: Cue): void {
  const ac = getSettings().sound ? audioContext() : null
  if (!ac) return
  switch (cue) {
    case 'card':
      knock(ac, 900, 0, 0.07, 0.5)
      break
    case 'trick':
      knock(ac, 420, 0, 0.12, 0.6)
      knock(ac, 620, 0.09, 0.09, 0.35)
      break
    case 'turn':
      bar(ac, 392, 0, 0.35, 0.09)
      bar(ac, 523.3, 0.11, 0.45, 0.08)
      break
    case 'call':
      knock(ac, 300, 0, 0.14, 0.7)
      bar(ac, 311.1, 0.06, 0.3, 0.09)
      bar(ac, 233.1, 0.2, 0.5, 0.09)
      break
    case 'round':
      ;[392, 493.9, 587.3].forEach((f, i) => bar(ac, f, i * 0.1, 0.6, 0.07))
      break
    case 'win':
      ;[392, 493.9, 587.3, 784, 987.8].forEach((f, i) => bar(ac, f, i * 0.11, 0.9, 0.07))
      break
  }
}
