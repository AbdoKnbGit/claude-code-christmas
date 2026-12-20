// Christmas theme: the hooks module. It decorates Claude Code from December 1 through New Year's
// Day and switches itself off on January 2, so it can stay installed all year.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { ChristmasPrefs } from '../types'
import { COLOR_PROBLEMS, SCENE_NAME, SCENE_SVG, lookFor } from './look'
import { NIGHT_ROWS, nightBand } from './night'
import { paintPortrait } from './portrait'
import { RunsLine } from './runs'
import { BAND_ROWS, MASCOT, SHOW_PEAKS_BY_DEFAULT, bandRows } from './scene'
import type { BandProps } from './scene'
import {
  DONE_WORDS,
  PLACEHOLDERS,
  SPINNER_WORDS,
  countdownLines,
  daysUntilChristmas,
  isChristmasDay,
  isGreetingDay,
  isNewYearsDay,
  isSeason,
  pickBySeed,
  statusLine,
} from './season'
import { playClip } from './sound'
import type { Platform } from './sound'

const DEFAULT_PREFS: ChristmasPrefs = { isOn: true, peaks: SHOW_PEAKS_BY_DEFAULT, sounds: true, painted: true, greeting: true }
const PREFS_KEY = 'prefs'

const prefs = atom({ plugin: 'christmas-snow-theme', key: 'prefs' } as const, DEFAULT_PREFS)
const today = atom({ plugin: 'christmas-snow-theme', key: 'today' } as const, { month: 1, day: 2 })
const celebrating = atom({ plugin: 'christmas-snow-theme', key: 'celebrating' } as const, false)
const sleigh = atom({ plugin: 'christmas-snow-theme', key: 'sleigh' } as const, 0)
const previewDay = atom({ plugin: 'christmas-snow-theme', key: 'previewDay' } as const, false)

const SLEIGH_BELL = 'sounds/sleigh-bell.wav'
const CHIME = 'sounds/chime.wav'
const JINGLE = 'sounds/jingle.wav'
const HO_HO_HO = 'sounds/ho-ho-ho.wav'
const JINGLE_BELLS = 'sounds/jingle-bells.wav'
/** When the song starts after Santa's "Ho ho ho! Merry Christmas!": as its echo fades. */
const HO_HO_HO_MS = 3_300

/** How long the Christmas burst lasts. */
const PARTY_MS = 12_000
/** At most one error chime in this long, so a run of failing commands stays quiet. */
const CHIME_GAP_MS = 20_000

type Day = { month: number; day: number }

const dateOf = async ($: EngineInterface): Promise<Day & { year: number }> => {
  const now = new Date(await $.clock.now())

  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
}

const isActive = (p: ChristmasPrefs, d: Day): boolean => p.isOn && isSeason(d.month, d.day)

const firstWords = (args: string): string[] => args.trim().toLowerCase().split(/\s+/).filter(w => w !== '')

// True when a desktop or mobile app draws the look: it then plays its own cues.
let isLookDrawn = false
let lastChime = 0
let platform: Platform = 'unknown'

/** Plays a clip when the sounds are on, through whatever this OS has (sound.ts). */
const play = async ($: EngineInterface, asset: string): Promise<void> => {
  if ((await read($, prefs)).sounds) playClip($, platform, isLookDrawn, asset)
}

const savePrefs = async ($: EngineInterface, change: (p: ChristmasPrefs) => ChristmasPrefs): Promise<ChristmasPrefs> => {
  const next = change(await read($, prefs))
  await update($, prefs, () => next)
  await $.store.set(PREFS_KEY, next)

  return next
}

/** Sets the status line and the look for today, or takes them away out of season. */
const dressUp = async ($: EngineInterface): Promise<void> => {
  const p = await read($, prefs)
  const d = await read($, today)

  if (!isActive(p, d)) {
    $.ui.status(undefined)

    return
  }
  $.ui.status(statusLine(d.month, d.day))
  const unpainted = COLOR_PROBLEMS.find(line => line.startsWith("Desktop won't paint"))

  if (unpainted !== undefined) {
    $.ui.log(`christmas-snow-theme: ${unpainted}`)
  }

  try {
    const set = await $.theme.set(lookFor(p.sounds))
    isLookDrawn = set.isDrawn
  } catch (error) {
    // An older build may not take the sound: set the look without it.
    $.ui.log(`christmas-snow-theme: ${String(error)}`)
    try {
      const set = await $.theme.set(lookFor(false))
      isLookDrawn = set.isDrawn
    } catch {
      isLookDrawn = false
    }
  }
}

