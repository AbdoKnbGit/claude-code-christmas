// What the band above the prompt, the falling snow and the welcome card draw, as rows of colored
// runs. Plain logic with no `$`, so the hooks module, the surface modules and the preview share it.

export type Run = { text: string; color?: string; bg?: string; bold?: boolean; dim?: boolean }
export type Row = Run[]

export const COLORS = {
  red: '#e5484d',
  deepRed: '#b8282d',
  green: '#3fb950',
  pine: '#2f8f46',
  gold: '#f2c94c',
  snow: '#f4f6fb',
  frost: '#aab7cc',
  slate: '#6c7a96',
  fur: '#ffffff',
  claude: '#d97757',
  claudeShade: '#b35a3d',
  muted: '#8b949e',
} as const

const BULBS = ['#ff6b6b', '#ffd43b', '#69db7c', '#74c0fc', '#da77f2'] as const
const BULB_IDLE = '#d9a441'
const CONFETTI = ['#ff6b6b', '#ffd43b', '#69db7c', '#74c0fc', '#da77f2', '#ffffff'] as const

/** One frame of the band every this many milliseconds: slow enough to never flash. */
export const FRAME_MS = 450

/** The band's height in rows. */
export const BAND_ROWS = 3

/** Set to false to keep the band's snowy mountain peaks out (`/christmas peaks off` does it too). */
export const SHOW_PEAKS_BY_DEFAULT = true

export type BandProps = {
  /** True while Claude is working: the tree's lights twinkle. */
  working: boolean
  /** True for the few seconds of the Christmas burst. */
  celebrating: boolean
  /** Draw the snowy mountain peaks along the bottom of the band. */
  peaks: boolean
  /** The countdown, longest first. */
  countdown: readonly string[]
  /** Counts Santa's flights: each new value sends the sleigh across the band once. */
  sleigh: number
  /** The painted night scene, or the classic drawing. */
  painted: boolean
  /** It is Christmas Day: presents under the tree, and the greeting shimmers. */
  christmas: boolean
}

// A cheap deterministic hash, so each flake and bulb has its own rhythm.
const hash = (n: number): number => {
  let x = (n ^ 0x9e3779b9) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0

  return (x ^ (x >>> 16)) >>> 0
}

type Cell = { ch: string; color?: string; bold?: boolean; dim?: boolean }

const blank = (): Cell => ({ ch: ' ' })

/** Joins neighbouring cells of the same style into runs. */
const toRow = (cells: readonly Cell[]): Row => {
  const row: Row = []

  for (const cell of cells) {
    const last = row[row.length - 1]

    if (last !== undefined && last.color === cell.color && last.bold === cell.bold && last.dim === cell.dim) {
      last.text += cell.ch
    } else {
      const run: Run = { text: cell.ch }

      if (cell.color !== undefined) run.color = cell.color
      if (cell.bold === true) run.bold = true
      if (cell.dim === true) run.dim = true
      row.push(run)
    }
  }

  return row
}

// The little tree at the band's left: a star, two tiers, and bulbs at the marked cells.
const TREE = ['  ★  ', ' ▟●▙ ', '▟●█●▙'] as const
const TREE_WIDTH = 5
const GAP = 2

const bulbColor = (bulb: number, tick: number, props: BandProps): string => {
  if (props.celebrating) {
    return BULBS[(bulb + tick) % BULBS.length] ?? COLORS.gold
  }
  if (!props.working) {
    return BULB_IDLE
  }
  // Each bulb changes on its own beat, every 2 to 4 frames.
  const beat = 2 + (hash(bulb) % 3)
  const step = Math.floor((tick + hash(bulb * 7)) / beat)

  return BULBS[(bulb + step) % BULBS.length] ?? COLORS.gold
}

const treeCell = (row: number, column: number, tick: number, props: BandProps, bulb: { n: number }): Cell => {
  const ch = TREE[row]?.[column] ?? ' '

  if (ch === '★') {
    const glint = props.working || props.celebrating ? tick % 2 === 0 : true

    return { ch, color: glint ? COLORS.gold : '#fff3bf', bold: true }
  }
  if (ch === '●') {
    bulb.n += 1

    return { ch, color: bulbColor(bulb.n, tick, props) }
  }
  if (ch === ' ') {
    return blank()
  }

  return { ch, color: COLORS.pine }
}

