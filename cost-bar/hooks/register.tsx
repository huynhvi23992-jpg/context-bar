import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { CostInfo } from '../types'

const info = atom({ plugin: 'cost-bar', key: 'info' } as const, null)

const label = (k: string) =>
  k === 'five_hour' ? '5 giờ' : k === 'seven_day' ? '7 ngày' : k === 'spend_limit' ? 'chi tiêu' : k

export const register: Register = on => {
  on('session.measure', async ($, e, next) => {
    const v: CostInfo = {
      usd: e.cost ? e.cost.usd : null,
      limits: e.rateLimits.map(r => ({ kind: r.kind, percent: r.percentUsed })),
    }
    await update($, info, () => v)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const v = await read($, info)
    if (e.props.hasSurvey || v === null || (v.usd === null && v.limits.length === 0)) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box gap="sm">
        {v.usd !== null && <Text dimColor>Chi phí ước tính: ${v.usd.toFixed(2)}</Text>}
        {v.limits.map(l => (
          <Text key={l.kind} dimColor color={l.percent >= 85 ? 'error' : l.percent >= 60 ? 'warning' : undefined}>
            · {label(l.kind)}: {Math.round(l.percent)}%
          </Text>
        ))}
      </Box>
    )
  })
}