/** The Christmas burst: heavy snow, the sleigh, a toast, and a jingle or Santa and his song. */
const celebrate = async ($: EngineInterface, message = '🎉 Merry Christmas! Ho ho ho!', withSong = false): Promise<void> => {
  await update($, celebrating, () => true)
  await update($, sleigh, n => n + 1)
  $.ui.toast(message, { timeoutMs: 8_000 })
  if (withSong) {
    // Santa first, then Jingle Bells.
    await play($, HO_HO_HO)
    $.clock.after(HO_HO_HO_MS, () => void play($, JINGLE_BELLS))
  } else {
    await play($, JINGLE)
  }
  $.clock.after(PARTY_MS, () => {
    void update($, celebrating, () => false)
  })
}

/**
 * On the first session of Christmas Day each year, the burst plays once by itself, with Santa's
 * "Ho ho ho" and Jingle Bells; on New Year's Day, fireworks. True when it played.
 */
const celebrateOnceToday = async ($: EngineInterface): Promise<boolean> => {
  const d = await dateOf($)

  if (!isActive(await read($, prefs), d)) return false
  if (isChristmasDay(d.month, d.day)) {
    const key = `celebrated-${d.year}`

    if ((await $.store.get(key)) === true) return false
    await $.store.set(key, true)
    await celebrate($, '🎄 Merry Christmas! Ho ho ho!', true)

    return true
  }
  if (isNewYearsDay(d.month, d.day)) {
    const key = `newyear-${d.year}`

    if ((await $.store.get(key)) === true) return false
    await $.store.set(key, true)
    await celebrate($, `🎆 Happy New Year ${d.year}! See you next December!`)

    return true
  }

  return false
}

/** Santa's "Ho ho ho" as Claude Code opens, in the days around Christmas. */
const greet = async ($: EngineInterface): Promise<void> => {
  const p = await read($, prefs)
  const d = await dateOf($)

  if (isActive(p, d) && p.greeting && isGreetingDay(d.month, d.day)) await play($, HO_HO_HO)
}

const DEMOS = ['christmas', 'hohoho', 'song', 'sleigh', 'party'] as const

