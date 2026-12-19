import type { Register } from 'claude-code'

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`)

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

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'tokentop',
      description: 'Xếp hạng cái gì đang ngốn context và gợi ý tiết kiệm token',
    })
    return next(e)
  })

  on('command.run', { command: 'tokentop' }, async $ => {
    const u = await $.session.usage({ breakdown: 'summary' })
    const b = u.context.breakdown
    if (!b) {
      return {
        text: 'Chưa có số liệu phân loại context (phiên mới hoặc vừa compact). Trao đổi một lượt rồi chạy lại /tokentop.',
        isTextDisplayOnly: true,
      }
    }

    const total = b.totalTokens || 1
    const used = b.categories.filter(c => c.kind === 'used' && c.tokens > 0).sort((a, c) => c.tokens - a.tokens)
    const lines: string[] = []
    lines.push(`Context: ${fmt(b.totalTokens)} / ${fmt(b.rawMaxTokens)} token (${Math.round(b.percentage)}%) · model ${b.model}`)
    lines.push('')
    lines.push('Xếp hạng theo mức ngốn (số liệu là ước tính):')
    for (const c of used) {
      const pct = Math.round((c.tokens / total) * 100)
      lines.push(`- ${NAMES[c.id ?? ''] ?? c.name}: ${fmt(c.tokens)} (${pct}%)`)
    }

    const tips: string[] = []
    const share = (id: string) => ((used.find(c => c.id === id)?.tokens ?? 0) / total) * 100
    if (share('mcp_tools') >= 8) {
      const top = [...b.mcpTools].sort((a, c) => c.tokens - a.tokens).slice(0, 3)
      tips.push(
        `Công cụ MCP chiếm ${Math.round(share('mcp_tools'))}%: nặng nhất là ${top.map(t => `${t.name} (${fmt(t.tokens)})`).join(', ')}. Cân nhắc tắt máy chủ MCP ít dùng.`,
      )
    }
    if (share('memory_files') >= 8) {
      const top = [...b.memoryFiles].sort((a, c) => c.tokens - a.tokens)[0]
      tips.push(
        `File memory chiếm ${Math.round(share('memory_files'))}%${top ? `: nặng nhất là ${top.path} (${fmt(top.tokens)})` : ''}. Rút gọn CLAUDE.md nếu có thể.`,
      )
    }
    if (share('skills') >= 5) tips.push(`Skill chiếm ${Math.round(share('skills'))}%: gỡ bớt skill ít dùng.`)
    if (share('system_tools') >= 15) tips.push('Công cụ hệ thống chiếm nhiều: đây là phần cố định của Claude Code, khó giảm.')

    const mb = b.messageBreakdown
    const mbTotal = mb
      ? mb.toolCallTokens + mb.toolResultTokens + mb.attachmentTokens + mb.assistantMessageTokens + mb.userMessageTokens + mb.unattributedTokens
      : 0
    if (mb && mbTotal > 0) {
      const results = (mb.toolResultTokens / mbTotal) * 100
      if (results >= 40) {
        const top = [...mb.toolCallsByType].sort((a, c) => c.resultTokens - a.resultTokens)[0]
        tips.push(
          `Kết quả công cụ chiếm ${Math.round(results)}% hội thoại${top ? `, nhiều nhất là ${top.name} (${fmt(top.resultTokens)})` : ''}. Hạn chế đọc file lớn hoặc lệnh in nhiều dòng; cân nhắc /compact.`,
        )
      }
    }
    if (b.percentage >= 70) tips.push('Context đã đầy trên 70%: chạy /compact hoặc /handoff rồi mở phiên mới.')

    lines.push('')
    lines.push(tips.length ? 'Gợi ý:' : 'Chưa thấy điểm nào đáng lo.')
    for (const t of tips) lines.push(`- ${t}`)

    return { text: lines.join('\n'), isTextDisplayOnly: true }
  })
}
