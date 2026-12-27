import type { Card } from '../../../core/cards'
import type { CardStyle } from '../../../settings/clientSettings'

/** Finished pictures, made by scripts/cardPictures.ts: `window-hearts-K`, `ink-back`, ... */
const FILES = import.meta.glob<string>('../pictures/*.webp', { eager: true, query: '?url&no-inline', import: 'default' })

export const picture = (name: string): string | undefined => FILES[`../pictures/${name}.webp`]
export const cardPicture = (style: CardStyle, { suit, rank }: Pick<Card, 'suit' | 'rank'>): string | undefined => picture(`${style}-${suit}-${rank}`)

/** Kept, so that the browser does not drop them again. */
const loaded = new Map<string, HTMLImageElement>()

/** Fetches the pictures of a style before the first card is dealt. Drawn decks have none. */
export function preloadPictures(style: CardStyle): void {
  for (const [file, src] of Object.entries(FILES)) {
    if (!file.startsWith(`../pictures/${style}-`) || loaded.has(src)) continue
    const image = new Image()
    image.src = src
    loaded.set(src, image)
  }
}
