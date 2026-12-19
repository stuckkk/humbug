import type { Card } from './cards'

/** A hidden hand (or the skat) to be filled with unseen cards. */
export interface Slot {
  count: number
  allowed(card: Card): boolean
}

/**
 * Deals the unseen cards at random into the slots so that every slot only gets cards it may hold.
 * Cards with the fewest possible homes go first. Returns null if no fitting deal was found.
 */
export function dealUnseen(cards: readonly Card[], slots: readonly Slot[], random: () => number, tries = 30): Card[][] | null {
  const homes = cards.map(card => ({ card, slots: slots.flatMap((s, i) => (s.count > 0 && s.allowed(card) ? [i] : [])), key: 0 }))
  for (let t = 0; t < tries; t++) {
    for (const h of homes) h.key = h.slots.length + random() * 0.9
    homes.sort((a, b) => a.key - b.key)
    const out: Card[][] = slots.map(() => [])
    let ok = true
    for (const h of homes) {
      // Weighted by free room, so early cards do not crowd one slot.
      let room = 0
      for (const i of h.slots) room += slots[i].count - out[i].length
      if (room === 0) {
        ok = false
        break
      }
      let pick = random() * room
      for (const i of h.slots) {
        pick -= slots[i].count - out[i].length
        if (pick < 0) {
          out[i].push(h.card)
          break
        }
      }
    }
    if (ok && out.every((c, i) => c.length === slots[i].count)) return out
  }
  return null
}
