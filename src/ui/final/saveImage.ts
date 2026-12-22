import display from '@fontsource-variable/grenze-gotisch/files/grenze-gotisch-latin-wght-normal.woff2?url'
import displayExt from '@fontsource-variable/grenze-gotisch/files/grenze-gotisch-latin-ext-wght-normal.woff2?url'
import text from '@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2?url'
import textExt from '@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-ext-wght-normal.woff2?url'

/** Pixels per unit of the drawing: 1500 wide, sharp on any phone. */
const SCALE = 2.5
const INKS = ['--paper', '--paper-2', '--ink', '--ink-2', '--red', '--steel', '--block', '--deep', '--lift', '--spot', '--on-block']
const EXT = 'U+0100-02BA, U+1E00-1E9F, U+20A0-20C0, U+2C60-2C7F'

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function fontFace(family: string, url: string, range?: string): Promise<string> {
  const data = await dataUrl(await (await fetch(url)).blob())
  return `@font-face{font-family:'${family}';font-weight:100 900;src:url(${data}) format('woff2');${range ? `unicode-range:${range};` : ''}}`
}

/** A drawing on the page as a PNG. An image knows nothing of the page, so it takes its fonts and inks along. */
export async function toPng(svg: SVGSVGElement): Promise<Blob> {
  const fonts = await Promise.all([
    fontFace('Grenze Gotisch Variable', display),
    fontFace('Grenze Gotisch Variable', displayExt, EXT),
    fontFace('Schibsted Grotesk Variable', text),
    fontFace('Schibsted Grotesk Variable', textExt, EXT),
  ])
  const { width, height } = svg.viewBox.baseVal
  const copy = svg.cloneNode(true) as SVGSVGElement
  const inks = getComputedStyle(svg)
  copy.removeAttribute('class')
  copy.setAttribute('width', String(width * SCALE))
  copy.setAttribute('height', String(height * SCALE))
  copy.setAttribute('style', INKS.map(v => `${v}:${inks.getPropertyValue(v)}`).join(';'))
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  style.textContent = fonts.join('')
  copy.prepend(style)

  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    // Safari reports the image ready before its fonts are.
    await new Promise(done => setTimeout(done, 200))
    const canvas = document.createElement('canvas')
    canvas.width = width * SCALE
    canvas.height = height * SCALE
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Phones get their share sheet, which can also save to the photos; everything else a download. */
export async function saveImage(blob: Blob, fileName: string): Promise<void> {
  const file = new File([blob], fileName, { type: 'image/png' })
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      // Not allowed here: download it instead.
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
