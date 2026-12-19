export type CostInfo = {
  usd: number | null
  limits: { kind: string; percent: number }[]
}

declare module 'claude-code' {
  interface PluginState {
    'cost-bar': { info: CostInfo | null }
  }
}
