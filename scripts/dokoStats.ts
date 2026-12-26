import type { Card } from '../src/core/cards'
import { cardPoints } from '../src/core/cards'
import { beats, winningPlay } from '../src/core/trick'
import { dokoRules } from '../src/games/doppelkopf/rules'
import type { DokoRecord, DokoView } from '../src/games/doppelkopf/types'

/** Counts how often something odd was possible and how often a bot did it, and how its announcements went. */
export type Tally = (key: string, happened: boolean) => void

/** Looks at one card a bot is about to play in a round without a solo. */
export function judge(view: DokoView, id: string, who: string, tally: Tally): void {
  if (view.soloist !== null || view.legal.length < 2) return
  const rules = dokoRules(view.kind, view.options, view.pigs !== null, view.superPigs !== null)
  const legal = view.hand.filter(c => view.legal.includes(c.id))
  const played = legal.find(c => c.id === id)!
  const high = (c: Card) => rules.group(c) === 'trump' && rules.power(c) >= 40
  if (!view.trick.length) {
    const led = new Set(view.tricks.map(t => rules.group(t.plays[0].card)))
    const fresh = legal.filter(c => c.rank === 'A' && rules.group(c) !== 'trump' && !led.has(rules.group(c)) && view.hand.filter(h => rules.group(h) === rules.group(c)).length <= 4)
    if (view.tricks.length < 3 && fresh.length) tally(`${who}: fresh ace not led early`, !fresh.includes(played))
    return
  }
  const best = winningPlay(rules, view.trick)
  const takes = (c: Card) => beats(rules, c, best.card)
  if (legal.some(c => high(c) && !takes(c)) && legal.some(c => !high(c) && cardPoints(c) < 10)) tally(`${who}: queen or ♥10 wasted`, high(played) && !takes(played))
  if (view.trick.length < 3) return
  const side = view.parties[best.seat]
  if (!side || !view.myParty) return
  if (side === view.myParty) {
    if (legal.some(c => cardPoints(c) >= 10 && !high(c))) tally(`${who}: nothing for a partner's sure trick`, cardPoints(played) < 10)
    return
  }
  if (legal.some(c => !takes(c) && cardPoints(c) >= 10) && legal.some(c => !takes(c) && cardPoints(c) <= 4)) tally(`${who}: full card for an opponent`, !takes(played) && cardPoints(played) >= 10)
  if (legal.some(takes) && view.trick.reduce((sum, p) => sum + cardPoints(p.card), 0) >= 14) tally(`${who}: rich trick left to an opponent`, !takes(played))
}

/** How announcements and solos of a finished round went; `who` names the kind of bot at a seat. */
export function review(r: DokoRecord, said: DokoView['announcements'], who: (seat: number) => string, tally: Tally): void {
  if (r.game.startsWith('solo')) tally(`${who(r.soloist!)}: ${r.game} won`, r.winner === 're')
  for (const a of said) {
    const what = a.level > 1 ? 'further level' : a.party === 're' ? 'Re' : r.solo ? `Kontra against ${r.game === 'normal' ? 'a silent' : 'an open'} solo` : 'Kontra'
    tally(`${who(a.seat)}: ${what} won`, r.winner === a.party)
  }
}

export class Counts {
  private n = new Map<string, [number, number]>()
  readonly tally: Tally = (key, happened) => {
    const c = this.n.get(key) ?? [0, 0]
    this.n.set(key, [c[0] + (happened ? 1 : 0), c[1] + 1])
  }
  lines(): string[] {
    return [...this.n].sort(([a], [b]) => a.localeCompare(b)).map(([k, [x, n]]) => `${k.padEnd(52)} ${((x / n) * 100).toFixed(1).padStart(5)} %  of ${n}`)
  }
}
