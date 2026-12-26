import { use, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Card } from '../../core/cards'
import type { DurakAction, DurakView, Pair } from '../../games/durak/types'
import { CardBack, CardFace } from '../cards/CardFace'
import { SuitIcon } from '../cards/Pip'
import { Hand } from '../table/Hand'
import { usePlay, useSettled } from '../table/hooks'
import { SizeContext } from '../table/places'
import { durakOrder, sortHand } from '../table/sort'
import { Table, type Badge, type TableContext } from '../table/Table'
import { activeSeats } from '../table/turns'
import { cx } from '../util'
import styles from './Durak.module.css'

/** Attack cards with what beat them, the stock and the trump. */
export function Battlefield({ view, pairs, targets, onTarget, outcome }: { view: DurakView; pairs: Pair[]; targets: readonly string[]; onTarget(id: string): void; outcome: string | null }) {
  const { t } = useTranslation()
  const { width, height, narrow, low } = use(SizeContext)
  // The stock stands left of the cards; on phones above them.
  const side = narrow ? 0 : low ? 200 : 170
  const stockW = narrow ? 44 : Math.min(78, height / 4)
  const top = narrow ? stockW * 1.5 + 14 : 0
  const fits = (perRow: number) => {
    const rows = Math.ceil(Math.max(pairs.length, 1) / perRow)
    return Math.min((width - side * 2) / (perRow * 1.5), (height - top - 34) / (rows * 1.95))
  }
  const perRow = [1, 2, 3, 4, 5, 6].reduce((best, n) => (fits(n) > fits(best) + 0.5 ? n : best), 3)
  const w = Math.max(42, Math.min(106, fits(perRow)))
  return (
    <>
      <div className={cx(styles.stock, narrow && styles.above)} style={{ '--w': `${stockW}px` } as React.CSSProperties} title={t('durak.stock', { count: view.stockCount })}>
        {view.stockCount > 0 ? (
          <>
            <span className={styles.trumpCard}>
              <CardFace card={view.trumpCard} />
            </span>
            {view.stockCount > 1 && (
              <span className={styles.pile}>
                <CardBack />
                <b>{view.stockCount}</b>
              </span>
            )}
          </>
        ) : (
          <span className={styles.trumpOnly}>
            <SuitIcon suit={view.trump} size={34} />
          </span>
        )}
        <span className="visually-hidden">{t('durak.trump', { suit: t(`suits.${view.trump}`) })}</span>
      </div>
      <div className={styles.field} style={{ left: side, right: side, top }}>
        <ul style={{ width: perRow * w * 1.5, gap: `${w * 0.1}px 0` }}>
          {pairs.map(p => {
            const open = targets.includes(p.attack.id)
            return (
              <li key={p.attack.id} style={{ width: w * 1.5, height: w * 1.8 }}>
                <button type="button" className={cx(styles.attack, open && styles.target)} disabled={!open} style={{ width: w, height: w * 1.5 }} onClick={() => onTarget(p.attack.id)}>
                  <CardFace card={p.attack} />
                </button>
                {p.defense && (
                  <span className={styles.defense} style={{ width: w, height: w * 1.5, left: w * 0.36, top: w * 0.27 }}>
                    <CardFace card={p.defense} />
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        {outcome && <p className={styles.outcome}>{outcome}</p>}
      </div>
    </>
  )
}

export function DurakTable({ view, ctx }: { view: DurakView; ctx: TableContext }) {
  const { t } = useTranslation()
  const me = view.seat
  const act = (a: DurakAction) => ctx.act(a)
  const active = activeSeats(view)
  const [choice, setChoice] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const rules = durakOrder(view.trump)

  const targetsOf = (id: string) => view.canDefend[id] ?? []
  const use_ = (c: Card) => {
    const targets = targetsOf(c.id)
    const pass = view.canPassOn.includes(c.id)
    // Beating and passing on are both possible, or there are several cards to beat: ask.
    if (targets.length + Number(pass) > 1) setChoice(choice === c.id ? null : c.id)
    else if (targets.length) act({ type: 'defend', card: c.id, target: targets[0] })
    else if (pass) act({ type: 'passOn', card: c.id })
    else if (view.canAttack.includes(c.id)) act({ type: 'attack', card: c.id })
    else if (view.canBluff.includes(c.id)) act({ type: 'attack', card: c.id })
  }
  const { raised, tap } = usePlay(view, use_, view.canBluff)

  const selected = choice && view.hand.some(c => c.id === choice) && targetsOf(choice).length + Number(view.canPassOn.includes(choice)) > 1 ? choice : null
  const usable = new Set([...view.canAttack, ...Object.keys(view.canDefend), ...view.canPassOn])
  // Choosing which of several cards to call.
  const calling = picking && view.canCall.length > 1
  // A tap on its way to another button must not call a card that came at that very moment.
  const settled = useSettled(view.canCall.join())
  const canCall = settled && view.canCall.length > 0 && !ctx.lingering
  const call = (card: string) => {
    if (!canCall) return
    setPicking(false)
    act({ type: 'call', card })
  }
  const out = view.out.includes(me)
  const defending = view.canTake
  const name = ctx.name

  const badges = (seat: number): Badge[] => {
    const list: Badge[] = []
    if (view.phase !== 'playing') return list
    if (view.out.includes(seat)) return [{ text: t('durak.out') }]
    if (seat === view.defender) list.push(view.taking ? { text: t('durak.taking'), loud: true } : { text: t('durak.defender') })
    else if (seat === view.attacker) list.push({ text: t('durak.attacker') })
    if (view.caught[seat]) list.push({ text: t('durak.caught') })
    return list
  }

  let prompt: React.ReactNode
  let actions: React.ReactNode = null
  if (out) prompt = t('durak.youOut')
  else if (view.table.length === 0) prompt = view.attacker === me ? t('durak.attack') : t('durak.attacks', { name: name(view.attacker) })
  else if (defending) {
    prompt = t(selected ? 'durak.defendTarget' : 'durak.defend')
    actions = (
      <>
        {selected && view.canPassOn.includes(selected) && (
          <button type="button" className="btn btn-main" onClick={() => act({ type: 'passOn', card: selected })}>
            {t('durak.passOn')}
          </button>
        )}
        <button type="button" className="btn" onClick={() => act({ type: 'take' })}>
          {t('durak.take')}
        </button>
      </>
    )
  } else if (view.defender === me) {
    prompt = t(view.canDone ? 'durak.addedTaking' : 'durak.maybeMore')
    if (view.canDone)
      actions = (
        <button type="button" className="btn" onClick={() => act({ type: 'done' })}>
          {t('durak.accept')}
        </button>
      )
  } else if (view.canDone) {
    if (!view.canAttack.length) prompt = t('durak.addBluff')
    else prompt = view.taking ? t('durak.addTaking', { name: name(view.defender) }) : t('durak.add')
    actions = (
      <button type="button" className="btn" onClick={() => act({ type: 'done' })}>
        {t('durak.done')}
      </button>
    )
  } else prompt = active.length ? t('durak.defends', { name: name(view.defender) }) : t('table.waiting')
  if (raised.length) prompt = t(view.canBluff.includes(raised[0]) ? 'durak.tapBluff' : 'table.tapAgain')
  if (calling) prompt = t('durak.callTarget')

  const last = view.lastBout
  const pairs = ctx.lingering && last ? last.pairs : view.table
  const outcome = ctx.lingering && last ? (last.taken ? t('durak.taken', { name: name(last.defender) }) : t('durak.beaten')) : null
  return (
    <Table
      view={view}
      ctx={ctx}
      me={me}
      handCounts={view.handCounts}
      seat={s => ({ active: active.includes(s), badges: badges(s), away: view.out.includes(s) })}
      prompt={prompt}
      actions={actions}
      aside={
        // Offered for every card alike; whether it is a bluff is for the player to see.
        view.options.bluffing &&
        !out && (
          <button
            type="button"
            className={cx('btn', styles.humbug)}
            aria-disabled={!canCall}
            aria-pressed={view.canCall.length > 1 ? calling : undefined}
            onClick={() => {
              if (!canCall) return
              setChoice(null)
              if (view.canCall.length === 1) call(view.canCall[0])
              else setPicking(!calling)
            }}
          >
            {t('durak.call')}
          </button>
        )
      }
      hand={
        <Hand
          cards={sortHand(view.hand, rules)}
          label={t('table.yourHand')}
          usable={(usable.size > 0 || view.canBluff.length > 0) && !ctx.lingering ? usable : null}
          risky={view.canBluff}
          raised={selected ? [selected] : raised}
          isTrump={c => c.suit === view.trump}
          onCard={c => {
            setPicking(false)
            if (selected === c.id) setChoice(null)
            else tap(c)
          }}
        />
      }
    >
      <Battlefield view={view} pairs={pairs} outcome={outcome} targets={calling ? view.canCall : selected ? targetsOf(selected) : []} onTarget={target => (calling ? call(target) : selected && act({ type: 'defend', card: selected, target }))} />
    </Table>
  )
}
