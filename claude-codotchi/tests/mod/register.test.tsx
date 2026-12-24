/**
 * register.test.tsx — the pet drawn beside / above the prompt (hooks module).
 *
 * Run with: claude plugin test .   (from claude-codotchi/)
 */
import { expect, test } from 'claude-code/testing'

const PET = {
  name: 'Pixel',
  stage: 'adult',
  alive: true,
  label: null,
  color: 'blue',
  art: ['  \\(^_^)/    ', '  _| | |_    ', ' / | | | \\   ', '   |___|     ', '  // | \\\\    ', ' //  |  \\\\   '],
  message: 'Feeling great.',
  bubble: [' ________________ ', '< Feeling great. >', ' ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾ '],
  bubbleColor: 'green',
  call: null,
}

function viewWith(over: Record<string, unknown> = {}, enabled = true) {
  return { enabled, pets: [{ ...PET, ...over }], rank: null }
}

/** Starts a session whose status line script prints `view`. */
async function start($: any, on: any, view: unknown) {
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('process.hookEnv', () => ({ value: {} }))
  on('clock.every', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: JSON.stringify(view) + '\n', stderr: '' } }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  // Let the first refresh land.
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

const beside = (surface: 'terminal' | 'desktop', floatColumns: number, floatRows: number) => ({
  plugin: 'claude-codotchi',
  surface,
  component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows, floatColumns, isWorking: false, view: {} },
}) as const

const above = (isFullscreen: boolean) => ({
  plugin: 'claude-codotchi',
  surface: 'terminal',
  component: 'AbovePrompt',
  viewport: { columns: 120, rows: 40, isFullscreen },
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 100, view: {} },
}) as const

test('beside the prompt: the art and the bubble when there is room', async ($, on) => {
  await start($, on, viewWith())
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount(beside(surface, 100, 20) as any)
    expect((await ui.find({ type: 'Text', text: /Pixel/ }))?.text).toContain('Pixel')
    expect(await ui.find({ type: 'Text', text: /\(\^_\^\)/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Feeling great/ })).toBeDefined()
    await ui.unmount()
  }
})

test('beside the prompt: art without the bubble when narrow, name alone when short', async ($, on) => {
  await start($, on, viewWith())
  let ui = await $.ui.mount(beside('terminal', 20, 20) as any)
  expect(await ui.find({ type: 'Text', text: /\(\^_\^\)/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Feeling great/ })).toBeUndefined()
  await ui.unmount()

  ui = await $.ui.mount(beside('terminal', 20, 2) as any)
  expect(await ui.find({ type: 'Text', text: /Pixel/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /\(\^_\^\)/ })).toBeUndefined()
  await ui.unmount()
})

test('nothing for a dead pet', async ($, on) => {
  await start($, on, viewWith({ alive: false }))
  const ui = await $.ui.mount(beside('terminal', 100, 20) as any)
  expect(await ui.find({ type: 'Text', text: /Pixel/ })).toBeUndefined()
  await ui.unmount()
})

test('nothing after /codotchi off', async ($, on) => {
  await start($, on, viewWith({}, false))
  const ui = await $.ui.mount(beside('terminal', 100, 20) as any)
  expect(await ui.find({ type: 'Text', text: /Pixel/ })).toBeUndefined()
  await ui.unmount()
})

test('above the prompt only in the classic terminal layout', async ($, on) => {
  await start($, on, viewWith())
  let ui = await $.ui.mount(above(false) as any)
  expect(await ui.find({ type: 'Text', text: /\(\^_\^\)/ })).toBeDefined()
  await ui.unmount()

  ui = await $.ui.mount(above(true) as any)
  expect(await ui.find({ type: 'Text', text: /Pixel/ })).toBeUndefined()
  await ui.unmount()
})
