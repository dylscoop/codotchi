/** One pet as `scripts/statusline.mjs --json` prints it: plain text, colours as names. */
export type PetView = {
  name: string
  stage: string
  alive: boolean
  /** "[VS Code]" / "[PyCharm]" for an IDE pet, null for the Claude Code pet. */
  label: string | null
  /** Stage colour name (cyan, green, yellow, magenta, blue, white). */
  color: string
  art: string[]
  message: string
  /** The speech bubble, one string a row, framed. */
  bubble: string[]
  bubbleColor: string
  /** Short "wants …" label of an active attention call, or null. */
  call: string | null
}

export type View = {
  /** False after `/codotchi off`: nothing is drawn beside the prompt. */
  enabled: boolean
  pets: PetView[]
  rank: { rank: number; total: number } | null
}

declare module 'claude-code' {
  interface PluginState {
    'claude-codotchi': { view: Shaped<View | null> }
  }
}
