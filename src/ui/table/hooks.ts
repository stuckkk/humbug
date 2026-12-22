import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { play } from '../../audio/sound'
import type { Card } from '../../core/cards'
import type { AnyView } from '../../games/registry'
import { getSettings, useSettings } from '../../settings/clientSettings'
import { isMyTurn, isOver, progress } from './turns'

/** Shorter than the server's pause after a trick (`trickPauseMs`). */
const LINGER_MS = 1000

/** True for a moment after a trick is complete, while it stays on the table for everyone to see. */
export function useLinger(view: AnyView): boolean {
  const { cleared, onTable } = progress(view)
  const [seen, setSeen] = useState({ round: view.round, count: cleared })
  const known = seen.round === view.round ? Math.min(seen.count, cleared) : 0
  const behind = cleared > known
  useEffect(() => {
    if (!behind) return
    const timer = setTimeout(() => setSeen({ round: view.round, count: cleared }), onTable > 0 ? 0 : LINGER_MS)
    return () => clearTimeout(timer)
  }, [behind, cleared, onTable, view.round])
  return behind && onTable === 0
}

/** Sounds, vibration and the tab title, from what changed between two views. */
export function useCues(view: AnyView): void {
  const { t } = useTranslation()
  const mine = isMyTurn(view)
  const { cleared, onTable } = progress(view)
  const now = { cleared, onTable, mine, over: isOver(view), round: view.round, notice: view.notice?.n ?? 0 }
  const last = useRef(now)
  const best = Math.max(...view.scores)
  const won = view.phase === 'gameOver' && view.scores[view.seat] === best

  useEffect(() => {
    const before = last.current
    last.current = now
    if (now.over && !before.over) play(won ? 'win' : 'round')
    else if (now.cleared > before.cleared && now.round === before.round) play('trick')
    else if (now.onTable > before.onTable) play('card')
    if (now.notice > before.notice && view.notice?.code.startsWith('bluff')) play('call')
    if (now.mine && !before.mine) {
      play('turn')
      if (getSettings().vibrate && document.visibilityState === 'visible') navigator.vibrate?.(40)
    }
  })

  useEffect(() => {
    const title = t('app.title')
    document.title = mine ? `${t('table.yourTurn')} | ${title}` : title
    return () => {
      document.title = title
    }
  }, [mine, t])
}

/** Playing a card with one tap, or two if the player wants to confirm or the card is `risky`. */
export function usePlay(view: AnyView, onPlay: (card: Card) => void, risky: readonly string[] = []): { raised: string[]; tap(card: Card): void } {
  const { confirmPlay } = useSettings()
  const { cleared, onTable } = progress(view)
  const now = `${view.round}/${cleared}/${onTable}/${view.phase}`
  const [raised, setRaised] = useState<{ id: string; at: string } | null>(null)
  // A raised card only counts for the situation it was raised in.
  const id = raised?.at === now ? raised.id : null
  return {
    raised: id ? [id] : [],
    tap(card) {
      if ((!confirmPlay && !risky.includes(card.id)) || id === card.id) {
        setRaised(null)
        onPlay(card)
      } else setRaised({ id: card.id, at: now })
    },
  }
}
