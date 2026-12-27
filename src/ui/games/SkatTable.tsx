import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Card, Suit } from '../../core/cards'
import { matadors, nullValue, skatRules, sureValue } from '../../games/skat/rules'
import { CONTRACTS, type Contract, type Declaration, type SkatAction, type SkatView } from '../../games/skat/types'
import { CardFace } from '../cards/CardFace'
import { SuitIcon } from '../cards/Pip'
import { Hand } from '../table/Hand'
import { usePlay } from '../table/hooks'
import { sortHand } from '../table/sort'
import { Table, type Badge, type TableContext } from '../table/Table'
import { Trick } from '../table/Trick'
import { activeSeats } from '../table/turns'
import { cx } from '../util'
import { skatGameName } from './names'
import styles from './Skat.module.css'

const isSuit = (c: Contract): c is Suit => c !== 'grand' && c !== 'null'

/** The least this game will be worth. In a Hand game the skat may still hold the missing jacks. */
function leastValue(cards: readonly Card[], d: Declaration): number {
  if (d.contract === 'null') return nullValue(d)
  const m = matadors(cards, d.contract)
  const value = sureValue(cards, d)
  if (!d.hand || m > 0) return value
  const perStep = sureValue(cards, { ...d, hand: false }) - value
  return value + perStep * (-m - 1)
}

