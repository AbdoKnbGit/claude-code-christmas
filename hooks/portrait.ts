// The welcome card's portrait: Claude Code's own mascot, its shape and size unchanged, dressed
// as Santa: the hat, a white beard, the red suit with white cuffs. Drawn in quarter blocks, the
// same characters Claude Code draws its mascot with.
import { toQuadCells } from './quad'
import type { Row, Run } from './scene'

// A pixel a letter: R red, W white fur and beard, o Claude's own face. Below the hat, every
// pixel is where Claude Code's mascot has one (▐▛███▜▌ ▝▜█████▛▘ ▘▘ ▝▝); only the colors differ.
const SANTA = [
  '.........RRR......',
  '.......RRRRRRRRRWW',
  '....RRRRRRRRRR..WW',
  '..WWWWWWWWWWWWWW..',
  '...oooooooooooo...',
  '...oo.oooooo.oo...',
  '.WRRWWWWWWWWWWRRW.',
  '...RRRWWWWWWRRR...',
  '....R.R....R.R....',
  '..................',
] as const

const COLORS: Record<string, string> = { o: '#d97757', R: '#d4423c', W: '#f5f4ef' }

/** The portrait as rows of runs: nine cells wide, five rows. */
export const paintPortrait = (): Row[] =>
  toQuadCells(SANTA).map(cells => {
    const row: Row = []

    for (const cell of cells) {
      const run: Run = { text: cell.ch }
      const fg = cell.fg === undefined ? undefined : COLORS[cell.fg]
      const bg = cell.bg === undefined ? undefined : COLORS[cell.bg]

      if (fg !== undefined && cell.ch !== ' ') run.color = fg
      if (bg !== undefined) run.bg = bg
      const last = row[row.length - 1]

      if (last !== undefined && last.color === run.color && last.bg === run.bg) last.text += run.text
      else row.push(run)
    }

    return row
  })
