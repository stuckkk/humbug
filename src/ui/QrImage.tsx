import type { QrCode } from './qr'

/** The empty edge scanners need around a code, in modules. */
const MARGIN = 4

/** A QR code printed in ink; it needs a light background. */
export function QrImage({ code, label, className }: { code: QrCode; label: string; className?: string }) {
  const size = code.length + 2 * MARGIN
  // One bar per run of dark modules, so that no hairlines show between neighbours.
  const path = code
    .flatMap((row, y) =>
      row.map((dark, x) => {
        if (!dark || row[x - 1]) return ''
        const end = row.indexOf(false, x)
        const length = (end < 0 ? row.length : end) - x
        return `M${x + MARGIN} ${y + MARGIN}h${length}v1h${-length}z`
      }),
    )
    .join('')
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} role="img" aria-label={label} shapeRendering="crispEdges">
      <path d={path} fill="currentColor" />
    </svg>
  )
}
