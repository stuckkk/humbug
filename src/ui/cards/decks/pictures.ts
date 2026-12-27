import { RANKS, SUITS, type Card } from '../../../core/cards'
import type { CardStyle } from '../../../settings/clientSettings'
import { isCourt } from '../shapes'

/** Finished pictures, made by scripts/cardPictures.tsx: `brush-hearts-K`, `standard-back`, ... */
const FILES = import.meta.glob<string>('../pictures/*.webp', { eager: true, query: '?url', import: 'default' })

export const picture = (name: string): string | undefined => FILES[`../pictures/${name}.webp`]
export const courtPicture = (style: CardStyle, { suit, rank }: Pick<Card, 'suit' | 'rank'>): string | undefined => picture(`${style}-${suit}-${rank}`)

/** Kept, so that the browser does not drop them again. */
const loaded = new Map<string, HTMLImageElement>()

/** Fetches the pictures of a style before the first card is dealt. Drawn decks have none. */
export function preloadPictures(style: CardStyle): void {
  for (const suit of SUITS) {
    for (const rank of RANKS.filter(isCourt)) {
      const src = courtPicture(style, { suit, rank })
      if (!src || loaded.has(src)) continue
      const image = new Image()
      image.src = src
      loaded.set(src, image)
    }
  }
}
