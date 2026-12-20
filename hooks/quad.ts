// Pixel art in quarter blocks: each cell holds 2 x 2 pixels in up to two colors, drawn with the
// block characters (▘▝▀▖▌▞▛▗▚▐▜▄▙▟█) that terminals render edge to edge themselves.

/** The quarter block for each mask: top-left 1, top-right 2, bottom-left 4, bottom-right 8. */
export const QUADRANTS = [' ', '▘', '▝', '▀', '▖', '▌', '▞', '▛', '▗', '▚', '▐', '▜', '▄', '▙', '▟', '█'] as const

/** A cell's four pixels as keys ('.' for none), top-left, top-right, bottom-left, bottom-right. */
export type QuadCell = { ch: string; fg?: string; bg?: string }

/**
 * One cell from four pixel keys: the key that fills the most pixels is drawn in the foreground,
 * the other, if any, fills the rest as the background; with no other, the rest stays clear.
 */
export const quadCell = (pixels: readonly string[]): QuadCell => {
  const counts = new Map<string, number>()

  for (const p of pixels) if (p !== '.') counts.set(p, (counts.get(p) ?? 0) + 1)
  if (counts.size === 0) return { ch: ' ' }
  const [fg, other] = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([key]) => key)
  // With two keys, draw the lesser one so a light or an eye stays a crisp dot on its ground.
  const shown = other !== undefined ? other : fg!
  let mask = 0

  pixels.forEach((p, i) => {
    if (p === shown) mask |= 1 << i
  })

  return other !== undefined ? { ch: QUADRANTS[mask] ?? '█', fg: shown, bg: fg } : { ch: QUADRANTS[mask] ?? '█', fg: shown }
}

/** Reads quarter-block art back into pixel rows: two pixels a character each way. */
export const decodeQuadrants = (lines: readonly string[], key: string): string[] => {
  const rows: string[] = []

  for (const line of lines) {
    let top = ''
    let bottom = ''

    for (const ch of line) {
      const mask = Math.max(0, QUADRANTS.indexOf(ch as (typeof QUADRANTS)[number]))
      top += (mask & 1 ? key : '.') + (mask & 2 ? key : '.')
      bottom += (mask & 4 ? key : '.') + (mask & 8 ? key : '.')
    }
    rows.push(top, bottom)
  }

  return rows
}

/** Cuts pixel rows into cells, row by row: `rows` must have an even count and even widths. */
export const toQuadCells = (rows: readonly string[]): QuadCell[][] => {
  const out: QuadCell[][] = []

  for (let y = 0; y < rows.length; y += 2) {
    const top = rows[y] ?? ''
    const bottom = rows[y + 1] ?? ''
    const line: QuadCell[] = []

    for (let x = 0; x < top.length; x += 2) {
      line.push(quadCell([top.charAt(x), top.charAt(x + 1), bottom.charAt(x), bottom.charAt(x + 1)]))
    }
    out.push(line)
  }

  return out
}