/** Where the ridge of peaks stands: summits about every 11 cells, some tall, some small hills. */
const peakAt = (x: number): { summit: boolean; tall: boolean } => {
  const slot = Math.floor(x / 11)
  const offset = 3 + (hash(slot * 13) % 6)

  return { summit: x % 11 === offset, tall: hash(slot * 31) % 3 !== 0 }
}

const ridge = (width: number): { top: (Cell | null)[]; base: (Cell | null)[] } => {
  const top: (Cell | null)[] = Array.from({ length: width }, () => null)
  const base: (Cell | null)[] = Array.from({ length: width }, () => null)

  for (let x = 0; x < width; x++) {
    const { summit, tall } = peakAt(x)

    if (!summit) continue
    if (tall && x >= 1 && x + 2 < width) {
      // A tall peak: a snowy cap on the middle row, the rock below it.
      top[x] = { ch: '/', color: COLORS.snow, bold: true }
      top[x + 1] = { ch: '\\', color: COLORS.snow, bold: true }
      base[x - 1] = { ch: '/', color: COLORS.slate }
      base[x] = { ch: '▒', color: COLORS.frost }
      base[x + 1] = { ch: '▒', color: COLORS.frost }
      base[x + 2] = { ch: '\\', color: COLORS.slate }
    } else if (x + 1 < width) {
      // A small snowy hill.
      base[x] = { ch: '/', color: COLORS.snow }
      base[x + 1] = { ch: '\\', color: COLORS.snow }
    }
  }

  return { top, base }
}

const flakeAt = (x: number, y: number, tick: number, heavy: boolean): Cell | null => {
  const h = hash(x * 92821 + 17)
  const density = heavy ? 2 : 4

  if (h % density !== 0) return null
  // Each column's flake falls one row every few frames, from its own start.
  const speed = 2 + (h % 3)
  const fall = Math.floor((tick + (h >>> 8)) / speed) % (BAND_ROWS + 2)

  if (fall !== y) return null
  const ch = (h >>> 4) % 3 === 0 ? '*' : '·'

  return { ch, color: (h >>> 6) % 2 === 0 ? COLORS.snow : COLORS.frost }
}

const confettiAt = (x: number, y: number, tick: number): Cell | null => {
  const h = hash(x * 7919 + y * 104729 + tick * 15485863)

  if (h % 4 !== 0) return null
  const ch = '*+o~'.charAt((h >>> 3) % 4)

  return { ch, color: CONFETTI[(h >>> 7) % CONFETTI.length] ?? COLORS.gold, bold: true }
}

const fit = (options: readonly string[], room: number): string => options.find(s => s.length <= room) ?? ''

// Santa's sleigh, flying right to left: Rudolph's red nose in front, three reindeer, the sleigh,
// and a trail of sparkles behind.
const BROWN = '#a0703c'
const SLEIGH: readonly Cell[] = [
  { ch: '•', color: '#ff3b30', bold: true },
  { ch: 'Ψ', color: BROWN, bold: true },
  { ch: '-', color: '#f2c94c' },
  { ch: 'Ψ', color: BROWN, bold: true },
  { ch: '-', color: '#f2c94c' },
  { ch: 'Ψ', color: BROWN, bold: true },
  { ch: '=', color: '#f2c94c' },
  { ch: '╰', color: '#e5484d', bold: true },
  { ch: '▄', color: '#e5484d' },
  { ch: '●', color: '#ffffff', bold: true },
  { ch: '▟', color: '#e5484d' },
  { ch: ' ' },
  { ch: '*', color: '#f2c94c', bold: true },
  { ch: '·', color: '#f4f6fb' },
  { ch: '·', color: '#f2c94c' },
  { ch: ' ' },
  { ch: '·', color: '#aab7cc' },
]

/** Cells the sleigh moves each frame. */
export const SLEIGH_SPEED = 3

/** How many frames a flight over `width` cells takes. */
export const flightFrames = (width: number): number => Math.ceil((width + SLEIGH.length) / SLEIGH_SPEED) + 1

