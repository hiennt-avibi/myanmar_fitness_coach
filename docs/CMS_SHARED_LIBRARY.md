# Mingalar Fit — kho video chung và UX đơn giản

Đã deploy lên [Mingalar Fit](https://fitness.aibinhdan.vn) ngày 26/11/2026 theo yêu cầu của chủ ứng dụng, release `20261126T073101Z`. [CMS kho video](https://fitness.aibinhdan.vn/admin) dùng tài khoản quản trị hiện tại. Thiết kế theo `DESIGN.md`, gồm các quy tắc riêng trong `design-system/pages/cms.md`. Chi tiết kiểm chứng: `docs/RELEASE_CMS_NOV26.md`.

## Người tập

Workouts giải thích bước tiếp theo và gợi ý Full body cho người mới. Các nhóm bài và thời lượng nhanh vẫn hiện ngay. Thư viện bài lẻ và công cụ tạo/quản lý plan được thu gọn vào hai mục mở rộng, không xoá tính năng.

Hiệu ứng dùng token chung: phản hồi chạm 150 ms, nội dung 250 ms, sheet 350 ms; chuyển động ngắn, không tự lặp, không video tự phát. Khi bật giảm chuyển động, hiệu ứng được tắt. Màu, font, nền, nút và trạng thái CMS dùng cùng design system với ứng dụng.

## Sử dụng CMS

1. Mở `/admin`, đăng nhập bằng tài khoản CMS đã cấu hình trên server. Tab đầu tiên là **Kho video**; thống kê và tài khoản ở hai tab riêng.
2. Chọn **Thêm video**, đặt tên và chọn bài tập. Nếu bài chưa có, tạo thông tin bài tập trong cùng luồng. Cơ, thiết bị, nơi tập, cấp độ và các đặc tính động tác giúp bộ chọn bài/LLM sử dụng đúng nội dung.
3. Tải MP4/WebM từ máy hoặc nhập URL HTTPS/đường dẫn media hiện có. Có thể tải ảnh bìa JPG/PNG/WebP. Tệp tối đa 150 MB; video có preview và tua theo byte-range.
4. Lưu **Bản nháp** để tiếp tục sau. Chỉ chọn **Đang sử dụng** và xác nhận nội dung/quyền sử dụng khi muốn xuất bản. Bản nháp không thay video đang dùng.
5. Dùng nút ẩn trên thẻ và xác nhận để xoá video khỏi lựa chọn mới. Tệp và lịch sử tập được giữ. Có thể mở video đã ẩn rồi xuất bản lại.

Kho dùng chung là mặc định. Không có bước chọn PT cho người tập. CMS đã chuẩn bị quan hệ PT tùy chọn trong phần mở rộng: có thể gắn bản ghi hiện có vào PT sau này mà không nhập lại. Việc giới thiệu bộ chọn PT, hồ sơ PT và plan theo PT cho người tập chưa thuộc bản này.

## Dữ liệu thực sự đi vào ứng dụng và LLM

- `CatalogVideo` lưu nhiều bản ghi cho mỗi `Exercise`; `Trainer` là tùy chọn. Video xuất bản vừa cập nhật trở thành bản dùng cho bài đó. Khi ẩn bản hiện tại, bản xuất bản còn lại được chọn; nếu hết, bài không được chọn mới.
- Migration giữ lại video đã có, không tạo chứng nhận quyền sử dụng mới cho nguồn cũ. Timestamp backfill được chuẩn hoá sang epoch milliseconds để xếp thứ tự nhất quán với Prisma/SQLite.
- `Exercise.videoUrl`/poster được đồng bộ trong cùng transaction với việc xuất bản/ẩn. `cmsManaged` bảo vệ thay đổi khỏi bị seed ghi đè khi cập nhật source.
- Danh sách bài tập, quick workout, bộ tạo plan, catalogue gửi LLM và các lựa chọn mới dùng trạng thái hiện tại. Không cache danh sách bài tập suốt phiên nữa: mở lại màn hình sẽ tải kho mới. Plan AI cũ bỏ các bài đã ẩn. Plan đã lưu cũng không thể bắt đầu buổi mới bằng bài đã ẩn.
- Giữ nguyên ID và các quan hệ lịch sử; việc ẩn không xoá set, plan hay dữ liệu người tập. Không tự tạo lại plan bằng một lượt gọi AI có phí khi CMS thay đổi.
- CMS API kiểm tra phiên quản trị, cùng origin và dữ liệu đầu vào. Mọi truy vấn tài khoản/lịch sử vẫn theo user hiện tại; kho nội dung là dữ liệu chung do chủ ứng dụng quản lý.

## Lưu trữ và triển khai sau này

Migration mới: `20261126000000_video_catalog`, `20261126010000_catalog_timestamps`. Đã chạy trên database production sau khi sao lưu; kiểm tra integrity/foreign keys và dữ liệu người dùng đều đạt.

`MEDIA_STORAGE_DIR` là thư mục ghi video/ảnh tải lên. Docker đã mặc định `/data/cms-media` trên vùng `/data` bền vững hiện có; local mặc định `data/cms-media`. Biến này được mô tả trong `.env.example`; không có credential mới phía trình duyệt. Không đóng gói thư mục upload, DB hay ảnh QA vào image. Sao lưu cần gồm cả DB và thư mục media này.

Server kiểm tra loại tệp qua MIME và magic bytes, giới hạn dung lượng khi streaming, đặt tên ngẫu nhiên, sync tệp trước khi trả thành công và phục vụ Range/HEAD cho trình phát. Không có transcoding tự động; nên dùng MP4 tương thích trình duyệt. Đã tải/phát video 2,126,159 byte qua domain production; chưa thử toàn bộ giới hạn 150 MB của proxy. Không thay đổi proxy production.

## Bằng chứng

Browser: `scripts/qa/cms-review.js`, chạy với tài khoản/DB mẫu local, không tài khoản production. [Gallery](../output/playwright/cms-review/index.html), [JSON](../output/playwright/cms-review/results.json).

Bản review local ban đầu dùng `http://127.0.0.1:3218`, CMS tại `/admin` và DB `output/ui-review.db`. CMS demo: `local-review` / `Local-Cms-Review-2026`; tài khoản app mẫu: `ui-review@example.test` / `LocalUi-Review-2026`. Đây chỉ là thông tin QA công khai cục bộ, không dùng để đăng nhập production. LLM/TTS/Google bị tắt trong phiên review local; trạng thái process local không được kiểm tra lại sau triển khai.

PASS trong browser: 19 trường hợp layout (320/390/1440; sáng/tối; Myanmar/English cho Workouts, Vietnamese cho CMS, một editor mobile) và 11 luồng. Đã kiểm tra login CMS, tạo bài, upload, metadata phát video thật, nháp, xuất bản kho chung, byte-range, dữ liệu xuất bản vào app, công cụ nâng cao mặc định thu gọn, font Myanmar/Open Sans tải được, reduced motion và ẩn video khỏi app. Không có page error trong lượt hoàn tất.

Kiểm thử bổ sung: `tests/catalog.test.ts` bao gồm quyền truy cập/CSRF, lifecycle, PT tùy chọn, URL/metadata, streaming/Range, seed không ghi đè và plan đã lưu không dùng bài đã ẩn. Kết quả suite/build cuối được ghi trong `docs/TESTING_GUIDE.md`.

Build/TypeScript PASS. Turbopack vẫn cảnh báo file tracing rộng tại module đọc media động (`Encountered unexpected file in NFT list`). Bản Docker hiện dùng source đầy đủ và thư mục media runtime riêng, không dùng standalone tracing; chưa xác nhận đóng gói standalone. `.dockerignore` loại `.env`, DB, upload và output QA khỏi build context.

Production PASS: 134 tests/36 files trên Docker, build/TypeScript/locales, hai service healthy, login CMS, API kho video, upload/phát Range và bốn trường hợp CMS trong browser (390/1440, sáng/tối), mở editor rồi huỷ. Không thêm tài khoản hoặc bản ghi nội dung thử vào production; tệp upload kiểm chứng đã xoá sau khi kiểm tra.

NOT TESTED: thiết bị Android/iOS thật, đánh giá bản dịch bởi người Myanmar, upload 150 MB và lượt suy luận từ LLM trả phí. Unit tests dùng gateway giả cục bộ; kiểm tra triển khai không gọi provider trả phí. Giữ nguyên cấu hình/credential server và dữ liệu người dùng. Không thay đổi Modal, AI Chat hoặc AviBee.
