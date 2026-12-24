/**
 * register.test.tsx — the pet drawn in a row above the prompt (hooks module).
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

const above = (surface: 'terminal' | 'desktop', bodyColumns: number, maxRows: number, isFullscreen = true) => ({
  plugin: 'claude-codotchi',
  surface,
  component: 'AbovePrompt',
  viewport: { columns: 120, rows: 40, isFullscreen },
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows, bodyColumns, view: {} },
}) as const

test('above the prompt: the art and the bubble on every surface and layout', async ($, on) => {
  await start($, on, viewWith())
  for (const [surface, full] of [['terminal', true], ['terminal', false], ['desktop', true]] as const) {
    const ui = await $.ui.mount(above(surface, 100, 20, full) as any)
    expect((await ui.find({ type: 'Text', text: /Pixel/ }))?.text).toContain('Pixel')
    expect(await ui.find({ type: 'Text', text: /\(\^_\^\)/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Feeling great/ })).toBeDefined()
    await ui.unmount()
  }
})

test('above the prompt: art without the bubble when narrow, name alone when short', async ($, on) => {
  await start($, on, viewWith())
  let ui = await $.ui.mount(above('terminal', 20, 20) as any)
  expect(await ui.find({ type: 'Text', text: /\(\^_\^\)/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Feeling great/ })).toBeUndefined()
  await ui.unmount()

  ui = await $.ui.mount(above('terminal', 20, 2) as any)
  expect(await ui.find({ type: 'Text', text: /Pixel/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /\(\^_\^\)/ })).toBeUndefined()
  await ui.unmount()
})

test('an attention call shows above the bubble', async ($, on) => {
  await start($, on, viewWith({ call: 'has a gift', bubbleColor: 'yellow' }))
  const ui = await $.ui.mount(above('desktop', 100, 20) as any)
  expect(await ui.find({ type: 'Text', text: /⚠ has a gift/ })).toBeDefined()
  await ui.unmount()
})

test('nothing for a dead pet', async ($, on) => {
  await start($, on, viewWith({ alive: false }))
  const ui = await $.ui.mount(above('terminal', 100, 20) as any)
  expect(await ui.find({ type: 'Text', text: /Pixel/ })).toBeUndefined()
  await ui.unmount()
})

test('nothing after /codotchi off', async ($, on) => {
  await start($, on, viewWith({}, false))
  const ui = await $.ui.mount(above('terminal', 100, 20) as any)
  expect(await ui.find({ type: 'Text', text: /Pixel/ })).toBeUndefined()
  await ui.unmount()
})
