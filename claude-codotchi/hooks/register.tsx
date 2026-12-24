/**
 * register.tsx — draws the pet in a row above the prompt (hooks module).
 *
 * Every few seconds it runs `scripts/statusline.mjs --json`, the same code the
 * status line uses, and keeps the result in an atom. An AbovePrompt hook draws
 * it as a row of its own above the prompt, on every surface (terminal in both
 * layouts, desktop Code tab): the art with the speech bubble beside it. The row
 * takes rows from the transcript instead of floating over it.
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

  // A row of its own directly above the prompt, on every surface: the art on the
  // left, the speech bubble on its right. It takes rows from the transcript
  // rather than drawing over it.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const pet = petToDraw(await read($, view))
    if (!pet) return next(e)
    const art = trimArt(pet.art)
    const layout = layoutFor(pet, e.props.bodyColumns, e.props.maxRows)
    if (layout === 'none') return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" gap={2} mono>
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
            {pet.call ? <Text bold color={pet.bubbleColor} wrap="truncate-end">⚠ wants {pet.call}</Text> : null}
            {pet.bubble.map(row => <Text color={pet.bubbleColor} wrap="truncate-end">{row}</Text>)}
          </Box>
        )}
      </Box>
    )
  }).catch(($, e, next) => next(e))
}
