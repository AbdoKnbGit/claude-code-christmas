// Sound on every OS. A clip plays through whatever the machine has:
// - macOS: Claude Code's own player (afplay);
// - Windows: Windows' built-in player, through PowerShell;
// - Linux and WSL: the first of paplay, pw-play and aplay that is installed;
// - a desktop or remote app that draws the theme: Claude Code hands it the clip.
// Anything missing stays quiet: a sound is never worth an error.
import type { EngineInterface } from 'claude-code'

export type Platform = 'macos' | 'windows' | 'wsl' | 'linux' | 'unknown'

const quote = (s: string): string => s.replace(/'/g, "''")

function run($: EngineInterface, argv: string[]): Promise<boolean> {
  return $.process.run(argv, { timeoutMs: 30_000 }).then(
    r => r.exitCode === 0,
    () => false,
  )
}

/** The first of these commands that runs, in order; the rest are not tried. */
async function firstThatRuns($: EngineInterface, commands: string[][]): Promise<void> {
  for (const argv of commands) if (await run($, argv)) return
}

/**
 * Plays one of the mod's clips. `isAppDrawn` says an app draws the theme (desktop, mobile, a
 * remote viewer): Claude Code then hands it the clip rather than playing it on this machine.
 */
export function playClip($: EngineInterface, platform: Platform, isAppDrawn: boolean, asset: string): void {
  const file = `${$.plugin.root}/${asset}`

  if (platform === 'macos' || isAppDrawn) {
    $.audio.play({ asset }).catch(() => undefined)
  } else if (platform === 'windows') {
    void run($, ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', `(New-Object Media.SoundPlayer '${quote(file)}').PlaySync()`])
  } else if (platform === 'linux' || platform === 'wsl') {
    void firstThatRuns($, [['paplay', file], ['pw-play', file], ['aplay', '-q', file]])
  } else {
    $.audio.play({ asset }).catch(() => undefined)
  }
}
