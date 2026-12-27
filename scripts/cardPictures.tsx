/**
 * Draws the pictures in src/ui/cards/pictures that are too heavy to draw while playing:
 * npx tsx --tsconfig tsconfig.node.json scripts/cardPictures.tsx [folder of the standard deck]
 * The courts of the Brush deck come from brushScenes.tsx. Those of the standard deck are cut out of Adrian Kennard's
 * cards (CC0): unpack https://www.me.uk/cards/makeadeck.cgi?size=bridge3&ace=Plain&back=Goodall&modern=on&zip=1 and
 * name the folder; without it only the Brush pictures are drawn again.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { renderToStaticMarkup } from 'react-dom/server'
import { SUITS } from '../src/core/cards'
import { BRUSH_PAPER } from '../src/ui/cards/decks/strokes'
import { COURT_BOX } from '../src/ui/cards/decks/standardShapes'
import { Scene } from './brushScenes'

const OUT = fileURLToPath(new URL('../src/ui/cards/pictures/', import.meta.url))
/** Pixels per unit of the 100 × 150 card: sharp on phones with three pixels to the point. */
const SCALE = 5
const COURTS = ['J', 'Q', 'K'] as const
const deck = process.argv[2]

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 100, height: 150 }, deviceScaleFactor: SCALE })

async function save(name: string, svg: string, clip: { x: number; y: number; width: number; height: number }, quality: number) {
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${svg}`)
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

const svg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 150" width="100" height="150">${inner}</svg>`
const all = { x: 0, y: 0, width: 100, height: 150 }

for (const suit of SUITS) {
  for (const rank of COURTS) {
    const scene = (
      <svg viewBox="0 0 100 150" width="100" height="150">
        <rect x="1" y="1" width="98" height="148" rx="6.5" fill={BRUSH_PAPER} />
        <Scene suit={suit} rank={rank} />
      </svg>
    )
    await save(`brush-${suit}-${rank}`, renderToStaticMarkup(scene), all, 0.82)
  }
}

if (deck) {
  const printed = (file: string) => {
    const text = readFileSync(path.join(deck, `${file}.svg`), 'utf8')
    return text.slice(text.indexOf('>', text.indexOf('<svg')) + 1, text.lastIndexOf('</svg>')).replace(/<rect width="211"[^>]*>(<\/rect>)?/, '')
  }
  const placed = (inner: string) => svg(`<g transform="translate(50 75) scale(.4559)">${inner}</g>`)
  for (const suit of SUITS) {
    for (const rank of COURTS) {
      // Without the index and the small sign in the corners, which the app draws itself.
      const court = printed(rank + suit[0].toUpperCase()).replace(/<use [^>]*height="(32|26\.769)"[^>]*>(<\/use>)?/g, '')
      await save(`standard-${suit}-${rank}`, placed(court), COURT_BOX, 0.72)
    }
  }
  // The scrollwork is black: turned white, with the gaps left open.
  await save('standard-back', placed(printed('1B').replaceAll('"black"', '"white"')), all, 0.8)
}
await browser.close()
