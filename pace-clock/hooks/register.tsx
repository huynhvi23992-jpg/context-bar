import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Limit } from '../types'

const limits = atom({ plugin: 'pace-clock', key: 'limits' } as const, [], { shape: 'limits-1' })
const nowAtom = atom({ plugin: 'pace-clock', key: 'now' } as const, 0)

const HOUR = 3600000
const WINDOW: Record<string, number> = { five_hour: 5 * HOUR, seven_day: 7 * 24 * HOUR }
const NAME: Record<string, string> = { five_hour: '5 giờ', seven_day: '7 ngày' }

const dur = (ms: number) => {
  const m = Math.max(0, Math.round(ms / 60000))
  if (m >= 2880) return `${Math.floor(m / 1440)} ngày ${Math.floor((m % 1440) / 60)}g`
  if (m >= 60) return `${Math.floor(m / 60)}g ${m % 60}p`
  return `${m}p`
}

export const register: Register = on => {
  let warned: Record<string, boolean> = {}

  on('session.start', async ($, e, next) => {
    $.clock.every(30000, async () => {
      const t = await $.clock.now()
      await update($, nowAtom, () => t)
    })
    const t = await $.clock.now()
    await update($, nowAtom, () => t)
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const list: Limit[] = e.rateLimits
      .filter(r => WINDOW[r.kind] !== undefined)
      .map(r => ({
        kind: r.kind,
        percent: r.percentUsed,
        resetsAt: r.resetsAt ? new Date(r.resetsAt).getTime() : null,
      }))
    await update($, limits, () => list)
    const t = await $.clock.now()
    for (const l of list) {
      const len = WINDOW[l.kind] ?? 0
      if (!len || l.resetsAt === null) continue
      const elapsed = Math.min(len, Math.max(0, len - Math.max(0, l.resetsAt - t)))
      const isOver = elapsed >= len * 0.05 && l.percent > 0 && (l.percent / elapsed) * len > 100
      if (isOver && !warned[l.kind]) {
        warned[l.kind] = true
        $.ui.toast(`Hạn mức ${NAME[l.kind]} đang vượt nhịp: xem gợi ý phía trên ô chat để kéo dài thời gian dùng.`)
      }
      if (!isOver) warned[l.kind] = false
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, limits)
    const now = await read($, nowAtom)
    if (e.props.hasSurvey || list.length === 0 || !now) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const rows: { key: string; text: string; color?: string }[] = []
    const advice: string[] = []

    for (const l of list) {
      const len = WINDOW[l.kind] ?? 0
      if (!len || l.resetsAt === null) {
        rows.push({ key: l.kind, text: `${NAME[l.kind] ?? l.kind}: ${Math.round(l.percent)}%` })
        continue
      }
      const left = Math.max(0, l.resetsAt - now)
      const elapsed = Math.min(len, Math.max(0, len - left))
      const expected = (elapsed / len) * 100
      const reset = `reset sau ${dur(left)}`
      let text = `${NAME[l.kind]}: ${Math.round(l.percent)}% (nhịp đều ${Math.round(expected)}%) · ${reset}`
      let color: string | undefined
      if (elapsed >= len * 0.05 && l.percent > 0) {
        const projected = (l.percent / elapsed) * len
        if (projected > 100) {
          const toFull = ((100 - l.percent) / l.percent) * elapsed
          text += ` · VƯỢT NHỊP, dự báo cạn sau ${dur(toFull)}`
          color = 'error'
          const rate = l.percent / elapsed
          const budget = 100 - l.percent
          const keep = Math.max(0, Math.min(1, budget / (rate * left)))
          const at = (f: number) => dur(budget / (rate * f))
          advice.push(
            `Hạn mức ${NAME[l.kind]}: cần giảm tốc độ dùng còn ~${Math.round(keep * 100)}% so với hiện tại để đủ đến lúc reset (sau ${dur(left)}).`,
            `Nếu giảm 30% thì dùng được thêm ~${at(0.7)} (so với ${dur(toFull)}); giảm 50% thì ~${at(0.5)}.`,
          )
        } else if (l.percent > expected + 5) {
          text += ' · hơi nhanh'
          color = 'warning'
        } else {
          text += ' · ổn'
          color = 'success'
        }
      }
      rows.push({ key: l.kind, text, color })
    }

    const tips = advice.length
      ? [
          'Gợi ý hạ token: /tokentop tắt MCP ít dùng · /compact khi context dài · bớt đọc file lớn · /handoff rồi mở phiên mới thay vì kéo dài phiên cũ.',
          'Gợi ý đổi mô hình: gõ /model chuyển sang mô hình nhẹ hơn (Sonnet hoặc Haiku) cho việc đơn giản; hạ mức suy nghĩ (effort) nếu có; để việc nặng sang sau khi hạn mức reset.',
        ]
      : []

    return (
      <Box flexDirection="column">
        {rows.map(r => (
          <Text key={r.key} color={r.color} dimColor={!r.color}>
            {r.text}
          </Text>
        ))}
        {advice.map(a => (
          <Text key={a} color="warning">
            {a}
          </Text>
        ))}
        {tips.map(t => (
          <Text key={t} dimColor>
            {t}
          </Text>
        ))}
      </Box>
    )
  })
}
