import { useEffect, useState } from 'react'
import { play } from '../../audio/sound'
import styles from './Callout.module.css'

/** Something said aloud at the table that nobody should miss. */
export interface Call {
  /** Unique within the session. */
  key: string
  name: string
  text: string
}

const SHOWN_MS = 2800

/** Stamps each new call large onto the table, one after the other. Calls from before joining are skipped. */
export function Callout({ calls }: { calls: Call[] }) {
  const [seen, setSeen] = useState(() => calls.map(c => c.key))
  const call = calls.find(c => !seen.includes(c.key))
  const key = call?.key
  useEffect(() => {
    if (!key) return
    play('call')
    const timer = setTimeout(() => setSeen(s => [...s, key]), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [key])
  return (
    <div className={styles.place} role="status">
      {call && (
        <p key={call.key} className={styles.stamp}>
          <span>{call.name}</span>
          <strong>{call.text}</strong>
        </p>
      )}
    </div>
  )
}
