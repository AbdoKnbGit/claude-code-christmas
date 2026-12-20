// Snow behind the whole terminal window (its fullscreen layout), in braille dots: each cell is a
// 2 x 4 grid of dots, so flakes glide smoothly instead of jumping a cell at a time. Three depths:
// far flakes dim and slow, near ones bright and quicker, all drifting with the wind and swaying.
// No background color: the flakes sit on the terminal's own, in the cells the interface left blank.
import type { Row } from './scene'

const hash = (n: number): number => {
  let x = (n ^ 0x9e3779b9) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0

  return (x ^ (x >>> 16)) >>> 0
}

/** Eight frames a second. */
export const SNOWFALL_FRAME_MS = 125

const BIT = [
  [0x01, 0x02, 0x04, 0x40],
  [0x08, 0x10, 0x20, 0x80],
] as const

const LAYERS = [
  { speed: 0.22, color: '#3e4a63', share: 5 },
  { speed: 0.38, color: '#7d8bab', share: 3 },
  { speed: 0.62, color: '#e3e9f5', share: 2 },
] as const

/** One frame of snow over `columns` by `rows` cells. `heavy` for the Christmas burst. */
export const snowfall = (columns: number, rows: number, tick: number, heavy: boolean): Row[] => {
  const w = Math.max(1, columns)
  const h = Math.max(1, rows)
  const mask = new Uint8Array(w * h)
  const depth = new Int8Array(w * h).fill(-1)
  // Capped, so even a very large window stays well within what one drawing may hold.
  const count = Math.min(heavy ? 560 : 400, Math.floor((w * h) / (heavy ? 16 : 38)))
  const subW = w * 2
  const subH = h * 4

  for (let i = 0; i < count; i++) {
    const r = hash(i * 2654435 + 17)
    const pick = r % 10
    const layer = pick < LAYERS[0].share ? 0 : pick < LAYERS[0].share + LAYERS[1].share ? 1 : 2
    const { speed } = LAYERS[layer]!
    const phase = ((r >>> 8) % 4096) / 4096
    const sy = Math.floor((phase * (subH + 4) + tick * speed) % (subH + 4)) - 2

    if (sy < 0 || sy >= subH) continue
    const drift = ((r >>> 4) % (subW * 8)) / 8 + tick * speed * 0.6 + Math.sin(tick * 0.045 + phase * 6.283) * 1.6
    const sx = Math.floor(((drift % subW) + subW) % subW)
    const cell = Math.floor(sy / 4) * w + Math.floor(sx / 2)
    mask[cell] = (mask[cell] ?? 0) | (BIT[sx % 2]?.[sy % 4] ?? 0)
    depth[cell] = Math.max(depth[cell] ?? -1, layer)
  }

  const out: Row[] = []

  for (let y = 0; y < h; y++) {
    const row: Row = []

    for (let x = 0; x < w; x++) {
      const m = mask[y * w + x] ?? 0
      const ch = m === 0 ? ' ' : String.fromCharCode(0x2800 + m)
      const color = m === 0 ? undefined : LAYERS[depth[y * w + x] ?? 0]?.color
      const last = row[row.length - 1]

      if (last !== undefined && (m === 0 ? last.color === undefined : last.color === color)) {
        last.text += ch
      } else {
        row.push(color === undefined ? { text: ch } : { text: ch, color })
      }
    }
    out.push(row)
  }

  return out
}
