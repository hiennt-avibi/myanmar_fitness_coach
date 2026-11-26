# Mingalar Fit — triển khai CMS và UI, 26/11/2026

Đã triển khai theo yêu cầu trực tiếp của chủ ứng dụng.

- App: https://fitness.aibinhdan.vn
- CMS: https://fitness.aibinhdan.vn/admin
- Release: `20261126T073101Z`; snapshot gồm 666 file, SHA-256 archive `b75e36dc493f696b39e08bac315ac7f878003ca6b4d236effc0826548abafd16`.
- Bản trước: `20261116T064306Z`. Chỉ thay hai service trong Compose project `mingalar-fitness`, dừng bản cũ trước khi khởi động writer SQLite mới.
- Kho dùng chung có 70 bản ghi video; chưa có PT và không có bước chọn PT cho người tập.

## Kiểm chứng

PASS: optimized Next build/TypeScript, 134 tests/36 files và MY/EN locales trong Docker verification trên server; runtime image build PASS. Bản build còn cảnh báo file tracing đã mô tả trong `CMS_SHARED_LIBRARY.md`; không dùng standalone bundle.

PASS: web/scheduler healthy, trang chính `/`, CMS `/admin` và plan poster đều HTTP 200. Hai migration catalogue đã hoàn tất. SQLite integrity/foreign keys PASS. Số bản ghi trước/sau giữ nguyên: 9 User, 13 WorkoutSession, 13 WorkoutPlan; 90 Exercise. Không reset dữ liệu.

PASS: truy cập kho không đăng nhập trả 401; đăng nhập CMS bằng credential server trả 200; danh sách kho trả 200. Tải một clip owner hiện có (2,126,159 byte) qua HTTPS production vào `/data/cms-media`; kiểm tra SHA-256 trên storage khớp, Range 0–15 trả 206 và đúng byte. Đã xoá đúng tệp vừa kiểm tra; không tạo bản ghi catalogue thử.

PASS: browser thật đăng nhập CMS với cấu hình quản trị hiện có, bốn layout 390/1440 × sáng/tối không tràn ngang, mở form thêm video rồi huỷ và đăng xuất. Không page error hoặc dữ liệu thử mới. Ảnh/JSON: `output/playwright/cms-production/`.

## Sao lưu và vận hành

Backup trước triển khai: `/home/github-runner/fitness-deployment/data/backups/pre-cms-deploy-20261126T071751Z.db`, integrity PASS. Startup còn tạo backup riêng trước migration. Giữ nguyên `runtime.env`, `scheduler.env` và khóa xác thực; không dùng bước `configure`.

Runtime media mặc định `/data/cms-media` trên bind mount bền vững hiện có. Cần sao lưu thư mục này cùng database. Không đổi proxy; chưa kiểm chứng tệp đủ 150 MB. Không gọi LLM/TTS trả phí, không đổi Modal, AI Chat hoặc AviBee.

Tệp checksum phục vụ test video được đặt trong `tests/fixtures/mobile-video.json` để có trong archive/Docker mà không đưa toàn bộ `evidence/` vào image. Test scratch directory tự tạo khi chạy trong image sạch. Bản đóng gói trước thiếu fixture đã bị dừng ở verification, chưa kích hoạt production.

Worker triển khai tồn tại độc lập với kết nối SSH, ghi kết quả vào `/home/github-runner/fitness-deployment/build-logs/<release>{.json,-up.json}`. Script workstation: `scripts/cms-release-worker.py`, `scripts/verify-cms-deployment.py`, `scripts/verify-cms-browser.cjs` ở workspace root. Receipt: `evidence/cms-nov26-{deployment,live}.json`, log build/activation; không chứa credential.
