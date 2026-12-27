# TODO

_Cập nhật: 2026-12-27 23:31_

## Đang làm tiếp theo
1. Đưa máy chủ nhắc giờ lên Cloudflare. Chờ người dùng tạo tài khoản miễn phí, rồi:
   - `cd server`, `npx wrangler@4.177.0 login` (người dùng tự bấm Allow trong trình duyệt), `npx wrangler@4.177.0 deploy`
   - điền địa chỉ `https://dosea-push.<tên>.workers.dev` vào `PUSH_URL` trong `app/push.js`, chạy `node tools/stamp.js`, kiểm thử, push
   - người dùng bấm Bật ở Cài đặt trên iPhone rồi "Gửi thử một thông báo thật"
2. Người dùng thử trên iPhone: mở khi tắt mạng, vuốt tay, lưu file sao lưu.
3. Giai đoạn 3: nhắc ngày tái khám, báo trước ngày cuối 1 ngày.
4. Phần còn lại của giai đoạn 4: đồng bộ dữ liệu, xuất sang Lịch iPhone làm chuông dự phòng khi mất mạng.

## Session phụ đang chạy
| Tên | ID | Task | Nhánh | Trạng thái |
|-----|----|------|-------|------------|

## Chờ (phụ thuộc / chờ người dùng)
- Máy chủ nhắc giờ: chờ người dùng tạo tài khoản Cloudflare

## Các giai đoạn
1. Giao diện mẫu bấm được (xong)
2. Thêm thuốc, lịch, ghi liều khi mất mạng (code xong, chưa thử trên iPhone thật)
3. Kiểu dừng và lịch sử hoàn chỉnh
4. Đăng nhập, đồng bộ, thông báo iPhone, xuất sang Lịch iPhone làm chuông dự phòng
5. Dùng thử thật 1 tuần rồi sửa

## Cần xử lý khi làm thật
- Bản ghi trong IndexedDB đã có `u` (thời điểm sửa), `dirty`, `del` để đồng bộ. Chưa có gì xóa các dấu `del` cũ.

## Ghi chú & quyết định đã chốt
- Tên app: Dosea (dose + sea), người dùng cho Claude tự chọn tên tiếng Anh.
- Web app cài lên màn hình chính, không làm app native: máy Windows, một người dùng, tránh phí Apple Developer.
- Người bệnh tự dùng, trước mắt chỉ một người. Lưu trên máy trước, có mạng thì đồng bộ.
- Tông xanh biển pastel và trắng; san hô chỉ làm điểm nhấn. Tủ thuốc phải thao tác chạm được.
- 4 kiểu dừng: đủ liệu trình, đỡ thì dừng (có số ngày tối đa), theo đợt, dài hạn. App không tự khuyên dừng thuốc.
- Sửa lịch: bản cũ nằm trong `hist`, ngày cũ không đổi. Hôm nay đã ghi liều thì mặc định áp dụng lịch mới từ ngày mai, tránh bị nhắc uống thêm.
- Artifact claude.ai chỉ là bản mẫu giai đoạn 1, không cập nhật nữa vì ở đó không chạy được khi mất mạng.
- Thông báo: app gửi cho máy chủ các mốc giờ trong 30 ngày tới, **không gửi tên thuốc**; máy chủ gửi tín hiệu trống, service worker đọc dữ liệu trong máy để hiện nội dung. Chọn Cloudflare Durable Objects vì hẹn giờ chính xác và gói miễn phí đủ dùng.
- iPhone thu hồi quyền nếu nhận tín hiệu mà không hiện thông báo, nên `sw.js` lúc nào cũng phải gọi `showNotification`.
- Để sau: đếm viên còn lại, quét mã vạch, hồ sơ người thân, tương tác thuốc.

## Hiệu ứng (đừng làm hỏng)
- Mọi lần vẽ đi qua `morph()` (`app/morph.js`), không gán innerHTML cho cả màn hình: vẽ lại làm hiệu ứng bị cắt ngang.
- 4 màn nằm trong `#pager` cuộn ngang; vuốt dùng scroll-snap của trình duyệt, bấm tab dùng `slide()`.
- Hiệu ứng theo công tắc trong app, không theo prefers-reduced-motion: Windows của người dùng đang tắt hoạt ảnh nhưng họ muốn có hiệu ứng.
- Chưa thử vuốt bằng tay trên iPhone thật.

## Lệnh
- App đang chạy tại https://trantrungg135family-tech.github.io/nhac-lich-uong-thuoc/ . Push lên `main` thì GitHub Actions tự kiểm thử rồi đưa lên (`.github/workflows/pages.yml`).
- Repo **công khai**: không ghi thông tin sức khỏe hay cá nhân của người dùng vào repo.
- Chạy thử: `python -m http.server 5178 --bind 127.0.0.1 --directory app`
- Kiểm thử: `node --test test/*.test.js`
- Kiểm thử máy chủ nhắc giờ: `node tools/server-check.mjs <thư mục đã npm i wrangler> <đường dẫn server>`
- **Sửa file trong `app/` xong phải chạy `node tools/stamp.js`**, nếu không máy đã cài sẽ không nhận bản mới (có bài kiểm thử nhắc).
