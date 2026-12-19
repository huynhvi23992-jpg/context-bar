export type Row = {
  id: string
  name: string
  type: string
  status: string
  label: string
  model: string
  tokens: number
  startTime: number
}

declare module 'claude-code' {
  interface PluginState {
    'agent-board': { rows: Shaped<Row[]>; now: number }
  }
}
