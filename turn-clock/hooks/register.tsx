import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Turn } from '../types'

const turn = atom({ plugin: 'turn-clock', key: 'turn' } as const, null)

const fmt = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}p ${s % 60}s` : `${s}s`)

export const register: Register = on => {
  let startedAt = 0
  let tools = 0
  let timer: { cancel: () => void } | null = null

  const stop = () => {
    if (timer) {
      timer.cancel()
      timer = null
    }
  }

  on('prompt.submit', async ($, e, next) => {
    startedAt = await $.clock.now()
    tools = 0
    stop()
    await update($, turn, () => ({ seconds: 0, tools: 0, isRunning: true }) as Turn)
    timer = $.clock.every(1000, async () => {
      const seconds = Math.round(((await $.clock.now()) - startedAt) / 1000)
      await update($, turn, () => ({ seconds, tools, isRunning: true }) as Turn)
    })
    return next(e)
  })

  on('tool.call', ($, e, next) => {
    tools += 1
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    stop()
    const seconds = Math.round(((await $.clock.now()) - startedAt) / 1000)
    await update($, turn, () => ({ seconds, tools, isRunning: false }) as Turn)
    if (seconds > 120) $.ui.toast(`Lượt này mất ${fmt(seconds)}`)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const t = await read($, turn)
    if (e.props.hasSurvey || t === null) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box gap="sm">
        <Text dimColor>
          {t.isRunning ? 'Đang chạy' : 'Lượt vừa rồi'}: {fmt(t.seconds)} · {t.tools} lần dùng công cụ
        </Text>
      </Box>
    )
  })
}
