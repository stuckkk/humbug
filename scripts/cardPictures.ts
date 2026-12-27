/**
 * Draws the pictures in src/ui/cards/pictures, which are too heavy to draw while playing: npx tsx scripts/cardPictures.ts
 * The drawings themselves are in windowCards.ts and inkCards.ts.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { SUITS } from '../src/core/cards'
import { inkBack, inkCard, inkSign } from './inkCards'
import { windowBack, windowCard } from './windowCards'

const OUT = fileURLToPath(new URL('../src/ui/cards/pictures/', import.meta.url))
/** Pixels per unit of the 100 × 150 card: sharp on phones with three pixels to the point. */
const SCALE = 5
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 500, height: 750 } })

/** `view` is the part of the drawing to keep, in units of the card. */
async function save(name: string, inner: string, quality = 0.84, [x, y, w, h] = [0, 0, 100, 150], scale = SCALE) {
  const clip = { x: 0, y: 0, width: w * scale, height: h * scale }
  await page.setContent(`<style>*{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${clip.width}" height="${clip.height}">${inner}</svg>`)
  const png = (await page.screenshot({ clip, omitBackground: true })).toString('base64')
  // The browser also turns the picture into WebP, so no other tool is needed.
  const webp = await page.evaluate<string>(`(async () => {
    const image = new Image()
    image.src = 'data:image/png;base64,${png}'
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    canvas.getContext('2d').drawImage(image, 0, 0)
    return canvas.toDataURL('image/webp', ${quality})
  })()`)
  const bytes = Buffer.from(webp.split(',')[1], 'base64')
  writeFileSync(path.join(OUT, `${name}.webp`), bytes)
  console.log(name, Math.round(bytes.length / 1024), 'KB')
}

for (const suit of SUITS) {
  for (const rank of ['J', 'Q', 'K', 'A'] as const) {
    await save(`window-${suit}-${rank}`, windowCard(suit, rank))
    await save(`ink-${suit}-${rank}`, inkCard(suit, rank))
  }
  await save(`window-${suit}`, windowCard(suit))
  await save(`ink-${suit}`, inkSign(suit), 0.9, [-12, -12, 24, 24], 8)
}
await save('window-back', windowBack())
await save('ink-back', inkBack())
await browser.close()
