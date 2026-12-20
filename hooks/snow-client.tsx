// Snow falling behind the whole terminal window (fullscreen layout), in the blank cells only.
import type { ClientModule } from 'claude-code'

import { RunsLine } from './runs'
import { SNOWFALL_FRAME_MS, snowfall } from './snowfall'

export type SnowProps = { heavy: boolean }

type State = { tick: number }

const Snow: ClientModule<SnowProps, State> = (props, surface) => {
  const { Box, Text } = surface.elements

  if (surface.state === undefined) {
    surface.setState({ tick: 0 })
    surface.every(SNOWFALL_FRAME_MS, () => {
      // Rest while nobody is looking, and hold still for reduced motion.
      if (!surface.isWindowFocused || surface.isMotionReduced) return
      surface.setState({ tick: (surface.state?.tick ?? 0) + 1 })
    })
  }

  if (surface.isMotionReduced) {
    return <Box />
  }

  return (
    <Box flexDirection="column">
      {snowfall(surface.columns, surface.rows, surface.state?.tick ?? 0, props.heavy).map(row => (
        <RunsLine Text={Text} runs={row} />
      ))}
    </Box>
  )
}

export default Snow
