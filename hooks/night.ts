// The band above the prompt: a quiet winter night, three rows tall, always gently moving.
//
// Drawn to look smooth in a terminal, which can only draw characters:
// - ridgelines in eighth blocks (▁▂▃▄▅▆▇█), eight steps of height a cell instead of two;
// - snow in braille dots, a 2 x 4 grid inside each cell, so flakes glide instead of jumping;
// - the moon, stars and the tree's star as font glyphs, which the terminal draws crisply;
// - colors eased in full 24-bit color, never switched on and off.
// Plain logic with no `$`, shared by the hooks module and the band's surface module.
import { toQuadCells } from './quad'
import type { BandProps, Row, Run } from './scene'

export const NIGHT_ROWS = 3
/** Eight frames a second: smooth snow, and slow enough to cost little. */
export const NIGHT_FRAME_MS = 125
/** The sleigh flies over by itself once in this many frames (90 seconds). */
export const AMBIENT_FLIGHT_EVERY = 720

const H8 = NIGHT_ROWS * 8

type RGB = readonly [number, number, number]

const hash = (n: number): number => {
  let x = (n ^ 0x9e3779b9) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0

  return (x ^ (x >>> 16)) >>> 0
}

const rnd = (n: number): number => hash(n) / 4294967296

const noise = (x: number, seed: number): number => {
  const i = Math.floor(x)
  const f = x - i
  const u = f * f * (3 - 2 * f)

  return rnd(i * 7919 + seed) * (1 - u) + rnd((i + 1) * 7919 + seed) * u
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const scale = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k]
/** 0..1, easing in and out, for anything that pulses. */
const wave = (phase: number): number => 0.5 - 0.5 * Math.cos(phase)

// A restrained palette: deep night blues, moonlit snow, and Claude's warm clay for accents.
const SKY_TOP: RGB = [8, 11, 24]
const SKY_MID: RGB = [15, 23, 44]
const SKY_LOW: RGB = [31, 45, 76]
const GLOW: RGB = [118, 138, 196]
const MOON: RGB = [248, 243, 224]
const SNOW_LIT: RGB = [196, 208, 230]
const SNOW_SHADE: RGB = [72, 88, 128]
const ROCK: RGB = [34, 42, 66]
const FOREST: RGB = [8, 17, 20]
const MIST: RGB = [30, 42, 70]
const TREE: RGB = [36, 104, 66]
/** The tree's green by column, darker on the side away from the moon. */
const TREE_GREENS: readonly RGB[] = [
  [22, 74, 44],
  [24, 80, 48],
  [28, 90, 54],
  [34, 102, 62],
  [40, 114, 70],
  [44, 122, 76],
  [46, 126, 78],
]
const STAR: RGB = [236, 240, 255]
const FLAKE: RGB = [244, 247, 255]
const GOLD: RGB = [246, 202, 104]
const CLAY: RGB = [217, 119, 87]
const IVORY: RGB = [240, 238, 230]
const MUTED: RGB = [178, 174, 164]
const DEER: RGB = [128, 94, 66]
const SLEIGH_RED: RGB = [206, 62, 56]
const NOSE: RGB = [255, 72, 64]
const LIGHTS: readonly RGB[] = [CLAY, GOLD, IVORY, [226, 92, 92], [150, 204, 156]]

// The Christmas tree under its star, a pixel a letter: G for branches, 1 to 5 for its lights.
const TREE_CELLS = toQuadCells([
  '......GG......',
  '....GGG1GG....',
  '..GG2GGGGG3G..',
  'GGG4GGGGG5GGGG',
])

const EIGHTHS = [' ', '▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'] as const

// Braille: the bit of each dot, by column (0, 1) and row (0 to 3) inside the cell.
const BRAILLE_BIT = [
  [0x01, 0x02, 0x04, 0x40],
  [0x08, 0x10, 0x20, 0x80],
] as const

/** Where everything that holds still stands, worked out once per width. */
type Layout = {
  w: number
  /** The mountains' height at each column, in eighths of a cell from the bottom. */
  mountain: Float32Array
  /** The pine forest along the bottom row, a glyph a column, and the tops of the tall pines above. */
  pines: string[]
  tops: Map<number, string>
  hasTree: boolean
  textX: number
  moonX: number
}

const layouts = new Map<number, Layout>()

