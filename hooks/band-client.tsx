// The band above the prompt, animated on the surface itself, all the time: snow falls, stars fade
// in and out, the tree's lights glow (livelier while Claude works), and Santa's sleigh flies over
// after each task and once in a while on its own.
import type { ClientModule } from 'claude-code'

import { AMBIENT_FLIGHT_EVERY, NIGHT_FRAME_MS, nightBand, nightFlightFrames } from './night'
import { RunsLine } from './runs'
import { FRAME_MS, bandRows, flightFrames } from './scene'
import type { BandProps } from './scene'

/** The last flight seen, and the tick it took off. */
type State = { tick: number; flight: number; flightStart: number }

const NEVER = -1_000_000

const Band: ClientModule<BandProps, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  const s = surface.state

  if (s === undefined) {
    // What started before this band was drawn does not replay.
    surface.setState({ tick: 0, flight: props.sleigh, flightStart: NEVER })
    surface.every(props.painted ? NIGHT_FRAME_MS : FRAME_MS, () => {
      // Rest while nobody is looking, and hold still for reduced motion.
      if (!surface.isWindowFocused || surface.isMotionReduced) return
      const now = surface.state

      if (now !== undefined) surface.setState({ ...now, tick: now.tick + 1 })
    })
  } else if (s.flight !== props.sleigh) {
    // A new flight: Santa takes off from the right edge now.
    surface.setState({ ...s, flight: props.sleigh, flightStart: s.tick })
  }

  const tick = s?.tick ?? 0
  const frame = tick - (s?.flightStart ?? NEVER)
  const frames = props.painted ? nightFlightFrames(surface.columns) : flightFrames(surface.columns)
  // Between tasks, the night scene sends Santa over by itself every so often.
  const ambient = props.painted ? (tick % AMBIENT_FLIGHT_EVERY) - Math.floor(AMBIENT_FLIGHT_EVERY / 2) : -1
  const flight = frame >= 0 && frame <= frames ? frame : ambient >= 0 && ambient <= frames ? ambient : undefined
  const rows = props.painted
    ? nightBand(props, surface.columns, tick, surface.isMotionReduced, flight)
    : bandRows(props, surface.columns, tick, surface.isMotionReduced, flight)

  return (
    <Box flexDirection="column" mono>
      {rows.map(row => (
        <RunsLine Text={Text} runs={row} />
      ))}
    </Box>
  )
}

export default Band
