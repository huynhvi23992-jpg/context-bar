import type { Register } from 'claude-code'

const PROMPT = `Hãy viết BẢN BÀN GIAO (handoff) cho cuộc trò chuyện này để một phiên Claude khác, chưa biết gì, có thể làm tiếp ngay. Viết bằng tiếng Việt, súc tích, đúng sự thật, chỉ dựa trên những gì đã xảy ra trong cuộc trò chuyện; không bịa. Không ghi mật khẩu, token hay khóa bí mật.

Dùng đúng các mục sau (Markdown):
## Mục tiêu
## Đã làm xong
## Trạng thái hiện tại
## Việc còn lại (theo thứ tự ưu tiên)
## File, đường dẫn, repo, liên kết quan trọng
## Quyết định đã chốt và lý do
## Vướng mắc, rủi ro, điều chưa kiểm chứng
## Bước đầu tiên nên làm khi tiếp tục

Chỉ trả về bản bàn giao, không thêm lời dẫn.`

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'handoff',
      description: 'Tạo bản bàn giao công việc (lưu HANDOFF.md và sao chép vào clipboard)',
    })
    return next(e)
  })

  on('command.run', { command: 'handoff' }, async ($, e) => {
    const note = e.args.trim()
    const prompt = note ? `${PROMPT}\n\nGhi chú thêm của người dùng: ${note}` : PROMPT
    const r = await $.model.fork({ prompt, effort: 'low' })

    if (!r.isAnswered) {
      return {
        text:
          r.reason === 'nothing-to-fork'
            ? 'Chưa có gì để bàn giao: hãy trao đổi ít nhất một lượt rồi chạy lại /handoff.'
            : `Không tạo được bản bàn giao (${r.reason}). Thử lại sau.`,
        isTextDisplayOnly: true,
      }
    }

    const at = new Date(await $.clock.now()).toISOString()
    const doc = `# Bàn giao công việc\n\n_Tạo lúc ${at}_\n\n${r.text.trim()}\n`
    await $.fs.write('HANDOFF.md', doc)
    const copied = await $.ui.copy({ text: doc })

    return {
      text: `${doc}\n---\nĐã lưu vào HANDOFF.md${copied.isCopied ? ' và sao chép vào clipboard' : ''}. Ở phiên mới, nói "đọc HANDOFF.md và làm tiếp".`,
      isTextDisplayOnly: true,
    }
  })
}
