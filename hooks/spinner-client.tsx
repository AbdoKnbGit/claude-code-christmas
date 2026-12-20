// The spinner in ice blue, in Claude Code's own format: its glyph breathing through
// · ✢ ✳ ✶ ✻ ✽, the word with a shimmer sweeping across it, the time so far, and after it a short
// string of icy lights with a glow running along. Drawn in place of the engine's orange one.
import type { ClientModule } from 'claude-code'

export type SpinnerProps = { text: string; suffix: string }

type State = { frame: number }

const FRAME_MS = 100
const GLYPHS = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢'] as const
const ICE = [111, 168, 220] as const
const FROST = [232, 246, 255] as const
const DIM = '#6b7f93'
const WIRE = '#3f4c5a'
const BULBS = ['#cfeaff', '#8cc8f0', '#e8f6ff', '#6fb1e0', '#b5dcf7'] as const

const hex = (c: readonly number[]): string => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`
const mix = (a: readonly number[], b: readonly number[], t: number): string => hex(a.map((v, i) => v + ((b[i] ?? v) - v) * t))
const scaleHex = (color: string, k: number): string => {
  const n = parseInt(color.slice(1), 16)

  return hex([(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v * k))
}

const elapsed = (ms: number): string => {
  const s = Math.floor(ms / 1000)

  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}

const Spinner: ClientModule<SpinnerProps, State> = (props, surface) => {
  const { Text } = surface.elements

  if (surface.state === undefined) {
    // The time runs on while the window is in the background; only the drawing rests.
    let frames = 0
    surface.setState({ frame: 0 })
    surface.every(FRAME_MS, () => {
      frames += 1
      if (surface.isWindowFocused) surface.setState({ frame: frames })
    })
  }
  const frame = surface.state?.frame ?? 0
  const still = surface.isMotionReduced
  const glyph = still ? '✻' : (GLYPHS[Math.floor(frame / 2) % GLYPHS.length] ?? '✻')
  // The shimmer: a soft band of frost sweeping across the word, then a pause before the next.
  const chars = [...props.text]
  const sweep = chars.length + 8
  const head = still ? -99 : (frame * 0.6) % sweep - 3
  const glowAt = (i: number): number => Math.max(0, 1 - Math.abs(i - head) / 2.5)
  const lightsHead = still ? -99 : ((frame / 3) % (BULBS.length + 3)) - 1

  return (
    <Text>
      <Text color={hex(ICE)}>{glyph} </Text>
      {chars.map((ch, i) => (
        <Text color={mix(ICE, FROST, glowAt(i))}>{ch}</Text>
      ))}
      <Text color={hex(ICE)}>{props.suffix}</Text>
      <Text color={DIM}>{` (${elapsed(frame * FRAME_MS)} · esc to interrupt)`}</Text>
      <Text color={WIRE}> ╶</Text>
      {BULBS.map((color, i) => {
        const glow = Math.max(0, 1 - Math.abs(i - lightsHead) / 1.6)

        return (
          <Text>
            <Text color={scaleHex(color, 0.35 + 0.65 * glow)} bold={glow > 0.6}>
              •
            </Text>
            <Text color={WIRE}>{i < BULBS.length - 1 ? '─' : '╴'}</Text>
          </Text>
        )
      })}
    </Text>
  )
}

export default Spinner
