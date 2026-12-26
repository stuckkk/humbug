import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CardFace } from '../cards/CardFace'
import { Dialog } from '../Dialog'
import type { TableEvent } from './events'
import styles from './EventLog.module.css'

/** Everything stamped onto the table in this round, to look up again. */
export function EventLog({ events }: { events: TableEvent[] }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  if (!events.length) return null
  return (
    <>
      <button type="button" className={`btn btn-small ${styles.button}`} onClick={() => setOpen(true)}>
        {t('table.log', { count: events.length })}
      </button>
      <Dialog open={open} title={t('table.logTitle')} onClose={() => setOpen(false)}>
        <ol className={styles.list}>
          {events.map(e => (
            <li key={e.key}>
              {e.card && (
                <span className={styles.card}>
                  <CardFace card={e.card} />
                </span>
              )}
              <p>
                {e.name && <span>{e.name}</span>}
                <strong>{e.text}</strong>
                {e.note && <small>{e.note}</small>}
              </p>
              {!!e.trick && <small>{t('table.inTrick', { n: e.trick })}</small>}
            </li>
          ))}
        </ol>
      </Dialog>
    </>
  )
}
