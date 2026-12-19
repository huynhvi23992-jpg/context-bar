import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Cat, Server, View } from '../types'

const PANE = 'tokentop'
const view = atom({ plugin: 'tokentop', key: 'view' } as const, null, { shape: 'view-1' })
const servers = atom({ plugin: 'tokentop', key: 'servers' } as const, [], { shape: 'servers-1' })
const saved = atom({ plugin: 'tokentop', key: 'saved' } as const, 0)
const off = atom({ plugin: 'tokentop', key: 'off' } as const, [], { shape: 'off-1' })

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`)
const norm = (s: string) => s.replace(/[^A-Za-z0-9]/g, '_')

const NAMES: Record<string, string> = {
  system_prompt: 'System prompt',
  system_tools: 'Công cụ hệ thống',
  mcp_tools: 'Công cụ MCP',
  mcp_instructions: 'Hướng dẫn MCP',
  custom_agents: 'Trợ lý tùy chỉnh',
  memory_files: 'File memory (CLAUDE.md...)',
  skills: 'Skill',
  messages: 'Hội thoại',
}

async function refresh($: any): Promise<void> {
  const stored = (await $.store.get('known')) as Record<string, number> | undefined
  const known: Record<string, number> = { ...(stored ?? {}) }
  const u = await $.session.usage({ breakdown: 'summary' })
  const b = u.context.breakdown
  if (b) {
    const total = b.totalTokens || 1
    const used = b.categories
      .filter((c: any) => c.kind === 'used' && c.tokens > 0)
      .sort((a: any, c: any) => c.tokens - a.tokens)
    const cats: Cat[] = used.map((c: any) => ({
      name: NAMES[c.id ?? ''] ?? c.name,
      tokens: c.tokens,
      pct: Math.round((c.tokens / total) * 100),
    }))
    const share = (id: string) => ((used.find((c: any) => c.id === id)?.tokens ?? 0) / total) * 100
    const tips: string[] = []
    if (share('mcp_tools') >= 8) tips.push(`Công cụ MCP chiếm ${Math.round(share('mcp_tools'))}%: dùng công tắc bên dưới để tắt máy chủ ít dùng.`)
    if (share('memory_files') >= 8) tips.push(`File memory chiếm ${Math.round(share('memory_files'))}%: rút gọn CLAUDE.md nếu có thể.`)
    if (share('skills') >= 5) tips.push(`Skill chiếm ${Math.round(share('skills'))}%: gỡ bớt skill ít dùng (mod chưa tắt được).`)
    const mb = b.messageBreakdown
    const mbTotal = mb
      ? mb.toolCallTokens + mb.toolResultTokens + mb.attachmentTokens + mb.assistantMessageTokens + mb.userMessageTokens + mb.unattributedTokens
      : 0
    if (mb && mbTotal > 0 && (mb.toolResultTokens / mbTotal) * 100 >= 40) {
      tips.push(`Kết quả công cụ chiếm ${Math.round((mb.toolResultTokens / mbTotal) * 100)}% hội thoại: hạn chế đọc file lớn, cân nhắc /compact.`)
    }
    if (b.percentage >= 70) tips.push('Context trên 70%: chạy /compact hoặc /handoff rồi mở phiên mới.')
    const v: View = { total: b.totalTokens, max: b.rawMaxTokens, pct: Math.round(b.percentage), model: b.model, cats, tips }
    await update($, view, () => v)

    const now: Record<string, number> = {}
    for (const t of b.mcpTools) now[t.serverName] = (now[t.serverName] ?? 0) + t.tokens
    for (const k of Object.keys(now)) known[k] = now[k] ?? 0
    await $.store.set('known', known)
  }
  const offList = ((await $.store.get('off')) as string[] | undefined) ?? []
  await update($, off, () => offList)
  const savedTotal = Number((await $.store.get('savedTotal')) ?? 0)
  await update($, saved, () => savedTotal)
  const uses = ((await $.store.get('uses')) as Record<string, number> | undefined) ?? {}
  const list: Server[] = Object.keys(known).map(name => ({ name, tokens: known[name] ?? 0, uses: uses[norm(name)] ?? 0 }))
  list.sort((a, c) => c.tokens - a.tokens)
  await update($, servers, () => list)
}

const MIN_TOKENS = 1000
const isSuggested = (s: Server, offList: string[]) => s.uses === 0 && s.tokens >= MIN_TOKENS && !offList.includes(s.name)

async function turnOffSuggested($: any): Promise<void> {
  const cur = ((await $.store.get('off')) as string[] | undefined) ?? []
  const list = await read($, servers)
  const next = [...cur, ...list.filter(s => isSuggested(s, cur)).map(s => s.name)]
  await $.store.set('off', next)
  await update($, off, () => next)
  await $.ui.invalidate('tool.list')
}

async function toggle($: any, name: string): Promise<void> {
  const cur = ((await $.store.get('off')) as string[] | undefined) ?? []
  const next = cur.includes(name) ? cur.filter(n => n !== name) : [...cur, name]
  await $.store.set('off', next)
  await update($, off, () => next)
  await $.ui.invalidate('tool.list')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'tokentop',
      description: 'Mở bảng xếp hạng context, có công tắc tắt máy chủ MCP ít dùng',
    })
    await refresh($)
    void $.ui.open({ id: PANE, title: 'Tokentop' })
    return next(e)
  })

  on('command.run', { command: 'tokentop' }, async $ => {
    await refresh($)
    await $.ui.open({ id: PANE, title: 'Tokentop' })
    return { text: 'Đã mở bảng Tokentop.', isTextDisplayOnly: true }
  })

  on('tool.call', async ($, e, next) => {
    if (e.tool.startsWith('mcp__')) {
      const key = e.tool.split('__')[1] ?? ''
      const uses = ((await $.store.get('uses')) as Record<string, number> | undefined) ?? {}
      uses[key] = (uses[key] ?? 0) + 1
      await $.store.set('uses', uses)
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (!e.agentId) {
      const known = ((await $.store.get('known')) as Record<string, number> | undefined) ?? {}
      const offNow = ((await $.store.get('off')) as string[] | undefined) ?? []
      const perTurn = offNow.reduce((n, name) => n + (known[name] ?? 0), 0)
      if (perTurn > 0) {
        await $.store.set('savedTotal', Number((await $.store.get('savedTotal')) ?? 0) + perTurn)
      }
      await refresh($)
    }
    return done
  })

  on('tool.list', async ($, e, next) => {
    const listed = await next(e)
    if (listed.value === undefined) return listed
    const offList = ((await $.store.get('off')) as string[] | undefined) ?? []
    if (offList.length === 0) return listed
    const prefixes = offList.map(n => `mcp__${norm(n)}__`)
    return { value: listed.value.filter(t => !prefixes.some(p => t.name.startsWith(p))) }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, servers)
    const offList = await read($, off)
    const savedTotal = await read($, saved)
    if (e.props.hasSurvey || list.length === 0) return next(e)

    const savedNow = list.filter(s => offList.includes(s.name)).reduce((n, s) => n + s.tokens, 0)
    const hints = list.filter(s => isSuggested(s, offList))
    const potential = hints.reduce((n, s) => n + s.tokens, 0)
    if (savedNow === 0 && potential === 0) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box gap="sm">
        {savedNow > 0 && (
          <Text color="success">
            Tiết kiệm ~{fmt(savedNow)} token/lượt ({offList.length} MCP tắt{savedTotal > 0 ? ` · tích lũy ~${fmt(savedTotal)}` : ''})
          </Text>
        )}
        {potential > 0 && <Text color="warning">Có thể tiết kiệm thêm ~{fmt(potential)}: gõ /tokentop</Text>}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const v = await read($, view)
    const list = await read($, servers)
    const offList = await read($, off)
    const savedTotal = await read($, saved)
    const savedNow = list.filter(s => offList.includes(s.name)).reduce((n, s) => n + s.tokens, 0)
    const hints = list.filter(s => isSuggested(s, offList))
    const potential = hints.reduce((n, s) => n + s.tokens, 0)
    const max = v ? v.max : 0
    const pctOf = (n: number) => (max > 0 ? ` (~${((n / max) * 100).toFixed(1)}% cửa sổ)` : '')

    return (
      <Box flexDirection="column" gap="sm">
        <Box gap="sm">
          <Text bold>
            {v ? `Context: ${fmt(v.total)} / ${fmt(v.max)} token (${v.pct}%)` : 'Chưa có số liệu: trao đổi một lượt rồi làm mới.'}
          </Text>
          <Button key="refresh" label="Làm mới" onPress={() => refresh($)} />
        </Box>

        {v && (
          <Box flexDirection="column">
            <Text bold>Cái gì đang ngốn context (ước tính)</Text>
            {v.cats.map(c => (
              <Text key={c.name} dimColor>
                {c.name}: {fmt(c.tokens)} ({c.pct}%)
              </Text>
            ))}
          </Box>
        )}

        <Box flexDirection="column">
          <Text bold>Tiết kiệm token (ước tính)</Text>
          <Text color={savedNow > 0 ? 'success' : undefined} dimColor={savedNow === 0}>
            Đang tắt: giảm ~{fmt(savedNow)} token mỗi lượt{pctOf(savedNow)}
          </Text>
          {potential > 0 && (
            <Text color="warning">Nếu tắt các mục gợi ý: giảm thêm ~{fmt(potential)} token mỗi lượt{pctOf(potential)}</Text>
          )}
          {savedTotal > 0 && <Text dimColor>Tích lũy từ khi tắt: ~{fmt(savedTotal)} token không phải nạp</Text>}
          <Text dimColor>Là kích thước context giảm đi, không phải số tiền. Cache có thể làm chi phí thật thấp hơn.</Text>
        </Box>

        <Box flexDirection="column">
          <Text bold>Máy chủ MCP (công tắc)</Text>
          {list.length === 0 && <Text dimColor>Không có máy chủ MCP nào.</Text>}
          {list.some(s => isSuggested(s, offList)) && (
            <Box gap="sm">
              <Text color="warning">
                Gợi ý tắt: {list.filter(s => isSuggested(s, offList)).map(s => s.name).join(', ')}
              </Text>
              <Button key="off-all" label="Tắt các mục gợi ý" onPress={() => turnOffSuggested($)} />
            </Box>
          )}
          {list.map(s => {
            const isOff = offList.includes(s.name)
            const isHint = isSuggested(s, offList)
            return (
              <Box key={s.name} gap="sm">
                <Text dimColor={isOff} color={isHint ? 'warning' : undefined}>
                  {s.name} · {fmt(s.tokens)} token · dùng {s.uses} lần{isOff ? ' · ĐANG TẮT' : isHint ? ' · NÊN TẮT' : ''}
                </Text>
                <Button key={`t-${s.name}`} label={isOff ? 'Bật' : 'Tắt'} onPress={() => toggle($, s.name)} />
              </Box>
            )
          })}
          <Text dimColor>"Nên tắt" = chưa dùng lần nào từ khi bật mod và tốn từ 1k token. Thay đổi có hiệu lực từ lượt sau, và làm cache bị dựng lại một lần.</Text>
        </Box>

        {v && v.tips.length > 0 && (
          <Box flexDirection="column">
            <Text bold>Gợi ý</Text>
            {v.tips.map(t => (
              <Text key={t} dimColor>
                - {t}
              </Text>
            ))}
          </Box>
        )}
      </Box>
    )
  })
}
