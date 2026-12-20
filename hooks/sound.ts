// Sound on every OS. A clip plays through whatever the machine has:
// - macOS: Claude Code's own player (afplay);
// - Windows: Windows' built-in player, through PowerShell;
// - WSL: Windows' own player, reached from Linux (WSL runs Windows programs), and failing that
//   the Linux players below;
// - Linux: the first of paplay, pw-play and aplay that is installed;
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

/** What a command printed, trimmed, or '' when it did not run. */
function output($: EngineInterface, argv: string[]): Promise<string> {
  return $.process.run(argv, { timeoutMs: 10_000 }).then(
    r => (r.exitCode === 0 ? r.stdout.trim() : ''),
    () => '',
  )
}

/** Where WSL keeps Windows PowerShell, for a setup that leaves Windows programs off its PATH. */
const WSL_POWERSHELL = '/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe'

/** Plays a WAV through Windows' own player; true when it played. `file` is a Windows path. */
function playOnWindows($: EngineInterface, file: string, powershell = 'powershell.exe'): Promise<boolean> {
  return run($, [powershell, '-NoProfile', '-NonInteractive', '-Command', `(New-Object Media.SoundPlayer '${quote(file)}').PlaySync()`])
}

/** Through Windows' player from inside WSL; true when it played. False outside WSL (no wslpath). */
async function playThroughWindows($: EngineInterface, file: string): Promise<boolean> {
  const windowsPath = await output($, ['wslpath', '-w', file])

  return windowsPath !== '' && ((await playOnWindows($, windowsPath)) || (await playOnWindows($, windowsPath, WSL_POWERSHELL)))
}

/** Through the first Linux player that is installed; true when one played. */
function playOnLinux($: EngineInterface, file: string): Promise<boolean> {
  return firstThatRuns($, [['paplay', file], ['pw-play', file], ['aplay', '-q', file]])
}

/** The first of these commands that runs, in order; the rest are not tried. True when one ran. */
async function firstThatRuns($: EngineInterface, commands: string[][]): Promise<boolean> {
  for (const argv of commands) if (await run($, argv)) return true

  return false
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
    void playOnWindows($, file)
  } else if (platform === 'wsl') {
    // Windows' player needs no Linux audio setup; the Linux players are the fallback.
    void playThroughWindows($, file).then(ok => ok || playOnLinux($, file))
  } else if (platform === 'linux') {
    // A WSL that reports itself as Linux still gets Windows' player when no Linux one is installed.
    void playOnLinux($, file).then(ok => ok || playThroughWindows($, file))
  } else {
    $.audio.play({ asset }).catch(() => undefined)
  }
}
