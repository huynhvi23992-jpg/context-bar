export type Cat = { name: string; tokens: number; pct: number }
export type Server = { name: string; tokens: number; uses: number }
export type View = {
  total: number
  max: number
  pct: number
  model: string
  cats: Cat[]
  tips: string[]
}

declare module 'claude-code' {
  interface PluginState {
    tokentop: { view: Shaped<View | null>; servers: Shaped<Server[]>; off: Shaped<string[]>; saved: number }
  }
}
