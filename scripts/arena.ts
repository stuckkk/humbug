/**
 * Lets Sharp and Relaxed bots play each other: `npx tsx scripts/arena.ts skat 100 [first seed] [seats] [options as JSON]`.
 * Prints the average score per round of each level and how the games went.
 */
import { performance } from 'node:perf_hooks'
import type { Card } from '../src/core/cards'
import type { BaseView, BotLevel } from '../src/core/game'
import type { GameId } from '../src/core/ids'
import { dokoRules } from '../src/games/doppelkopf/rules'
import type { DokoRecord, DokoView } from '../src/games/doppelkopf/types'
import { beats, winningPlay } from '../src/core/trick'
import { gameOf } from '../src/games/registry'
import type { SkatRecord } from '../src/games/skat/types'
import { playSession } from '../src/testing/simulate'

const id = (process.argv[2] ?? 'skat') as GameId
const sessions = Number(process.argv[3] ?? 50)
const from = Number(process.argv[4] ?? 0)
const seats = Number(process.argv[5] ?? gameOf(id).defaultSeats)
const options: unknown = JSON.parse(process.argv[6] ?? '{}')

const stats: Record<string, number> = {}
const tally = (key: string, n = 1) => (stats[key] = (stats[key] ?? 0) + n)

// Time every Sharp decision.
const module = gameOf(id)
const times: number[] = []
const choose = module.chooseBotAction
module.chooseBotAction = (view, level, random) => {
  const t = performance.now()
  const a = choose(view, level, random)
  if (level === 'sharp') times.push(performance.now() - t)
  if (id === 'doppelkopf' && a && 'card' in a && typeof a.card === 'string') heartTen(view as DokoView, level, a.card)
  return a
}

/** How each level uses the ♥10 in normal trumps: early, cheaply, or where a lower trump would have done. */
function heartTen(view: DokoView, level: BotLevel, card: string): void {
  const isTen = (c: Card) => c.suit === 'hearts' && c.rank === '10'
  const legal = view.hand.filter(c => view.legal.includes(c.id))
  if (view.kind.startsWith('solo') || view.hand.length === 1 || !legal.some(isTen)) return
  tally(`${level} ♥10 could`)
  if (!card.startsWith('H10')) return
  tally(`${level} ♥10 played`)
  if (view.tricks.length < 4) tally(`${level} ♥10 in first 4 tricks`)
  const rules = dokoRules(view.kind, view.options, view.pigs !== null, view.superPigs !== null)
  if (view.trick.length === 3) {
    const best = winningPlay(rules, view.trick).card
    if (legal.some(c => !isTen(c) && rules.group(c) === 'trump' && rules.power(c) < rules.power(view.hand.find(isTen)!) && beats(rules, c, best))) tally(`${level} ♥10 wasted in last place`)
  }
}

const sum: Record<BotLevel, number> = { sharp: 0, relaxed: 0 }
const count: Record<BotLevel, number> = { sharp: 0, relaxed: 0 }

for (let i = 0; i < sessions; i++) {
  const level = (seat: number): BotLevel => ((seat + i) % 2 ? 'sharp' : 'relaxed')
  const { state } = playSession(id, seats, options, from + i, level)
  const { history, scores } = module.viewFor(state, 0) as BaseView
  scores.forEach((s, seat) => {
    sum[level(seat)] += s
    count[level(seat)] += history.length
  })
  for (const r of history) {
    tally('rounds')
    if (id === 'skat') {
      const g = r as SkatRecord
      const who = level(g.declarer!)
      tally(`${who} declared`)
      if (g.won) tally(`${who} won`)
      tally(`contract ${g.declaration!.contract}${g.declaration!.hand ? ' hand' : ''}`)
      if (g.overbid) tally('overbid')
    }
    if (id === 'doppelkopf') {
      const g = r as DokoRecord
      tally(g.solo && g.game === 'normal' ? 'silent' : g.game)
      if (g.game.startsWith('solo')) tally(`${level(g.soloist!)} solo${g.winner === 're' ? ' won' : ' lost'}`)
      for (const i2 of g.items) if (i2.code === 'saidRe' || i2.code === 'saidKontra') tally(`announced ${(i2.code === 'saidRe') === (g.winner === 're') ? 'won' : 'lost'}`)
    }
  }
}
times.sort((a, b) => a - b)
const q = (p: number) => times[Math.floor((times.length - 1) * p)]?.toFixed(1)
console.log(id, { sharpPerRound: (sum.sharp / count.sharp).toFixed(3), relaxedPerRound: (sum.relaxed / count.relaxed).toFixed(3) })
console.log(stats)
console.log(`sharp decision ms: median ${q(0.5)}, p95 ${q(0.95)}, max ${q(1)}`)
