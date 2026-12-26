/**
 * Lets Sharp and Relaxed bots play each other: `npx tsx scripts/arena.ts skat 100 [first seed] [seats] [options as JSON]`.
 * Prints the average score per round of each level and how the games went; for Doppelkopf also how often
 * the bots play oddly, and how their announcements and solos end.
 */
import { performance } from 'node:perf_hooks'
import type { BaseView, BotLevel } from '../src/core/game'
import type { GameId } from '../src/core/ids'
import type { DokoRecord, DokoState, DokoView } from '../src/games/doppelkopf/types'
import { gameOf } from '../src/games/registry'
import type { SkatRecord } from '../src/games/skat/types'
import { playSession } from '../src/testing/simulate'
import { Counts, judge, review } from './dokoStats'

const id = (process.argv[2] ?? 'skat') as GameId
const sessions = Number(process.argv[3] ?? 50)
const from = Number(process.argv[4] ?? 0)
const seats = Number(process.argv[5] ?? gameOf(id).defaultSeats)
const options: unknown = JSON.parse(process.argv[6] ?? '{}')

const odd = new Counts()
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
  if (id === 'doppelkopf' && a && 'card' in a && typeof a.card === 'string') judge(view as DokoView, a.card, level, odd.tally)
  return a
}

const sum: Record<BotLevel, number> = { sharp: 0, relaxed: 0 }
const count: Record<BotLevel, number> = { sharp: 0, relaxed: 0 }

for (let i = 0; i < sessions; i++) {
  const level = (seat: number): BotLevel => ((seat + i) % 2 ? 'sharp' : 'relaxed')
  let seen = 0
  const { state } = playSession(id, seats, options, from + i, level, s => {
    if (id !== 'doppelkopf') return
    const d = s as DokoState
    if (d.history.length > seen) review(d.history[seen++], d.announcements, level, odd.tally)
  })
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
    }
  }
}
times.sort((a, b) => a - b)
const q = (p: number) => times[Math.floor((times.length - 1) * p)]?.toFixed(1)
console.log(id, { sharpPerRound: (sum.sharp / count.sharp).toFixed(3), relaxedPerRound: (sum.relaxed / count.relaxed).toFixed(3) })
console.log(stats)
for (const line of odd.lines()) console.log(line)
console.log(`sharp decision ms: median ${q(0.5)}, p95 ${q(0.95)}, max ${q(1)}`)