/** Plays one effect now, for a look and a listen. */
const demo = async ($: EngineInterface, what: string | undefined): Promise<string> => {
  if (!isActive(await read($, prefs), await read($, today))) return 'The decorations are off or out of season: /christmas on first.'

  switch (what) {
    case 'christmas':
      // The band as it looks on December 25, for a minute, starting with the morning's party.
      await update($, previewDay, () => true)
      $.clock.after(60_000, () => void update($, previewDay, () => false))
      await celebrate($, '🎄 Merry Christmas! Ho ho ho!', true)
      return '🎄 (demo) Christmas morning: Ho ho ho, Jingle Bells, and for one minute the band shows Christmas Day.'
    case 'hohoho':
      await play($, HO_HO_HO)
      return '🎅 (demo) Ho ho ho! (Santa greets you like this as Claude Code opens, December 20 to 26.)'
    case 'song':
      await play($, JINGLE_BELLS)
      return '🎶 (demo) Jingle Bells: the famous chorus, twice through, with sleigh bells (35 seconds).'
    case 'sleigh':
      await update($, sleigh, n => n + 1)
      await play($, SLEIGH_BELL)
      return '🛷 (demo) Santa flies across the band.'
    case 'party':
      await celebrate($)
      return '🎉 (demo) The Christmas Day party.'
    default:
      return `Try /christmas demo ${DEMOS.join(' | ')}`
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    platform = await $.session.info().then(i => i.platform ?? 'unknown', () => 'unknown' as const)
    const stored = (await $.store.get(PREFS_KEY)) as Partial<ChristmasPrefs> | undefined
    await update($, prefs, () => ({ ...DEFAULT_PREFS, ...stored }))
    const d = await dateOf($)
    await update($, today, () => ({ month: d.month, day: d.day }))

    await $.command.register({
      name: 'christmas',
      description: 'Christmas theme: demos, and switches for the decorations, the style, the sounds and the greeting',
      argumentHint: 'demo <what>|style night|style classic|greeting on|greeting off|sounds on|sounds off|peaks on|peaks off|on|off',
    })

    await dressUp($)
    // Christmas morning's first launch has its own "Ho ho ho" and song; any other, just Santa.
    if (!(await celebrateOnceToday($))) await greet($)

    // Turn the page at midnight: a new countdown, Christmas Day, off on January 2.
    $.clock.every(60_000, async () => {
      const now = await dateOf($)
      const was = await read($, today)

      if (now.month === was.month && now.day === was.day) return
      await update($, today, () => ({ month: now.month, day: now.day }))
      await dressUp($)
      await celebrateOnceToday($)
    })

    return next(e)
  })

  // When Claude finishes a task, Santa's sleigh flies across the band with a sleigh bell.
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    if (e.agentId !== undefined) return result
    const p = await read($, prefs)
    const d = await read($, today)

    if (!isActive(p, d)) return result
    // The desktop app rings its own bell and chime (the look's `done` and `error` cues).
    if (e.reason === 'answer') {
      await update($, sleigh, n => n + 1)
      if (!isLookDrawn) await play($, SLEIGH_BELL)
    } else if (e.reason === 'error' && !isLookDrawn) {
      await play($, CHIME)
    }

    return result
  }).catch(($, e, next) => next(e))

  // A soft chime when a command fails, at most once in a while. It only listens: the call goes on unchanged.
  on('tool.call', async ($, e, next) => {
    const result = await next(e)

    if (!('isError' in result) || result.isError !== true || e.agentId !== undefined) return result
    if (!isActive(await read($, prefs), await read($, today))) return result
    const now = await $.clock.now()

    if (now - lastChime >= CHIME_GAP_MS) {
      lastChime = now
      await play($, CHIME)
    }

    return result
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'christmas' }, async ($, e) => {
    const [first, second] = firstWords(e.args)
    const d = await read($, today)

    if (first === 'on' || first === 'off') {
      const isOn = first === 'on'
      await savePrefs($, p => ({ ...p, isOn }))

      if (!isOn) {
        $.ui.status(undefined)
        await $.theme.clear()
        isLookDrawn = false

        return { text: 'The decorations are packed away. /christmas on brings them back' }
      }
      await dressUp($)

      return {
        text: isSeason(d.month, d.day) ? '🎄 The decorations are up' : '🎄 The decorations are on, and show up from December 1',
      }
    }
    if ((first === 'peaks' || first === 'sounds' || first === 'greeting') && (second === 'on' || second === 'off')) {
      const value = second === 'on'
      await savePrefs($, old => ({ ...old, [first]: value }))
      await dressUp($)

      if (first === 'peaks') return { text: value ? '🏔 The snowy peaks are back' : 'The snowy peaks are hidden' }
      if (first === 'sounds') return { text: value ? '🔔 The sounds are on' : '🔕 The sounds are off' }

      return { text: value ? '🎅 Santa will say Ho ho ho as Claude Code opens (December 20 to 26)' : 'Santa will keep quiet when Claude Code opens' }
    }
    if (first === 'style' && (second === 'night' || second === 'painted' || second === 'classic')) {
      await savePrefs($, p => ({ ...p, painted: second !== 'classic' }))

      return { text: second !== 'classic' ? '🌙 The band is a winter night' : '🎄 The band is back to the classic drawing' }
    }
    if (first === 'demo') {
      return { text: await demo($, second) }
    }
    if (first === 'sleigh' || first === 'party') {
      return { text: await demo($, first) }
    }

    const p = await read($, prefs)
    const days = daysUntilChristmas(d.month, d.day)

    return {
      text: [
        `🎄 Christmas theme is ${p.isOn ? 'on' : 'off'}${days > 0 ? `, ${days} days until Christmas` : ''}.`,
        `Style: ${p.painted ? 'night' : 'classic'}. Peaks: ${p.peaks ? 'on' : 'off'}. Sounds: ${p.sounds ? 'on' : 'off'}. Santa's greeting: ${p.greeting ? 'on' : 'off'}.`,
        `Try /christmas demo ${DEMOS.join(' | ')}, /christmas sounds off, /christmas off.`,
      ].join('\n'),
    }
  })

  // The band above the prompt: the night scene, the tree, the countdown and the sleigh.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const p = await read($, prefs)
    const d = await read($, today)

    if (!isActive(p, d)) return next(e)
    const isPreview = await read($, previewDay)
    const band: BandProps = {
      working: e.props.isWorking,
      celebrating: await read($, celebrating),
      peaks: p.peaks,
      countdown: isPreview ? countdownLines(12, 25) : countdownLines(d.month, d.day),
      christmas: isPreview || isChristmasDay(d.month, d.day),
      sleigh: await read($, sleigh),
      painted: p.painted,
    }
    const rows = p.painted ? NIGHT_ROWS : BAND_ROWS
    const width = e.props.bodyColumns
    const elements = $.ui.resolve(e)
    const { Box, Text } = elements

    if ('Client' in elements) {
      // A new key when the style changes, so the band starts its clock afresh.
      return (
        <elements.Client key={p.painted ? 'band-night' : 'band'} module="./band-client.tsx" props={band} width={width} height={rows} />
      )
    }

    // A surface with no surface modules gets the band as a still frame.
    return (
      <Box flexDirection="column" mono>
        {(p.painted ? nightBand : bandRows)(band, width, 0, true).map(row => (
          <RunsLine Text={Text} runs={row} />
        ))}
      </Box>
    )
  })

  // Snow falling behind the terminal's fullscreen layout, heavier during the party.
  on('ui.render', { component: 'Underlay' }, async ($, e, next) => {
    if (!isActive(await read($, prefs), await read($, today))) return next(e)
    const elements = $.ui.resolve(e)

    if (!('Client' in elements)) return next(e)

    return (
      <elements.Box>
        <elements.Client
          key="snow"
          module="./snow-client.tsx"
          props={{ heavy: await read($, celebrating) }}
          width={e.props.columns}
          height={e.props.rows}
        />
      </elements.Box>
    )
  })

  // The terminal's welcome card: Santa Claude, then the usual lines.
  on('ui.render', { component: 'Welcome' }, async ($, e, next) => {
    const d = await read($, today)
    const p = await read($, prefs)

    if (!isActive(p, d)) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const { version, model, plan, cwd } = e.props
    const [greeting] = countdownLines(d.month, d.day)

    return (
      <Box flexDirection="row" gap={2} paddingY={1}>
        <Box flexDirection="column" mono>
          {(p.painted ? paintPortrait() : MASCOT).map(row => (
            <RunsLine Text={Text} runs={row} />
          ))}
        </Box>
        <Box flexDirection="column" justifyContent="center">
          <Text bold>Claude Code v{version}</Text>
          <Text dimColor>{[model, plan].filter(s => s !== '').join(' · ')}</Text>
          {cwd === '' ? null : <Text dimColor>{cwd}</Text>}
          <Text color="#e5484d" bold>
            Ho ho ho! <Text color="#8cc8f0">{greeting ?? ''}</Text>
          </Text>
        </Box>
      </Box>
    )
  })

  // The spinner while Claude works says something festive ("Wrapping presents…"). In the terminal
  // it is drawn in ice blue, in the engine's own format, with a string of icy lights after it.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (!isActive(await read($, prefs), await read($, today))) return next(e)
    const word = pickBySeed(SPINNER_WORDS, e.props.word)
    const elements = $.ui.resolve(e)

    if (e.surface !== 'terminal' || !('Client' in elements)) {
      return next(e.props.message !== null ? e : { ...e, props: { ...e.props, word } })
    }
    const text = e.props.message ?? word
    // The engine leaves its ellipsis off a text that already ends in one.
    const suffix = text.endsWith('…') ? '' : e.props.suffix

    return <elements.Client key="spinner" module="./spinner-client.tsx" props={{ text, suffix }} height={1} />
  }).catch(($, e, next) => next(e))

  // The empty prompt's hint, festive and still useful.
  on('ui.render', { component: 'Placeholder' }, async ($, e, next) => {
    if (!isActive(await read($, prefs), await read($, today))) return next(e)

    return next({ ...e, props: { ...e.props, text: `Try "${pickBySeed(PLACEHOLDERS, e.props.sessionId)}"` } })
  }).catch(($, e, next) => next(e))

  // The line that closes a turn: "Gift-wrapped for 12s".
  on('ui.render', { component: 'TurnDuration' }, async ($, e, next) => {
    if (!isActive(await read($, prefs), await read($, today))) return next(e)

    return next({ ...e, props: { ...e.props, word: pickBySeed(DONE_WORDS, `${e.requestId}${e.props.word}`) } })
  }).catch(($, e, next) => next(e))

  // The snowy night behind the conversation in the desktop and mobile apps.
  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.props.plugin !== 'christmas-snow-theme' || e.props.scene !== SCENE_NAME) return next(e)
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    const { Svg } = $.ui.resolve(e)

    return (
      <Svg
        source={SCENE_SVG}
        alt="A snowy night with mountain peaks, a twinkling Christmas tree, a present and Claude in a Santa hat"
        isInteractive
      />
    )
  })
}
