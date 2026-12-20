export type ChristmasPrefs = {
  /** The decorations are on (`/christmas off` turns them off). */
  isOn: boolean
  /** Draw the snowy mountain peaks. */
  peaks: boolean
  /** Play the sound effects. */
  sounds: boolean
  /** Draw the band as a painted night scene (true) or the classic little drawing (false). */
  painted: boolean
  /** Santa's "Ho ho ho" when Claude Code opens, in the days around Christmas. */
  greeting: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'christmas-snow-theme': {
      /** The decorations' settings, also kept across sessions in the store. */
      prefs: ChristmasPrefs
      /** Today, as month (1-12) and day, so the band turns over at midnight. */
      today: { month: number; day: number }
      /** True during the Christmas burst of snow and confetti. */
      celebrating: boolean
      /** Counts Santa's flights over the band; each new value sends the sleigh across once. */
      sleigh: number
      /** `/christmas demo christmas`: for a minute the band shows Christmas Day, whatever the date. */
      previewDay: boolean
    }
  }
}
