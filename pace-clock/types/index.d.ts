export type Limit = { kind: string; percent: number; resetsAt: number | null }

declare module 'claude-code' {
  interface PluginState {
    'pace-clock': { limits: Shaped<Limit[]>; now: number }
  }
}
