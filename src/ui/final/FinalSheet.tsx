import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { play } from '../../audio/sound'
import type { AnyView } from '../../games/registry'
import { motionEnabled } from '../../settings/clientSettings'
import styles from './FinalSheet.module.css'
import { Newspaper } from './Newspaper'
import { saveImage, toPng } from './saveImage'
import { stepsOf } from './titles'

const STEP_MS = 900

interface FinalSheetProps {
  view: AnyView
  name(seat: number): string
  /** Already read: everything is there at once. */
  seen: boolean
  onSeen(): void
  children: React.ReactNode
}

/** The final sheet. The first time it tells its stories one after the other, the winner's last. */
export function FinalSheet({ view, name, seen, onSeen, children }: FinalSheetProps) {
  const { t, i18n } = useTranslation()
  const print = useRef<SVGSVGElement>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const steps = stepsOf(view)
  const [shown, setShown] = useState(() => (seen || !motionEnabled() ? steps : 0))
  const done = shown >= steps

  useEffect(() => {
    if (done) return onSeen()
    const timer = setTimeout(() => {
      setShown(shown + 1)
      play(shown + 1 === steps ? 'call' : 'card')
    }, STEP_MS)
    const onKey = (e: KeyboardEvent) => ['Enter', ' ', 'Escape'].includes(e.key) && !document.querySelector('dialog[open]') && setShown(steps)
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [shown, steps, done, onSeen])

  const save = async () => {
    setState('busy')
    try {
      const day = new Date().toLocaleDateString('sv-SE')
      await saveImage(await toPng(print.current!), `humbug-${view.game}-${day}.png`)
      setState('idle')
    } catch {
      setState('failed')
    }
  }
  return (
    <section className={styles.final}>
      <div className={styles.sheet} onClick={() => setShown(steps)}>
        <Newspaper key={i18n.language} view={view} name={name} svgRef={print} shown={shown} />
      </div>
      <div className={styles.actions}>
        <button type="button" className="btn btn-main" disabled={state === 'busy'} onClick={() => void save()}>
          {t('final.save')}
        </button>
        {children}
        {state === 'failed' && <p role="alert">{t('final.failed')}</p>}
      </div>
    </section>
  )
}