const layoutFor = (w: number): Layout => {
  const cached = layouts.get(w)

  if (cached) return cached
  const hasTree = w >= 40
  const textX = hasTree ? 8 : 1
  const moonX = w - 9
  const mountain = new Float32Array(w + 2)

  // A range of peaks, each with its own height and slopes; the land is the highest at each column.
  const peaks: { x: number; h: number; left: number; right: number }[] = []

  for (let px = -6, i = 0; px < w + 20; i++) {
    const cx = px + 4 * rnd(i * 17 + 1)
    // Low foothills under the words, rising to peaks that may reach into the top row.
    const rise = clamp01((cx - textX - 16) / 22)
    peaks.push({ x: cx, h: 7 + (4 + 8 * rise) * rnd(i * 31 + 2), left: 0.9 + 0.9 * rnd(i * 7 + 3), right: 1 + 1.1 * rnd(i * 11 + 4) })
    px += 9 + 13 * rnd(i * 13 + 5)
  }
  for (let x = -1; x <= w; x++) {
    let top = 3

    for (const p of peaks) {
      const d = x - p.x
      top = Math.max(top, p.h - (d < 0 ? -d * p.left : d * p.right))
    }
    // A little roughness, so no slope is a ruler line.
    mountain[x + 1] = Math.min(19.5, top + 0.7 * (noise(x / 2.3, 19) - 0.5))
  }

  // Pines in quarter blocks, which every terminal draws itself, edge to edge, so they keep their
  // shape in any font. Each is three cells wide around a center column, so it stands straight:
  // small ▄█▄, a spire (█ over ▟█▙), and a tall one in two tiers (▗█▖ over ▄█▄).
  // ' ' marks the snowy ground between them.
  const pines: string[] = Array.from({ length: w }, () => ' ')
  const tops = new Map<number, string>()
  let x = hasTree ? 8 : 0

  while (x + 2 < w) {
    const h = hash(x * 977 + 3)
    const kind = h % 10
    pines[x + 1] = '█'

    if (kind < 3) {
      pines[x] = '▄'
      pines[x + 2] = '▄'
      tops.set(x, '▗')
      tops.set(x + 1, '█')
      tops.set(x + 2, '▖')
    } else if (kind < 6) {
      pines[x] = '▟'
      pines[x + 2] = '▙'
      tops.set(x + 1, '█')
    } else {
      pines[x] = '▄'
      pines[x + 2] = '▄'
    }
    x += 3 + ((h >>> 8) % 3 === 0 ? 1 : 0)
  }
  const layout: Layout = { w, mountain, pines, tops, hasTree, textX, moonX }

  if (layouts.size > 8) layouts.clear()
  layouts.set(w, layout)

  return layout
}

const skyAt = (L: Layout, x: number, e: number, _t: number): RGB => {
  const v = clamp01(e / H8)
  const c = v > 0.5 ? mix(SKY_MID, SKY_TOP, (v - 0.5) * 2) : mix(SKY_LOW, SKY_MID, v * 2)
  // The moon's halo; a cell is twice as tall as it is wide.
  const dy = (e - 20) / 4
  const d2 = (x - L.moonX) ** 2 + dy * dy

  return mix(c, GLOW, 0.32 * Math.exp(-d2 / 42))
}

const mountainAt = (L: Layout, x: number, e: number): RGB => {
  const top = L.mountain[x + 1] ?? 0
  const depth = top - e
  // The moon is up on the right: the slopes that face it are lit, the others in blue shadow.
  const slope = (L.mountain[x + 2] ?? top) - (L.mountain[x] ?? top)
  const light = clamp01(0.5 - slope * 0.45)
  // Snow all over, brightest at the summits, rock showing only low on the steep shaded faces.
  const snow = mix(SNOW_SHADE, SNOW_LIT, light * (0.55 + 0.45 * clamp01(1 - depth / 7)))
  const rocky = clamp01((depth - 5) / 6) * (1 - light) * 0.6
  const c = mix(snow, ROCK, rocky)

  // The lower slopes fade into the dark of the valley, behind the pines.
  return mix(c, MIST, 0.75 * clamp01(1 - e / 9) ** 1.4)
}

/** What shows at column x, height e (in eighths from the bottom). */
const colorAt = (L: Layout, x: number, e: number, t: number): RGB => {
  if (e < (L.mountain[x + 1] ?? 0)) return mountainAt(L, x, e)

  return skyAt(L, x, e, t)
}