/** The band, one frame: three rows `columns` wide. `flight` is the sleigh's frame, if it flies. */
export const bandRows = (props: BandProps, columns: number, tick: number, still = false, flight?: number): Row[] => {
  const width = Math.max(0, columns)
  const t = still ? 0 : tick
  const rows: Cell[][] = Array.from({ length: BAND_ROWS }, () => Array.from({ length: width }, blank))
  const bulb = { n: 0 }
  const hasTree = width >= TREE_WIDTH + GAP + 4
  const left = hasTree ? TREE_WIDTH + GAP : 0

  if (hasTree) {
    for (let y = 0; y < BAND_ROWS; y++) {
      for (let x = 0; x < TREE_WIDTH; x++) {
        const row = rows[y]

        if (row) row[x] = treeCell(y, x, t, props, bulb)
      }
    }
  }
  const room = width - left
  const taken: boolean[][] = Array.from({ length: BAND_ROWS }, () => Array.from({ length: width }, () => false))

  // The countdown on the top row.
  const top = rows[0]
  const countdown = fit(props.countdown, room)

  if (top) {
    for (let i = 0; i < countdown.length && left + i < width; i++) {
      top[left + i] = { ch: countdown.charAt(i), color: props.celebrating ? COLORS.red : COLORS.green, bold: true }
      taken[0]![left + i] = true
    }
    // Keep one clear cell after the words, so no flake or confetti touches them.
    if (countdown.length > 0 && left + countdown.length < width) taken[0]![left + countdown.length] = true
  }

  // The snowy peaks along the bottom, or a line of snow on the ground.
  const ground = rows[BAND_ROWS - 1]
  const middle = rows[1]

  if (props.peaks && ground && middle) {
    const { top: caps, base } = ridge(room)

    for (let i = 0; i < room; i++) {
      const cap = caps[i]
      const rock = base[i]

      if (cap) {
        middle[left + i] = cap
        taken[1]![left + i] = true
      }
      if (rock) {
        ground[left + i] = rock
        taken[2]![left + i] = true
      }
    }
  }
  if (ground) {
    for (let i = 0; i < room; i++) {
      if (!taken[2]![left + i]) {
        ground[left + i] = { ch: '▁', color: COLORS.snow, dim: true }
        taken[2]![left + i] = true
      }
    }
  }

  // Snow falling over the free cells, or confetti on Christmas.
  for (let y = 0; y < BAND_ROWS; y++) {
    const row = rows[y]

    if (!row) continue
    for (let x = left; x < width; x++) {
      if (taken[y]![x]) continue
      const cell = props.celebrating && !still ? confettiAt(x, y, t) : flakeAt(x, y, t, false)

      if (cell) row[x] = cell
    }
  }

  // Santa's sleigh crossing the middle row, right to left, over the peaks.
  if (flight !== undefined && flight >= 0 && !still && middle) {
    const head = width - flight * SLEIGH_SPEED

    for (let i = 0; i < SLEIGH.length; i++) {
      const x = head + i
      const cell = SLEIGH[i]

      if (cell && x >= left && x < width && cell.ch !== ' ') middle[x] = cell
    }
  }

  return rows.map(toRow)
}

// The little Claude, in a red Santa hat with a white trim and bobble.
const R = COLORS.red
const W = COLORS.fur
const O = COLORS.claude

/** The welcome card's mascot: six rows, ten cells wide. */
export const MASCOT: Row[] = [
  [{ text: '     ' }, { text: '▄▄▄', color: R }, { text: '●', color: W, bold: true }, { text: ' ' }],
  [{ text: '   ' }, { text: '▄████▀', color: R }, { text: ' ' }],
  [{ text: '  ' }, { text: '▀▀▀▀▀▀▀▀', color: W }],
  [{ text: '  ' }, { text: '▐▛███▜▌', color: O }, { text: ' ' }],
  [{ text: ' ' }, { text: '▝▜█████▛▘', color: O }],
  [{ text: '   ' }, { text: '▘▘ ▝▝', color: O }, { text: '  ' }],
]

export const MASCOT_WIDTH = 10
