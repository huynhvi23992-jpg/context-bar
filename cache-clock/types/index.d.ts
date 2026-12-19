export type CacheInfo = {
  expiresAt: number | null
  ttl: string
  recacheTokens: number | null
}

declare module 'claude-code' {
  interface PluginState {
    'cache-clock': { info: CacheInfo | null; now: number }
  }
}
