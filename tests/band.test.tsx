import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// December 20, 2026, at noon: five days until Christmas.
const DEC_20 = new Date(2026, 11, 20, 12).getTime()

const BAND = {
  plugin: 'christmas-snow-theme',
  component: 'AbovePrompt',
  requestId: 'band',
  surface: 'terminal',
  props: {
    bodyColumns: 100,
    maxRows: 6,
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    scroll: { offset: 0, bodyRows: 6 },
    view: {},
  },
} as const

/** The engine beneath the mod: a December clock, a store, and nowhere for toasts to go. */
const december = (on: On): void => {
  mock.clock(on, { now: DEC_20 })
  mock.store(on)
  on('command.register', () => ({ value: { command: 'christmas' } }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
}

test('in December the band draws the night scene, three rows tall', async ($, on) => {
  december(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount(BAND)
  const band = await ui.find({ type: 'Client' })

  expect(band?.props.module).toBe('hooks/band-client.tsx')
  expect(band?.props.height).toBe(3)
  await ui.unmount()
})

test('/christmas style classic brings back the classic band', async ($, on) => {
  december(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const result = await $.command.run({
    command: 'christmas',
    args: 'style classic',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 100 },
  })

  expect(result.text).toContain('classic')
  const ui = await $.ui.mount(BAND)

  expect((await ui.find({ type: 'Client' }))?.props.key).toBe('band')
  await ui.unmount()
})

test('the spinner says something festive, in ice blue', async ($, on) => {
  december(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({
    plugin: 'christmas-snow-theme',
    component: 'Spinner',
    requestId: 'main',
    surface: 'terminal',
    props: { word: 'Sauteing', message: null, suffix: '…', mode: 'responding' },
  })
  const spinner = await ui.find({ type: 'Client' })

  expect(spinner?.props.module).toBe('hooks/spinner-client.tsx')
  expect((spinner?.props.props as { text: string }).text).not.toBe('Sauteing')
  await ui.unmount()
})

test('the welcome card shows Santa Claude beside the usual lines', async ($, on) => {
  december(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({
    plugin: 'christmas-snow-theme',
    component: 'Welcome',
    requestId: 'welcome',
    surface: 'terminal',
    props: { version: '2.1.353', model: 'Opus', plan: '', cwd: '/home', agent: null, isLive: true },
  })

  expect((await ui.find({ type: 'Text', text: /Claude Code v2\.1\.353/ }))?.text).toContain('Claude Code')
  expect((await ui.find({ type: 'Text', text: /▐▛███▜▌/ }))).toBeDefined()
  await ui.unmount()
})