type Cell = { ch: string; fg?: RGB; bg: RGB; bold?: boolean; fixed?: boolean; open?: boolean }

// Santa's sleigh, facing left, in braille dots (four dots tall, two wide a cell), like the snow:
// three reindeer, the harness, and the sleigh with Santa in it.
const SLEIGH = [
  'd.d..d.d..d.d.......ss..',
  'dd...dd...dd.......sss..',
  '.ddd..ddd..dddggrrrrrrr.',
  '.d.d..d.d..d.d...rrrrr..',
] as const
const SLEIGH_COLORS: Record<string, RGB> = { d: [176, 136, 98], g: GOLD, r: SLEIGH_RED, s: [232, 84, 74] }
const SLEIGH_CELLS = SLEIGH[0].length / 2
/** Cells the sleigh moves each frame. */
const SLEIGH_SPEED = 1.5

/** How many frames a flight over `columns` cells takes. */
export const nightFlightFrames = (columns: number): number => Math.ceil((columns + SLEIGH_CELLS + 12) / SLEIGH_SPEED) + 1

// The presents under the tree on Christmas Day, one cell each: their colors.
const UNDER_TREE: readonly RGB[] = [
  [222, 66, 60],
  [246, 202, 104],
  [110, 160, 230],
]

const HEX: string[] = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'))
const hex = (c: RGB, step: number): string => {
  const q = (v: number): string => HEX[Math.max(0, Math.min(255, Math.round(v / step) * step))] ?? '00'

  return `#${q(c[0])}${q(c[1])}${q(c[2])}`
}

const fit = (options: readonly string[], room: number): string => options.find(s => s.length <= room) ?? ''

/**
 * One frame of the night: `NIGHT_ROWS` rows, `columns` wide. `tick` counts frames; `flight` is
 * the sleigh's frame while it flies.
 */
