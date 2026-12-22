import { getSettings, onSettingsChange, type ClientSettings, type MusicStyle } from '../settings/clientSettings'
import { audioContext } from './context'
import { buildRoom, playNote } from './instruments'
import { musicSection } from './styles'

const AHEAD_S = 1
const TICK_MS = 200
const VOLUME: Record<ClientSettings['musicVolume'], number> = { low: 0.22, medium: 0.5, high: 1 }

interface Player {
  style: MusicStyle
  setVolume(v: number): void
  stop(): void
}

function startPlayer(ac: AudioContext, style: MusicStyle, volume: number): Player {
  const seed = Math.floor(Math.random() * 2 ** 31)
  const master = ac.createGain()
  master.gain.value = 0
  master.gain.setTargetAtTime(volume, ac.currentTime, 0.5)
  master.connect(ac.destination)
  const room = buildRoom(ac, master)

  let index = 0
  let { notes: queue, beats, tempo } = musicSection(style, seed, index)
  let sectionStart = ac.currentTime + 0.2
  const tick = () => {
    const now = ac.currentTime
    for (;;) {
      if (!queue.length) {
        sectionStart += (beats * 60) / tempo
        ;({ notes: queue, beats, tempo } = musicSection(style, seed, ++index))
      }
      const beat = 60 / tempo
      const at = sectionStart + queue[0].at * beat
      if (at > now + AHEAD_S) return
      // The page was held up (a sleeping laptop): go on from here instead of rushing after the beat.
      if (at < now - 0.1) sectionStart += now - at
      const note = queue.shift()!
      playNote(ac, room, note, Math.max(now, sectionStart + note.at * beat), note.length * beat)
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
