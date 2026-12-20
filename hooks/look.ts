// The look for the desktop and mobile apps: holly red and pine green colors, a snowy night
// with mountain peaks behind the conversation, and, from Christmas Day, a sleigh bell and a chime.
import type { ThemeCue, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { NIGHT_SVG } from './night-svg'

export const { theme: COLORS_THEME, problems: COLOR_PROBLEMS } = makeColors({
  label: 'Christmas theme',
  roles: { accent: '#c7362f', success: '#2f8f46', warning: '#c9a227', danger: '#d6336c', pro: '#2a9d8f' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#eaf0ec',
        'surface-1': '#f2f6f3',
        'surface-2': '#f9fbf9',
        'text-primary': '#1b2820',
        'text-secondary': '#3b4c41',
        'text-muted': '#56675b',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0e1913',
        'surface-1': '#13211a',
        'surface-2': '#182920',
        'surface-3': '#1c2f25',
        'text-primary': '#f1f5ee',
        'text-secondary': '#cbd6c7',
        'text-muted': '#a3b3a4',
      },
    },
  },
})

/** The name of the backdrop scene, which the `Backdrop` hook draws. */
export const SCENE_NAME = 'christmas-night'

/** The scene: a moonlit winter night (blue-hour dusk in light mode), built once in night-svg.ts. */
export const SCENE_SVG = NIGHT_SVG

// From Christmas Day: a short sleigh bell when Claude finishes, a soft chime when a turn errs.
const SLEIGH_BELL: ThemeCue = {
  layers: [
    { wave: 'bell', notes: ['E6', 'G#6', 'E6', 'B6'], step: 0.07, gain: 0.35, release: 0.5 },
    { wave: 'white', gain: 0.12, attack: 0.005, release: 0.25, filter: { type: 'highpass', hz: 6000 }, tremolo: { hz: 14, depth: 0.8 } },
  ],
  reverb: 0.2,
}

const SOFT_CHIME: ThemeCue = {
  layers: [{ wave: 'sine', notes: ['E5', 'C5'], step: 0.18, gain: 0.3, release: 1.2 }],
  reverb: 0.35,
}

/** The whole look; `withSound` adds the cues from Christmas Day. */
export const lookFor = (withSound: boolean): ThemeSetArgs => ({
  colors: COLORS_THEME,
  backdrop: { scene: SCENE_NAME, glass: { blur: 14, opacity: 0.7 } },
  ...(withSound ? { sound: { cues: { done: SLEIGH_BELL, error: SOFT_CHIME } } } : {}),
})
