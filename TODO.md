# TODO

_Cập nhật: 2026-12-27 22:57_

## Đang làm tiếp theo
1. Giai đoạn 1 (giao diện mẫu trong `app/`) đã xong, chờ người dùng góp ý hoặc duyệt.
2. Sau khi duyệt, làm giai đoạn 2: service worker chạy khi mất mạng, chuyển localStorage sang IndexedDB, đưa lên hosting HTTPS để cài lên iPhone.

## Session phụ đang chạy
| Tên | ID | Task | Nhánh | Trạng thái |
|-----|----|------|-------|------------|

## Chờ (phụ thuộc / chờ người dùng)
- Chọn hosting HTTPS: chờ người dùng đồng ý (đưa app lên web công khai)
- Đồng bộ và Web Push: cần tài khoản máy chủ do người dùng tự tạo (giai đoạn 4)

## Các giai đoạn
1. Giao diện mẫu bấm được (xong, chờ duyệt)
2. Thêm thuốc, lịch, ghi liều khi mất mạng
3. Kiểu dừng và lịch sử hoàn chỉnh
4. Đăng nhập, đồng bộ, thông báo iPhone, xuất sang Lịch iPhone làm chuông dự phòng
5. Dùng thử thật 1 tuần rồi sửa

## Cần xử lý khi làm thật
- Sửa giờ uống của thuốc đang dùng làm sai các ngày cũ (ngày cũ tính lại theo giờ mới). Cần lưu lịch theo phiên bản.
- Các mục nhắc trong Cài đặt mới lưu lựa chọn, chưa gửi thông báo thật.
- Hoãn qua nửa đêm đang bị chặn ở 23:59.

## Ghi chú & quyết định đã chốt
- Tên app: Dosea (dose + sea), người dùng cho Claude tự chọn tên tiếng Anh.
- Web app cài lên màn hình chính, không làm app native: máy Windows, một người dùng, tránh phí Apple Developer.
- Người bệnh tự dùng, trước mắt chỉ một người. Lưu trên máy trước, có mạng thì đồng bộ.
- Tông xanh biển pastel và trắng; san hô chỉ làm điểm nhấn. Tủ thuốc phải thao tác chạm được.
- 4 kiểu dừng: đủ liệu trình, đỡ thì dừng (có số ngày tối đa), theo đợt, dài hạn. App không tự khuyên dừng thuốc.
- Để sau: đếm viên còn lại, quét mã vạch, hồ sơ người thân, tương tác thuốc.

## Hiệu ứng (đừng làm hỏng)
- Mọi lần vẽ đi qua `morph()` (`app/morph.js`), không gán innerHTML cho cả màn hình: vẽ lại làm hiệu ứng bị cắt ngang.
- 4 màn nằm trong `#pager` cuộn ngang; vuốt dùng scroll-snap của trình duyệt, bấm tab dùng `slide()`.
- Hiệu ứng theo công tắc trong app, không theo prefers-reduced-motion: Windows của người dùng đang tắt hoạt ảnh nhưng họ muốn có hiệu ứng.
- Chưa thử vuốt bằng tay trên iPhone thật.

## Lệnh
- Chạy thử: `python -m http.server 5178 --directory app`
- Kiểm thử lịch uống: `node --test app/logic.test.js`
