import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { CacheInfo } from '../types'

const info = atom({ plugin: 'cache-clock', key: 'info' } as const, null)
const nowAtom = atom({ plugin: 'cache-clock', key: 'now' } as const, 0)

const fmt = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const fmtTok = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`)

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    $.clock.every(1000, async () => {
      const t = await $.clock.now()
      await update($, nowAtom, () => t)
    })
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const c = e.promptCache
    const v: CacheInfo | null = c
      ? { expiresAt: c.expiresAt ?? null, ttl: c.ttl, recacheTokens: c.recacheTokens ?? null }
      : null
    await update($, info, () => v)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const v = await read($, info)
    const now = await read($, nowAtom)
    if (e.props.hasSurvey || v === null) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const left = v.expiresAt !== null && now ? v.expiresAt - now : 0

    if (left <= 0) {
      return (
        <Box gap="sm">
          <Text dimColor color="warning">
            Cache đã nguội{v.recacheTokens !== null ? ` · lượt tới cache lại ~${fmtTok(v.recacheTokens)} token` : ''}
          </Text>
        </Box>
      )
    }

    const color = left < 30000 ? 'error' : left < 90000 ? 'warning' : 'success'
    return (
      <Box gap="sm">
        <Text dimColor color={color}>
          Cache còn {fmt(left)} (TTL {v.ttl})
        </Text>
      </Box>
    )
  })
}
