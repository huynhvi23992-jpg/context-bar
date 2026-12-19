import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Ctx } from '../types'

const ctxAtom = atom({ plugin: 'context-bar', key: 'ctx' } as const, null)

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : `${n}`)

export const register: Register = on => {
  on('session.measure', async ($, e, next) => {
    const c = e.context
    const next_: Ctx | null = c.window
      ? {
          tokens: c.tokens ?? 0,
          window: c.window,
          percent: c.percent ?? 0,
        }
      : null
    await update($, ctxAtom, () => next_)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const ctx = await read($, ctxAtom)
    if (e.props.hasSurvey || ctx === null) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const pct = Math.max(0, Math.min(100, Math.round(ctx.percent)))
    const color = pct >= 85 ? 'error' : pct >= 60 ? 'warning' : 'success'

    return (
      <Box gap="sm">
        <Text dimColor>Context</Text>
        <Box width={40}>
          <Box backgroundColor="promptBorder" height={0.3} width={100}>
            <Box backgroundColor={color} height={0.3} width={pct} />
          </Box>
        </Box>
        <Text dimColor>
          {pct}% · {fmt(ctx.tokens)}/{fmt(ctx.window)}
        </Text>
      </Box>
    )
  })
}
