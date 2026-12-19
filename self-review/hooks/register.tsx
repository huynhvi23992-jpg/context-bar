import type { Register } from 'claude-code'

const PROMPT = `Hãy TỰ SOI LẠI phần việc và câu trả lời gần nhất của bạn trong cuộc trò chuyện này, như một người kiểm tra khó tính nhưng công bằng. Viết bằng tiếng Việt, ngắn gọn, chỉ dựa trên những gì thật sự đã xảy ra; không bịa.

Trả lời đúng 4 mục:
1. Đã làm đúng yêu cầu chưa? (đối chiếu từng ý người dùng yêu cầu)
2. Điều nào bạn đã khẳng định nhưng CHƯA kiểm chứng thật (chưa chạy, chưa thấy kết quả)?
3. Sai sót, bỏ sót hoặc rủi ro có thể có.
4. Việc nên làm tiếp để chắc chắn (tối đa 3 việc).

Nếu mọi thứ ổn, nói thẳng là ổn và nêu rõ đã kiểm chứng bằng cách nào. Chỉ trả về nội dung 4 mục, không lời dẫn.`

export const register: Register = on => {
  let isAuto = false
  let isBusy = false
  let tools = 0

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'soilai',
      description: 'Cho mô hình tự soi lại việc vừa làm. Dùng "/soilai tudong" để bật/tắt chế độ tự động.',
    })
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    tools = 0
    return next(e)
  })

  on('tool.call', ($, e, next) => {
    tools += 1
    return next(e)
  })

  on('command.run', { command: 'soilai' }, async ($, e) => {
    if (e.args.trim() === 'tudong') {
      isAuto = !isAuto
      return {
        text: isAuto
          ? 'Đã BẬT tự soi lại: sau lượt dùng từ 3 công cụ trở lên, mô hình sẽ tự kiểm tra (tốn thêm token). Chế độ này về mặc định (tắt) khi mod nạp lại.'
          : 'Đã TẮT tự soi lại tự động.',
        isTextDisplayOnly: true,
      }
    }
    if (isBusy) return { text: 'Đang soi lại, chị đợi chút nhé.', isTextDisplayOnly: true }
    isBusy = true
    try {
      const r = await $.model.fork({ prompt: PROMPT, effort: 'low' })
      if (!r.isAnswered) {
        return {
          text:
            r.reason === 'nothing-to-fork'
              ? 'Chưa có gì để soi lại: hãy trao đổi ít nhất một lượt rồi chạy lại /soilai.'
              : `Không soi lại được (${r.reason}). Thử lại sau.`,
          isTextDisplayOnly: true,
        }
      }
      return { text: `Tự soi lại:\n\n${r.text.trim()}`, isTextDisplayOnly: true }
    } finally {
      isBusy = false
    }
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (isAuto && !isBusy && !e.agentId && tools >= 3) {
      isBusy = true
      try {
        const r = await $.model.fork({ prompt: PROMPT, effort: 'low' })
        if (r.isAnswered) $.ui.log(`Tự soi lại:\n\n${r.text.trim()}`)
      } finally {
        isBusy = false
      }
    }
    return done
  })
}
