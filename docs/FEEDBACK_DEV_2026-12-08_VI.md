# Feedback cho nhánh `ui-v2-mytel-review-fixes` (08/12/2026)

Prod đang chạy nhánh này: release `20261208T073110Z`, commit `e36655c`.
Trạng thái dưới đây lấy từ việc đọc code của nhánh, chưa xem từng màn trên điện thoại.
Kiểm tra trên prod mới làm ở mức trang khách (Home, API thẻ bài tập): không lỗi, không tràn ngang.

## 1. Đã sửa giúp, dev cần kéo về

**Tập bù vào ngày nghỉ trả về buổi tập rỗng** (`src/server/pt.ts`, commit `e36655c`)
- Lỗi xảy ra khi người dùng tập thứ Hai, Tư, Năm và bấm "tập bù" vào thứ Ba. Ngày tập kế tiếp là Pull, mà tập ở nhà chỉ với trọng lượng cơ thể thì không có bài Pull nào, nên buổi tập có 0 bài.
- Test `PT today` vì vậy chỉ lỗi vào thứ Ba. Lỗi này làm bước `verification` của Docker build thất bại, nên deploy hôm nay bị chặn.
- Cách sửa: kiểu buổi nào không có bài ở nơi tập đó thì chuyển sang Full body, và trả về đúng kiểu buổi thực tế đã dùng.
- Đã thêm test cố định ngày (`tests/recommendation.test.ts`) để không phụ thuộc thứ trong tuần nữa.

## 2. Mục trong danh sách review chưa xong

| # | Mục | Hiện trạng trong code | Cần làm |
|---|---|---|---|
| 10 | Ẩn bottom bar khi vào màn con của 5 tab | Thanh dưới chỉ ẩn ở trình phát bài tập, onboarding, trang gói và đăng nhập. Settings, Profile & body, chi tiết ngày, My programmes… vẫn hiện thanh | Ẩn thanh ở mọi màn con. Chỉ hiện ở 5 màn gốc: Today, Personal, Workouts, Progress, Me |
| 18 | Workouts: người dùng không cần chọn thời lượng và cường độ | Màn quick workout vẫn có nút "Setting" mở sheet chỉnh phút và cường độ (commit `0b5ebb4` còn làm nó hiện rõ hơn) | Bỏ sheet này. Thời lượng lấy theo thẻ đã chọn, cường độ mặc định Medium |
| 18 | Bấm vào bài tập: hiện chi tiết và danh sách động tác để chọn | Chưa thấy phần cho người dùng chọn động tác trong danh sách | Làm màn chi tiết có danh sách động tác 1, 2, 3… và cho chọn |
| 17 | Ẩn Exercise library và New to gym | Đã bỏ khỏi tab Workouts, nhưng New to gym được chuyển sang Home (commit `b0c7426`) | Hỏi lại chủ sản phẩm: ẩn hẳn hay giữ trên Home |
| 6 | Sửa UI ghi món và phân tích bữa ăn | Mới đổi khung thẻ (`wm-card`) và thêm nút Estimate. Phần phân tích chưa làm lại theo design | Làm lại phần phân tích theo design |
| 11 | Thanh nút dưới phải cố định khi cuộn | Thanh Start được đặt ngay trên bottom bar theo chiều cao đo thực tế (`--mf-nav-h`) | Mục này ghi "cần nói trực tiếp": xác nhận với người báo lỗi trước khi đóng |
| 25 | Đếm ngược 10 giây sau Start now | Trình phát đã có màn "Get ready" đếm 10 giây trước mỗi động tác từ trước (`readyTotal = 10`) | Xác nhận yêu cầu là màn này hay một màn đếm ngược khác |

## 3. Cần chủ sản phẩm quyết định

- **Admin bằng số điện thoại đang bật trên prod.** Hai số demo 0989403965 và 0963948901 tự động là admin khi bật đăng nhập demo. Admin được:
  - mở mọi tính năng Premium;
  - không giới hạn số bài trong plan;
  - tự sang tuần mới ngay khi tập xong các buổi trong tuần;
  - nhận 10.000 credit một lần.

  Ai biết OTP demo của hai số này là có quyền admin. Nếu chỉ dùng để test nhanh thì nên có cờ môi trường tắt được trên prod.
- **CMS chưa có giao diện thêm video thủ công vào thẻ.** Database đã có `HomeCollectionItem` (bài và video theo thứ tự) và `mode = 'curated'`, nhưng form thẻ chỉ tạo thẻ tự chọn bài theo nhóm cơ. Cần quyết định có làm màn chọn tay các bài cho thẻ hay không.
- **Workflow `deploy-myanmar.yml` trên `main`.** Nhánh `main` vẫn là code ngày 13/11. Chạy workflow từ `main` sẽ đưa prod về bản cũ, nên cần chọn đúng nhánh hoặc commit khi chạy, hoặc merge nhánh mới vào `main` trước.

## 4. Đã xác nhận đạt (đọc code)

Mục 1, 2, 3, 4, 5, 7, 8, 9, 12, 13, 14, 15, 16/21, 19, 20, 22, 23, 24 trong danh sách review.
Sau khi deploy cần người test xem lại trên điện thoại ở cả tiếng Anh và tiếng Myanmar.
