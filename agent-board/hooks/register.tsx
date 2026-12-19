import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Row } from '../types'

const PANE = 'agent-board'
const rows = atom({ plugin: 'agent-board', key: 'rows' } as const, [], { shape: 'rows-1' })
const nowAtom = atom({ plugin: 'agent-board', key: 'now' } as const, 0)

const STATUS: Record<string, string> = {
  pending: 'chờ',
  running: 'đang chạy',
  waiting: 'đợi',
  idle: 'rảnh',
  completed: 'xong',
  failed: 'lỗi',
  killed: 'đã dừng',
}

const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return s >= 60 ? `${Math.floor(s / 60)}p ${s % 60}s` : `${s}s`
}
const fmtTok = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`)

async function refresh($: any): Promise<void> {
  const list = await $.agent.list()
  const mapped: Row[] = list.map((a: any) => ({
    id: a.id,
    name: a.name ?? a.description ?? a.type,
    type: a.type,
    status: a.status,
    label: (String(a.label ?? '').split('\n')[0] ?? '').slice(0, 80),
    model: a.model ?? '',
    tokens: a.tokenCount ?? 0,
    startTime: a.startTime,
  }))
  await update($, rows, () => mapped.slice(-50))
  const t = await $.clock.now()
  await update($, nowAtom, () => t)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'tro-ly',
      description: 'Mở bảng theo dõi các trợ lý (subagent)',
    })
    void $.ui.open({ id: PANE, title: 'Trợ lý' })
    $.clock.every(2000, () => refresh($))
    return next(e)
  })

  on('command.run', { command: 'tro-ly' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Trợ lý' })
    await refresh($)
    return { text: 'Đã mở bảng theo dõi trợ lý.' }
  })

  on('agent.spawn', async ($, e, next) => {
    const r = await next(e)
    void refresh($)
    return r
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, rows)
    const now = await read($, nowAtom)
    const room = Math.max(1, Math.floor(((e.viewport?.rows ?? 24) - 4) / 2))
    const running = list.filter(r => r.status === 'running').length

    return (
      <Box flexDirection="column" gap="sm">
        <Text bold>
          {list.length} trợ lý · {running} đang chạy
        </Text>
        {list.length === 0 && <Text dimColor>Chưa có trợ lý nào được gọi.</Text>}
        {list.slice(-room).map(r => (
          <Box key={r.id} flexDirection="column">
            <Text color={r.status === 'failed' ? 'error' : r.status === 'running' ? 'success' : undefined}>
              {r.name} · {STATUS[r.status] ?? r.status}{r.status === 'running' && now ? ` · ${fmtTime(now - r.startTime)}` : ''}
            </Text>
            <Text dimColor>
              {r.type}
              {r.model ? ` · ${r.model}` : ''} · {fmtTok(r.tokens)} token{r.label ? ` · ${r.label}` : ''}
            </Text>
          </Box>
        ))}
      </Box>
    )
  })
}
