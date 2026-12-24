/**
 * register.tsx — draws the pet beside the prompt (hooks module).
 *
 * Every few seconds it runs `scripts/statusline.mjs --json`, the same code the
 * status line uses, and keeps the result in an atom. It draws the result:
 *   - BesidePrompt: the art (and the speech bubble when there is room) floats
 *     above the right end of the prompt, in the terminal's fullscreen layout
 *     and in the desktop app's Code tab.
 *   - AbovePrompt: the same as a row above the prompt in the terminal's
 *     classic layout, where BesidePrompt is not raised.
 */
import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { PetView, View } from '../types'

const REFRESH_MS = 3_000
// Change the shape tag when View's fields change: it declines what an earlier
// version stored, which outlives a reload.
const view = atom({ plugin: 'claude-codotchi', key: 'view' } as const, null, { shape: 'view-1' })

/** Art rows without the blank rows some stages carry at the bottom. */
function trimArt(art: readonly string[]): string[] {
  const rows = [...art]
  while (rows.length > 0 && rows[rows.length - 1]!.trim() === '') rows.pop()
  return rows
}

const widest = (rows: readonly string[]): number => Math.max(0, ...rows.map(r => r.length))

/** The pet to draw: the first one alive, when the display is on. */
export function petToDraw(v: View | null): PetView | null {
  if (!v || !v.enabled) return null
  return v.pets.find(p => p.alive) ?? null
}

/** What fits: the art with or without the bubble, a name line, or nothing. */
export function layoutFor(pet: PetView, columns: number, rows: number): 'bubble' | 'art' | 'name' | 'none' {
  const art = trimArt(pet.art)
  const artW = widest(art)
  const artH = art.length + 1 // + the name line
  if (rows >= Math.max(artH, pet.bubble.length) && columns >= artW + 2 + widest(pet.bubble)) return 'bubble'
  if (rows >= artH && columns >= artW) return 'art'
  if (rows >= 1 && columns >= pet.name.length + 2) return 'name'
  return 'none'
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const script = `${$.plugin.root}/scripts/statusline.mjs`
    let busy = false
    const refresh = async () => {
      if (busy) return
      busy = true
      try {
        const env = await $.process.hookEnv()
        const { exitCode, stdout } = await $.process.run(['node', script, '--json'], { env, stdin: '{}', timeoutMs: 15_000 })
        const line = stdout.trim().split('\n').pop() ?? ''
        if (exitCode === 0 && line.startsWith('{')) {
          const fresh = JSON.parse(line) as View
          await update($, view, () => fresh)
        }
      } catch (err) {
        $.ui.log(`codotchi: pet refresh failed: ${String(err)}`, { to: 'debug' })
      } finally {
        busy = false
      }
    }
    void refresh()
    $.clock.every(REFRESH_MS, () => void refresh())
    return started
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const pet = petToDraw(await read($, view))
    if (!pet) return next(e)
    const layout = layoutFor(pet, e.props.floatColumns, e.props.floatRows)
    if (layout === 'none') return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const art = trimArt(pet.art)
    const name = (
      <Text wrap="truncate-end">
        <Text bold color={pet.color}>{pet.name}</Text>
        {pet.call ? <Text color={pet.bubbleColor}> ⚠ wants {pet.call}</Text> : null}
      </Text>
    )
    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" right={0} flexDirection="row" gap={2} mono>
          {layout === 'bubble' && (
            <Box flexDirection="column" justifyContent="flex-end">
              {pet.bubble.map(row => <Text color={pet.bubbleColor} wrap="truncate-end">{row}</Text>)}
            </Box>
          )}
          <Box flexDirection="column">
            {name}
            {layout !== 'name' && art.map(row => <Text color={pet.color} wrap="truncate-end">{row}</Text>)}
          </Box>
        </Box>
      </Box>
    )
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // Only where BesidePrompt is not raised: the terminal's classic layout.
    if (e.surface !== 'terminal' || e.viewport?.isFullscreen !== false || e.props.hasSurvey) return next(e)
    const pet = petToDraw(await read($, view))
    if (!pet) return next(e)
    const art = trimArt(pet.art)
    const layout = layoutFor(pet, e.props.bodyColumns, e.props.maxRows)
    if (layout === 'none') return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" gap={2}>
        <Box flexDirection="column">
          <Text wrap="truncate-end">
            <Text bold color={pet.color}>{pet.name}</Text>
            <Text dimColor> [{pet.stage}]</Text>
            {pet.label ? <Text dimColor> {pet.label}</Text> : null}
          </Text>
          {layout !== 'name' && art.map(row => <Text color={pet.color} wrap="truncate-end">{row}</Text>)}
        </Box>
        {layout === 'bubble' && (
          <Box flexDirection="column" justifyContent="flex-end">
            {pet.bubble.map(row => <Text color={pet.bubbleColor} wrap="truncate-end">{row}</Text>)}
          </Box>
        )}
      </Box>
    )
  }).catch(($, e, next) => next(e))
}
