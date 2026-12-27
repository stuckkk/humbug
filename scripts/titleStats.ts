/**
 * How often each title of the final sheet is given, so that no session looks like the last one:
 * npx tsx scripts/titleStats.ts [sessions per table]
 */
import type { GameId } from '../src/core/ids'
import { gameOf, type AnyView } from '../src/games/registry'
import { playSession } from '../src/testing/simulate'
import { newsOf } from '../src/ui/final/news'
import { awards } from '../src/ui/final/titles'

const sessions = Number(process.argv[2] ?? 60)
const TABLES: [GameId, number, object][] = [
  ['doppelkopf', 4, {}],
  ['skat', 3, {}],
  ['skat', 4, { ramsch: true, kontra: true }],
  ['durak', 2, {}],
  ['durak', 3, {}],
  ['durak', 4, {}],
  ['durak', 4, { bluffing: true, passing: true }],
  ['durak', 6, {}],
]

const list = (counts: Map<string, number>) =>
  [...counts].sort((a, b) => b[1] - a[1]).map(([code, n]) => `${code} ${Math.round((100 * n) / sessions)}%`).join(', ')

for (const [id, seats, options] of TABLES) {
  const game = gameOf(id)
  const [titles, news] = [new Map<string, number>(), new Map<string, number>()]
  for (let seed = 1; seed <= sessions; seed++) {
    const { state } = playSession(id, seats, { ...(game.defaultOptions as object), ...options }, seed)
    const view = game.viewFor(state, 0) as AnyView
    const given = awards(view)
    for (const { title } of given) titles.set(title, (titles.get(title) ?? 0) + 1)
    const told = newsOf(view, given)
    for (const { code } of told) news.set(code, (news.get(code) ?? 0) + 1)
    news.set(`(${told.length} items)`, (news.get(`(${told.length} items)`) ?? 0) + 1)
  }
  console.log(`\n${id}, ${seats} players ${JSON.stringify(options)}: ${titles.size} titles\n  ${list(titles)}\n  News: ${list(news)}`)
}
