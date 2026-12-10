# Yêu cầu sửa Mingalar Fit cho bản demo (giữ nguyên đăng nhập)

Nguồn: test ngày 13/11/2026 trên https://avibigateway--myanmar-fitness-coach.modal.run/ (viewport mobile 375px).

## 1. Màn đăng nhập
- Giữ cả Google và email/mật khẩu. Đặt nút Google lên đầu, to nhất. Phần email thu gọn thành một link "Dùng email".
- Sửa logo "MingalarFit" bị mất ở light mode: chữ đang màu trắng trên nền trắng, mà light lại là theme mặc định.
- Khi chưa đăng nhập, không gọi `bootstrap`, `training/exercises`, `training/events`. Hiện các API này trả 401 và làm console đầy lỗi.
- Bấm Google xong phải hiện trạng thái đang tải. Hiện tại nút chỉ mờ đi khoảng 2–3s rồi mới chuyển trang.
- Session sống lâu, khoảng 30 ngày, để người xem demo không phải đăng nhập lại.

## 2. Lỗi phải sửa trước khi demo
1. **Tạo plan mất ~70s:** dựng plan tuần đầu từ template có sẵn để ra ngay. Phần AI, nếu cần, chạy nền.
2. **Plan sai thời lượng:** chọn 45 phút mà Day 1 chỉ 6 phút, 3 bài, 1 set, dù DB đã lưu `sessionMinutes: 45`.
3. **Màn hình trắng:** skip hết bài trong player thì không có màn kết thúc. Cần hiện màn tổng kết hoặc quay về Home. Các bài đã skip cũng phải được đánh dấu trong list view.
4. **API chậm 5–20s** (`prefs`, `energy/body`, `plan`, `day-scores`, `streaks`): kiểm tra Modal có bị khởi động lạnh không (đặt `min_containers=1`) và DB có nằm xa Modal không. Tab Goals và My plan đang đứng ở khung xám ~10s mỗi lần mở.
5. **Log set:** ô reps hiện 20 nhưng lưu thành 8. Các nút 0/1/2/3+ thực ra là RIR (số rep còn dư sức) nhưng không có nhãn, người dùng tưởng là kg.
6. **AI coach:**
   - Render markdown (đang hiện nguyên dấu `**`).
   - Truyền plan hôm nay và các buổi đã tập vào context cho coach.
   - Đổi nhãn "My profile" trên tin nhắn của người dùng thành "Bạn".
   - Bỏ dòng "once AI Coach is connected" hiện lên lúc đang tải.

## 3. Rút onboarding từ 21 bước còn ~5 bước
- Giữ:
  1. Mục tiêu
  2. Trình độ
  3. Tập ở nhà hay gym (chọn nhà thì mặc định không dụng cụ)
  4. Số ngày/tuần và số phút/buổi, gộp vào 1 màn
  5. Câu hỏi sức khoẻ
- Bỏ khỏi onboarding, đặt mặc định và cho sửa trong Me:
  - Tên (lấy từ tài khoản Google)
  - Giới tính, tuổi, chiều cao, cân nặng, cân nặng mục tiêu
  - Hình dáng eo/mông, vùng tập trung
  - Giờ nhắc tập, vùng cần bảo vệ
- Khi người dùng nhập cân nặng mục tiêu ở Me, chặn mức BMI dưới 18.5 hoặc cảnh báo. Hiện app chấp nhận mục tiêu 35 kg cho người cao 170 cm (BMI ~12).
- Lựa chọn "Under 18": bỏ hẳn, hoặc nếu chọn thì không tính calo và chỉ ra plan nhẹ.

## 4. Tối giản giao diện
- **Home:** lời chào, buổi tập hôm nay, một nút Start thật to, streak. Bỏ 5 vòng tròn % (Today / 7-day average / Workout / Water / Food) và mục Recommended plans.
- **Thanh menu dưới, từ 5 tab xuống 3:** Hôm nay · Bài tập · Tôi. Goals gộp vào Tôi. Water & food tạm ẩn.
- **Player:** video, đồng hồ, nút Xong, tự ghi nhận khi tập xong. Phần nhập reps/kg/RIR chỉ hiện với trình độ "Experienced".
- **Nút Start** phải có chỉ báo đang tải. Hiện bấm xong phải chờ 5–10s mới vào player mà không có phản hồi gì.
- **Lỗi nhỏ:**
  - Nút chat nổi đè lên link "Change" ở My plan.
  - Sai số nhiều: "1 Sets", "1 training days".
  - Đã chọn Male vẫn hiện mục "pregnant".
  - Khi Next bị khoá, phải có dòng giải thích lý do.

## Tiêu chí nghiệm thu
- Người dùng mới, trên điện thoại: đăng nhập Google, qua onboarding 5 bước, vào tới bài tập đầu tiên dưới 90 giây.
- Mọi màn tải xong dưới 2 giây.
- Console không có lỗi.
