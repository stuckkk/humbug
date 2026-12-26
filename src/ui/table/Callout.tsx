import { useEffect, useState } from 'react'
import { play } from '../../audio/sound'
import { CardFace } from '../cards/CardFace'
import styles from './Callout.module.css'
import type { TableEvent } from './events'

const SHOWN_MS = 2800
/** With more to come, or of less weight. */
const BRIEF_MS = 1600

function Stamp({ event, ms, onDone }: { event: TableEvent; ms: number; onDone(): void }) {
  // Set once: another event arriving must not restart this stamp.
  const [shown] = useState(ms)
  const quiet = event.stamp === 'brief'
  const [done] = useState(() => onDone)
  useEffect(() => {
    if (!quiet) play('call')
    const timer = setTimeout(done, shown)
    return () => clearTimeout(timer)
  }, [done, shown, quiet])
  return (
    <div className={styles.stamp} style={{ animationDuration: `${shown}ms` }}>
      {event.card && (
        <span className={styles.card}>
          <CardFace card={event.card} />
        </span>
      )}
      <p>
        {event.name && <span>{event.name}</span>}
        <strong>{event.text}</strong>
        {event.note && <small>{event.note}</small>}
      </p>
    </div>
  )
}

/** Stamps each new event large onto the table, one after the other. Those from before joining are skipped. */
export function Callout({ events }: { events: TableEvent[] }) {
  const [seen, setSeen] = useState(() => events.map(e => e.key))
  const waiting = events.filter(e => e.stamp !== 'none' && !seen.includes(e.key))
  const event = waiting.at(0)
  return (
    <div className={styles.place} role="status">
      {event && <Stamp key={event.key} event={event} ms={waiting.length > 1 || event.stamp === 'brief' ? BRIEF_MS : SHOWN_MS} onDone={() => setSeen(s => [...s, event.key])} />}
    </div>
  )
}