export function SkatTable({ view, ctx }: { view: SkatView; ctx: TableContext }) {
  const { t } = useTranslation()
  const me = view.seat
  const act = (a: SkatAction) => ctx.act(a)
  const active = activeSeats(view)
  const mine = active.includes(me)
  const turnName = ctx.name(view.turn)
  const { raised, tap } = usePlay(view, c => act({ type: 'play', card: c.id }))
  /** How far above the lowest open bid the player has gone. */
  const [up, setUp] = useState(0)
  const [handGame, setHandGame] = useState(false)
  const [contract, setContract] = useState<Contract | null>(null)
  const [flags, setFlags] = useState({ schneider: false, schwarz: false, ouvert: false })
  const [picked, setPicked] = useState<string[]>([])

  const declaringHand = view.phase === 'skat' && mine && handGame
  const declaring = declaringHand || (view.phase === 'declare' && mine)
  const pushing = view.phase === 'ramschDiscard' && mine
  const selecting = pushing || (view.phase === 'declare' && mine)
  const order = declaring && contract ? contract : (view.declaration?.contract ?? 'grand')
  const rules = skatRules(order)
  const isTrump = (c: Card) => rules.group(c) === 'trump'
  const chosen = selecting ? picked.filter(id => view.hand.some(c => c.id === id)) : []
  const reset = () => {
    setHandGame(false)
    setContract(null)
    setFlags({ schneider: false, schwarz: false, ouvert: false })
    setPicked([])
  }

  const onCard = (c: Card) => {
    if (!selecting) return tap(c)
    // A third card replaces the first one.
    setPicked(chosen.includes(c.id) ? chosen.filter(x => x !== c.id) : [...chosen, c.id].slice(-2))
  }

  const badges = (seat: number): Badge[] => {
    const out: Badge[] = []
    if (view.declarer === seat) out.push({ text: t('skat.declarer'), loud: true })
    if (view.kontra?.by === seat) out.push({ text: t('skat.kontra'), loud: true })
    if (view.kontra?.re && view.declarer === seat) out.push({ text: t('skat.re'), loud: true })
    if (!view.active.includes(seat)) out.push({ text: t('skat.idle') })
    if (view.dealer === seat) out.push({ text: t('table.dealer') })
    return out
  }

  const side = (seat: number) => {
    if (view.declarer === null || view.idle || seat === me || !view.active.includes(seat)) return null
    return me === view.declarer || seat === view.declarer ? 'against' : 'with'
  }

  const a = view.auction
  const say = (seat: number): string | null => {
    if (view.phase !== 'bidding' || !view.active.includes(seat)) return null
    if (a.passed.includes(seat)) return t('skat.passed')
    if (a.value === 0) return null
    if (seat === a.bidder) return a.asked || view.turn !== seat ? String(a.value) : null
    return seat === a.holder && !a.asked && a.passed.length < 2 ? t('skat.held', { value: a.value }) : null
  }

  let prompt: React.ReactNode
  let actions: React.ReactNode = null
  if (view.idle) prompt = t('skat.idleYou')
  else if (view.phase === 'bidding') {
    if (!mine) prompt = t('skat.bidding', { name: turnName })
    else if (a.asked) {
      prompt = t('skat.holdAsk', { name: ctx.name(a.bidder!), value: a.value })
      actions = (
        <>
          <button type="button" className="btn btn-main" onClick={() => act({ type: 'hold' })}>
            {t('skat.hold')}
          </button>
          <button type="button" className="btn" onClick={() => act({ type: 'pass' })}>
            {t('skat.pass')}
          </button>
        </>
      )
    } else {
      const last = view.bids.length - 1
      const at = Math.min(up, last)
      // Every turn starts at the lowest bid again, in the next round as well.
      const answer = (action: SkatAction) => {
        setUp(0)
        act(action)
      }
      const bid = (
        <button type="button" className={cx('btn btn-main', last > 0 && styles.bid)} onClick={() => answer({ type: 'bid', value: view.bids[at] })}>
          {t('skat.bid', { value: view.bids[at] })}
        </button>
      )
      prompt = t(a.bidder === null ? 'skat.bidFore' : 'skat.bidAsk')
      actions = (
        <>
          {last > 0 ? (
            <span className={styles.stepper}>
              <button type="button" className={cx('btn', styles.step)} aria-label={t('skat.lower')} disabled={at === 0} onClick={() => setUp(at - 1)}>
                −
              </button>
              {bid}
              <button type="button" className={cx('btn', styles.step)} aria-label={t('skat.higher')} disabled={at === last} onClick={() => setUp(at + 1)}>
                +
              </button>
            </span>
          ) : (
            bid
          )}
          <button type="button" className="btn" onClick={() => answer({ type: 'pass' })}>
            {t('skat.pass')}
          </button>
        </>
      )
    }
  } else if (view.phase === 'skat' && mine && !handGame) {
    prompt = t('skat.takeAsk')
    actions = (
      <>
        <button type="button" className="btn btn-main" onClick={() => act({ type: 'takeSkat' })}>
          {t('skat.takeSkat')}
        </button>
        <button type="button" className="btn" onClick={() => setHandGame(true)}>
          {t('skat.playHand')}
        </button>
      </>
    )
  } else if (declaring) {
    const d: Declaration | null = contract && {
      contract,
      hand: declaringHand,
      ouvert: flags.ouvert && (declaringHand || contract === 'null'),
      schwarz: declaringHand && contract !== 'null' && (flags.schwarz || flags.ouvert),
      schneider: declaringHand && contract !== 'null' && (flags.schneider || flags.schwarz || flags.ouvert),
    }
    const value = d && leastValue(view.hand, d)
    const short = value !== null && value < a.value
    const extras = contract === 'null' ? (['ouvert'] as const) : declaringHand && contract ? (['schneider', 'schwarz', 'ouvert'] as const) : []
    const needed = declaringHand ? 0 : 2
    prompt = (
      <>
        {t(declaringHand ? 'skat.declareHand' : 'skat.declareAsk')}
        <br />
        <small>
          {!declaringHand && `${t('skat.pressed', { count: chosen.length })}. `}
          {value !== null && (short ? t('skat.tooLow', { bid: a.value }) : t('skat.atLeast', { value, bid: a.value }))}
        </small>
      </>
    )
    actions = (
      <>
        <span className={styles.contracts} role="radiogroup" aria-label={t('skat.declareHand')}>
          {[...CONTRACTS].reverse().map(c => (
            <button key={c} type="button" role="radio" aria-checked={c === contract} aria-label={t(`skat.contracts.${c}`)} className={styles.contract} onClick={() => setContract(c)}>
              {isSuit(c) ? <SuitIcon suit={c} size={20} /> : t(`skat.contracts.${c}`)}
            </button>
          ))}
        </span>
        {d &&
          extras.map(e => (
            <button key={e} type="button" className={d[e] ? 'btn btn-small btn-main' : 'btn btn-small'} aria-pressed={d[e]} onClick={() => setFlags({ ...flags, [e]: !d[e], ...(d[e] && e !== 'ouvert' ? { ouvert: false, ...(e === 'schneider' && { schwarz: false }) } : {}) })}>
              {t(`skat.${e}`)}
            </button>
          ))}
        <button
          type="button"
          className="btn btn-main"
          disabled={!d || chosen.length !== needed || (short && d.contract === 'null')}
          onClick={() => {
            if (!d) return
            act({ type: 'declare', declaration: d, discard: chosen })
            reset()
          }}
        >
          {d ? t('skat.declare', { game: skatGameName(t, d) }) : t('skat.declareNone')}
        </button>
        {declaringHand && (
          <button type="button" className="btn btn-bare" onClick={reset}>
            {t('skat.back')}
          </button>
        )}
      </>
    )
  } else if (view.phase === 'ramschSkat' && mine) {
    prompt = t('skat.ramschAsk')
    actions = (
      <>
        <button type="button" className="btn btn-main" onClick={() => act({ type: 'takeSkat' })}>
          {t('skat.takeSkat')}
        </button>
        <button type="button" className="btn" onClick={() => act({ type: 'passSkat' })}>
          {t('skat.pushOn')}
        </button>
      </>
    )
  } else if (pushing) {
    prompt = t('skat.pushAsk')
    actions = (
      <button
        type="button"
        className="btn btn-main"
        disabled={chosen.length !== 2}
        onClick={() => {
          act({ type: 'discard', discard: chosen })
          reset()
        }}
      >
        {t('skat.push', { count: chosen.length })}
      </button>
    )
  } else if (view.phase !== 'playing') prompt = t('skat.phaseSkat', { name: turnName })
  else prompt = mine ? t(raised.length ? 'table.tapAgain' : 'table.yourTurn') : t('table.turnOf', { name: turnName })

  if (view.canKontra || view.canRe) {
    const type = view.canKontra ? 'kontra' : 're'
    actions = (
      <button type="button" className="btn btn-small" onClick={() => act({ type })}>
        {t(`skat.${type}`)}
      </button>
    )
  }

  const usable = selecting
    ? new Set(view.hand.filter(c => !pushing || c.rank !== 'J').map(c => c.id))
    : view.phase === 'playing' && mine && !ctx.lingering
      ? new Set(view.legal)
      : null
  const marks = view.declaration || view.ramsch || (declaring && contract)
  const open = view.openHand && view.declarer !== me && view.openHand.length > 0 ? sortHand(view.openHand, rules) : null

  return (
    <Table
      view={view}
      ctx={ctx}
      me={me}
      handCounts={view.handCounts}
      seat={s => ({ active: active.includes(s), side: side(s), badges: badges(s), say: say(s), away: !view.active.includes(s), tricks: view.active.includes(s) ? view.tricks.filter(x => x.winner === s).length : undefined })}
      strip={
        open && (
          <div className={styles.open} role="group" aria-label={t('skat.openHand', { name: ctx.name(view.declarer!) })}>
            {open.map(c => (
              <span key={c.id}>
                <CardFace card={c} />
              </span>
            ))}
          </div>
        )
      }
      prompt={prompt}
      actions={actions}
      hand={<Hand cards={sortHand(view.hand, rules)} label={t('table.yourHand')} usable={usable} raised={selecting ? chosen : raised} isTrump={marks ? isTrump : undefined} onCard={onCard} />}
    >
      <Trick me={me} seats={view.scores.length} trick={view.trick} tricks={view.tricks} lingering={ctx.lingering} />
    </Table>
  )
}
