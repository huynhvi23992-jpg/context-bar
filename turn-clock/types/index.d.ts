export type Turn = { seconds: number; tools: number; isRunning: boolean }

declare module 'claude-code' {
  interface PluginState {
    'turn-clock': { turn: Turn | null }
  }
}
