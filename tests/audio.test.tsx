import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

/** The engine beneath the mod on a given day, recording each clip the mod plays. */
const on_day = (on: On, date: Date, played: string[]) => {
  const clock = mock.clock(on, { now: date.getTime() })
  mock.store(on)
  on('command.register', () => ({ value: { command: 'christmas' } }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('audio.play', (_, e) => {
    played.push(JSON.stringify(e))

    return { value: undefined }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  return clock
}

const names = (played: string[]): string[] => played.map(p => /sounds\/([a-z-]+)\.wav/.exec(p)?.[1] ?? p)

test('a few days before Christmas, Santa says Ho ho ho as Claude Code opens', async ($, on) => {
  const played: string[] = []
  on_day(on, new Date(2026, 11, 21, 9), played)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  expect(names(played)).toEqual(['ho-ho-ho'])
})

test('early in December, Santa stays quiet', async ($, on) => {
  const played: string[] = []
  on_day(on, new Date(2026, 11, 5, 9), played)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  expect(names(played)).toEqual([])
})

test('the first launch on Christmas morning plays Ho ho ho, then Jingle Bells', async ($, on) => {
  const played: string[] = []
  const clock = on_day(on, new Date(2026, 11, 25, 8), played)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(4_000)

  expect(names(played)).toEqual(['ho-ho-ho', 'jingle-bells'])

  // A second session that day gets only Santa's greeting.
  played.length = 0
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(4_000)
  expect(names(played)).toEqual(['ho-ho-ho'])
})
