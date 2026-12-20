let ctx: AudioContext | null = null

/** Browsers keep sound off until the page was touched, and phones take it away during a call. */
function wake(): void {
  if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {})
}
if (typeof window !== 'undefined') for (const event of ['pointerup', 'keydown']) window.addEventListener(event, wake)

/** The one audio context of the page, for sounds and music; null where there is none. */
export function audioContext(): AudioContext | null {
  try {
    ctx ??= new AudioContext()
    wake()
    return ctx
  } catch {
    return null
  }
}