export const nightBand = (
  props: BandProps,
  columns: number,
  tick: number,
  still = false,
  flight?: number,
): Row[] => {
  const w = Math.max(1, Math.floor(columns))
  const L = layoutFor(w)
  const t = still ? 0 : tick
  const grid: Cell[][] = []

  // The land and the sky, every cell.
  for (let r = 0; r < NIGHT_ROWS; r++) {
    const row: Cell[] = []
    const bottom = (NIGHT_ROWS - 1 - r) * 8
    const top = bottom + 8

    for (let x = 0; x < w; x++) {
      const solid = L.mountain[x + 1] ?? 0
      const level = Math.round(solid - bottom)

      if (level > 0 && level < 8) {
        // The ridgeline crosses this cell: an eighth block, land below and sky above.
        row.push({ ch: EIGHTHS[level] ?? '█', fg: colorAt(L, x, solid - 0.5, t), bg: skyAt(L, x, (solid + top) / 2, t) })
      } else {
        // A whole cell of sky or of land: its upper and lower halves shaded apart.
        row.push({ ch: '▀', fg: colorAt(L, x, top - 2, t), bg: colorAt(L, x, bottom + 2, t), open: true })
      }
    }
    grid.push(row)
  }

  // The pines in front, dark against the mist.
  const bottom = grid[NIGHT_ROWS - 1]!

  for (let x = 0; x < w; x++) {
    const ch = L.pines[x] ?? ' '
    const behind = colorAt(L, x, 4, t)
    // Between the pines, a thin line of snow on the forest floor.
    bottom[x] =
      ch === '█'
        ? { ch: ' ', bg: FOREST }
        : ch === ' '
          ? { ch: '▁', fg: mix(SNOW_SHADE, SNOW_LIT, 0.3 + 0.2 * noise(x / 3, 71)), bg: behind }
          : { ch, fg: FOREST, bg: behind }
  }
  for (const [x, ch] of L.tops) {
    const cell = grid[NIGHT_ROWS - 2]?.[x]

    if (cell) grid[NIGHT_ROWS - 2]![x] = { ch, fg: FOREST, bg: colorAt(L, x, 12, t) }
  }
  const at = (r: number, x: number): Cell | undefined => grid[r]?.[x]
  const put = (r: number, x: number, cell: Omit<Cell, 'bg'> & { bg?: RGB }): void => {
    const old = at(r, x)

    if (old === undefined || old.fixed) return
    grid[r]![x] = { ...cell, bg: cell.bg ?? mix(old.fg ?? old.bg, old.bg, 0.5), fixed: true }
  }

  // The words: the countdown, and the present that just opened.
  const room = Math.max(0, w - L.textX - 14)
  const countdown = fit(props.countdown, room)
  let x = L.textX

  for (const ch of countdown) {
    if (props.christmas) {
      // Merry Christmas, in a slow shimmer from holly red to gold along the words.
      put(0, x, { ch, fg: mix([230, 72, 66], GOLD, wave(t * 0.12 - x * 0.35)), bold: true })
    } else {
      put(0, x, { ch, fg: /[0-9]/.test(ch) ? CLAY : IVORY, bold: /[0-9]/.test(ch) })
    }
    x += 1
  }

  // The Christmas tree: a crisp star over pixel branches, lights that glow and fade.
  if (L.hasTree) {
    const busy = props.working || props.celebrating
    const speed = props.celebrating ? 0.6 : props.working ? 0.22 : 0.06
    const bulb = (n: number): RGB => {
      const phase = t * speed + n * 1.9
      const from = LIGHTS[(n + Math.floor(phase / Math.PI)) % LIGHTS.length] ?? GOLD
      const to = LIGHTS[(n + Math.floor(phase / Math.PI) + 1) % LIGHTS.length] ?? GOLD

      return mix(from, to, wave(phase % Math.PI))
    }
    put(0, 3, { ch: '★', fg: mix(GOLD, IVORY, busy ? wave(t * 0.3) * 0.6 : wave(t * 0.05) * 0.3), bold: true })
    // The tree in quarter-block pixels, lit from the moon's side, its lights single pixels.
    TREE_CELLS.forEach((cells, k) => {
      cells.forEach((cell, x) => {
        if (cell.ch === ' ') return
        const green = TREE_GREENS[x] ?? TREE
        const color = (key: string | undefined): RGB | undefined =>
          key === undefined ? undefined : key === 'G' ? green : bulb(Number(key) - 1)
        const r = k + 1
        put(r, x, { ch: cell.ch, fg: color(cell.fg), bg: color(cell.bg) ?? colorAt(L, x, (NIGHT_ROWS - 1 - r) * 8 + 4, t) })
      })
    })
  }

  /** The braille sleigh with its reindeer, its left edge at `head`, on row `r`. */
  const drawSleigh = (r: number, head: number, bgAt: (x: number) => RGB, fromX = 0): void => {
    if (head - 1 >= fromX) put(r, head - 1, { ch: '•', fg: NOSE, bold: true, bg: bgAt(head - 1) })
    for (let c = 0; c < SLEIGH_CELLS; c++) {
      let mask = 0
      const counts = new Map<string, number>()

      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const key = SLEIGH[dy]?.charAt(c * 2 + dx) ?? '.'

          if (key === '.') continue
          mask |= BRAILLE_BIT[dx]?.[dy] ?? 0
          counts.set(key, (counts.get(key) ?? 0) + 1)
        }
      }
      if (mask === 0 || !at(r, head + c) || head + c < fromX) continue
      const key = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'd'
      put(r, head + c, { ch: String.fromCharCode(0x2800 + mask), fg: SLEIGH_COLORS[key] ?? GOLD, bg: bgAt(head + c), bold: true })
    }
  }

  // On Christmas Day, presents under the tree.
  if (props.christmas && L.hasTree) {
    UNDER_TREE.forEach((color, i) => put(NIGHT_ROWS - 1, 7 + i, { ch: i === 1 ? '▃' : '▄', fg: color, bg: colorAt(L, 7 + i, 4, t) }))
  }

  // Santa's sleigh across the top row, Rudolph's nose glowing, a trail of sparkles fading behind.
  if (flight !== undefined && flight >= 0 && !still) {
    const head = w - Math.floor(flight * SLEIGH_SPEED)
    // It flies behind the words and the tree, so it fades out where they start.
    drawSleigh(0, head, x => skyAt(L, x, 20, t), L.textX + fit(props.countdown, Math.max(0, w - L.textX - 14)).length + 1)
    for (let k = 0; k < 9; k++) {
      const tx = head + SLEIGH_CELLS + 1 + k
      const cell = at(0, tx)

      // The sparkles pass behind the moon.
      if (cell && tx !== L.moonX && tx > L.textX + 20 && hash(k * 31 + t) % 4 !== 0) {
        const bg = skyAt(L, tx, 20, t)
        put(0, tx, { ch: k % 3 === 0 ? '✦' : '·', fg: mix(bg, GOLD, clamp01(0.95 - k * 0.1)), bg })
      }
    }
  }

  // The moon, and stars that fade in and out, each at its own pace.
  put(0, L.moonX, { ch: '●', fg: MOON, bg: skyAt(L, L.moonX, 20, t) })
  for (let r = 0; r < 2; r++) {
    for (let sx = 0; sx < w; sx++) {
      const cell = at(r, sx)
      const s = hash(sx * 733 + r * 97 + 5)

      if (!cell || !cell.open || s % 17 !== 0 || Math.abs(sx - L.moonX) < 4) continue
      // Only where the whole cell is sky.
      if ((L.mountain[sx + 1] ?? 0) > (NIGHT_ROWS - 1 - r) * 8) continue
      const bg = mix(cell.fg ?? cell.bg, cell.bg, 0.5)
      const glow = props.celebrating ? (LIGHTS[s % LIGHTS.length] ?? STAR) : STAR
      const pulse = wave(t * (0.03 + (s % 5) * 0.012) * (props.celebrating ? 4 : 1) + (s % 628) / 100)
      put(r, sx, { ch: s % 5 === 0 ? '✦' : '·', fg: mix(bg, glow, 0.25 + 0.75 * pulse), bg })
    }
  }

  // Snow in braille dots, at three depths: far flakes dim and slow, near ones bright and quicker.
  const dots = new Map<number, { mask: number; bright: number }>()
  const count = Math.floor(w * (props.celebrating ? 0.9 : 0.32))

  for (let i = 0; i < count; i++) {
    const h = hash(i * 2654435 + 99)
    const depth = h % 3
    const speed = [0.16, 0.3, 0.5][depth] ?? 0.3
    const alpha = [0.4, 0.68, 1][depth] ?? 0.68
    const phase = ((h >>> 8) % 1000) / 1000
    const sy = Math.floor((phase * 13 + t * speed) % 13) - 1

    if (sy < 0 || sy >= NIGHT_ROWS * 4) continue
    const drift = ((h >>> 4) % (w * 16)) / 8 + t * speed * 0.7 + Math.sin(t * 0.05 + phase * 6.28) * 1.4
    const sx = Math.floor(((drift % (w * 2)) + w * 2) % (w * 2))
    const key = Math.floor(sy / 4) * w + Math.floor(sx / 2)
    const dot = dots.get(key) ?? { mask: 0, bright: 0 }
    dot.mask |= BRAILLE_BIT[sx % 2]?.[sy % 4] ?? 0
    dot.bright = Math.max(dot.bright, alpha)
    dots.set(key, dot)
  }
  for (const [key, dot] of dots) {
    const r = Math.floor(key / w)
    const cx = key % w
    const cell = at(r, cx)

    // Flakes fall over whole cells of sky or land, never across a ridgeline or a glyph.
    if (!cell || !cell.open) continue
    const bg = mix(cell.fg ?? cell.bg, cell.bg, 0.5)
    put(r, cx, { ch: String.fromCharCode(0x2800 + dot.mask), fg: mix(bg, FLAKE, dot.bright), bg })
  }

  // Into runs of one style each; coarser colors keep a very wide band within its bounds.
  const toRows = (step: number): Row[] =>
    grid.map(cells => {
      const row: Row = []

      for (const cell of cells) {
        const bg = hex(cell.bg, step)
        const fg = cell.fg === undefined ? undefined : hex(cell.fg, step)
        // A half block whose halves match is a plain cell of background.
        const plain = cell.ch === ' ' || (cell.ch === '▀' && fg === bg)
        const ch = plain ? ' ' : cell.ch
        const color = plain ? undefined : fg
        const last = row[row.length - 1]

        if (last !== undefined && last.bg === bg && (last.bold === true) === (cell.bold === true) && (plain ? last.text.endsWith(' ') || last.color === undefined : last.color === color)) {
          last.text += ch
        } else {
          const run: Run = { text: ch, bg }

          if (color !== undefined) run.color = color
          if (cell.bold === true) run.bold = true
          row.push(run)
        }
      }

      return row
    })
  let rows = toRows(3)

  for (const step of [6, 10, 16]) {
    if (rows.reduce((n, row) => n + row.length, 0) <= 700) break
    rows = toRows(step)
  }

  return rows
}
