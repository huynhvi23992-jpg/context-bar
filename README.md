# context-bar

Mod cho Claude Code: hiển thị thanh mức dùng context window ngay phía trên ô chat, ví dụ `Context ▓▓░░ 42% · 84k/200k`. Thanh đổi màu theo mức dùng: xanh dưới 60%, vàng từ 60%, đỏ từ 85%. Số liệu lấy từ engine và cập nhật sau mỗi phản hồi; phiên mới hoặc vừa compact thì thanh ẩn đến phản hồi đầu tiên.

## Cài đặt

```
/plugin install context-bar --marketplace huynhvi23992-jpg/context-bar
```

Nhấn `y` để thêm marketplace, rồi chọn phạm vi **user** để dùng cho mọi phiên.

## Các mod khác trong repo

- `cost-bar`: chi phí ước tính của phiên và mức dùng giới hạn (5 giờ, 7 ngày).
- `turn-clock`: đồng hồ lượt chạy và số lần dùng công cụ.

```
/plugin install cost-bar --marketplace huynhvi23992-jpg/context-bar
/plugin install turn-clock --marketplace huynhvi23992-jpg/context-bar
/plugin install agent-board --marketplace huynhvi23992-jpg/context-bar
```

- `agent-board`: bảng theo dõi các trợ lý (subagent) của mô hình, mở lại bằng `/tro-ly`.
- `cache-clock`: đồng hồ đếm ngược thời gian prompt cache còn sống.

```
/plugin install cache-clock --marketplace huynhvi23992-jpg/context-bar
```
- `handoff`: lệnh `/handoff` tạo bản bàn giao công việc (lưu `HANDOFF.md`) để phiên khác làm tiếp.

```
/plugin install handoff --marketplace huynhvi23992-jpg/context-bar
```
- `self-review`: lệnh `/soilai` cho mô hình tự soi lại việc vừa làm; `/soilai tudong` bật/tắt chế độ tự động.

```
/plugin install self-review --marketplace huynhvi23992-jpg/context-bar
```
- `tokentop`: lệnh `/tokentop` mở bảng xếp hạng cái đang ngốn context, có công tắc tắt/bật máy chủ MCP ít dùng.

```
/plugin install tokentop --marketplace huynhvi23992-jpg/context-bar
```
- `pace-clock`: đồng hồ nhịp dùng hạn mức 5 giờ và 7 ngày, cảnh báo vượt nhịp kèm gợi ý hạ token và đổi mô hình.

```
/plugin install pace-clock --marketplace huynhvi23992-jpg/context-bar
```

## License

MIT
