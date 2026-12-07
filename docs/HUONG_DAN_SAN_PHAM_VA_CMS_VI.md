# Hướng dẫn sử dụng Mingalar Fit và CMS

## Cập nhật quyền admin kiểm thử — 07/12/2026 (bản SQLite, chưa triển khai server)

- Hai SĐT `0989403965`, `0963948901` được nhận diện admin sau khi đăng nhập đúng OTP demo. Không cần nhập email; email kỹ thuật bên trong chỉ giữ liên kết dữ liệu. Cơ chế tự nhận diện này chỉ bật cùng đăng nhập demo.
- Admin mở mọi quyền tính năng theo gói, bài Premium và toàn bộ video giãn cơ đã xuất bản; không bị giới hạn số bài theo gói. Cấu hình nơi tập và kiểm tra an toàn/quyền sở hữu vẫn áp dụng.
- Mọi ngày trong tuần plan đều được mở. Có thể hoàn tất nhiều ngày trong cùng ngày thật; hoàn tất đủ số buổi của tuần thì lần tải plan tiếp theo mở ngay tuần mới. Số buổi theo plan, không ép mọi tuần thành 7 buổi. Không cần nhập đánh giá sức khỏe giả để chuyển tuần.
- Tất cả mốc thành tích được xem ở chế độ **Admin preview**. Số ngày chuỗi, XP, lịch và giải thưởng không được tạo giả; vẫn dựa trên dữ liệu thực đã ghi.
- Hai tài khoản nhận 10.000 credit thử một lần khi đăng nhập, có ledger. Không tự cộng lại sau mỗi lần đăng nhập; AI vẫn trừ credit và chặn khi hết số dư. Không phát sinh thanh toán thật hoặc tự gọi AI khi cấp quyền.
- CMS cấp/thu hồi quyền app bằng SĐT trong phần tài khoản admin. Hai SĐT mặc định nằm trong cấu hình kiểm thử; thu hồi grant riêng không gỡ quyền mặc định này. CMS vẫn có phiên đăng nhập quản trị riêng bằng tài khoản server như trước.
- Các quy tắc khóa ngày và quyền gói ở các mục dưới áp dụng cho tài khoản thường; ngoại lệ admin kiểm thử được mô tả tại đây. Đăng xuất rồi đăng nhập lại để nhận credit ban đầu nếu đang có phiên cũ.

Cập nhật: 02/12/2026. Tài liệu mô tả bản sản phẩm dùng để chạy thử và giới thiệu với đối tác. Giao diện app có tiếng Myanmar và tiếng Anh; CMS có thêm tiếng Việt. Tên nút có thể khác theo ngôn ngữ đã chọn.

## 1. Địa chỉ và cách truy cập

| Địa chỉ | Dùng để làm gì |
| --- | --- |
| `https://fitness.aibinhdan.vn/` | Trang chủ ứng dụng |
| `https://fitness.aibinhdan.vn/billing` | Xem giá, chọn gói và mua thêm credit |
| `https://fitness.aibinhdan.vn/admin` | CMS dành cho người quản trị |

Deeplink để Mytel gắn vào MyID:

```text
Service: mytel://webgamemyid?ref=https%3A%2F%2Ffitness.aibinhdan.vn%2F
Subscription: mytel://webgamemyid?ref=https%3A%2F%2Ffitness.aibinhdan.vn%2Fbilling
```

Service mở trang chủ; Subscription mở trang giá. Hiện deeplink chỉ xác định trang cần mở, chưa mang thông tin để xác thực thuê bao. Sau khi tích hợp MyID, phiên đăng nhập hợp lệ sẽ mở thẳng ứng dụng, không cần qua form SĐT này. Đặc tả cần xin từ Mytel nằm trong [MYID_LOGIN_HANDOVER.md](MYID_LOGIN_HANDOVER.md).

## 2. Chưa đăng nhập xem được gì?

- Xem Home cùng bố cục như sau đăng nhập: thẻ kế hoạch, nước, chuỗi, lịch/tiến độ tuần và nhóm bài tập. Số liệu cá nhân chưa có sẽ hiện “—”. Giá được xem qua nút gói trên cùng, không lặp bảng giá cuối Home.
- Nút mua gói vẫn ở thanh trên cùng; bấm để mở `/billing`.
- Mở `/billing` để so sánh gói, quyền lợi và credit.
- Đổi tiếng Myanmar/Anh và chế độ giao diện sáng/tối.
- Bấm Plan, thẻ bài tập, tab Workouts, Progress hoặc Me sẽ được yêu cầu đăng nhập trước khi xem nội dung cá nhân.
- Bấm biểu tượng tài khoản trên cùng cũng mở phần đăng nhập. Có nút quay lại Home.

Không hiển thị số dư, gói đang dùng, kế hoạch hay lịch sử của tài khoản khi chưa đăng nhập.

## 3. Đăng nhập thử bằng số điện thoại

### Các số để đội dự án kiểm tra

| Số điện thoại | Cách đăng nhập |
| --- | --- |
| `0989403965` | Nhập số → Tiếp tục → nhập OTP `332004` → Đăng nhập |
| `0963948901` | Nhập số → Tiếp tục → nhập OTP `332004` → Đăng nhập |
| Ví dụ `0971234567` | Nhập số → Tiếp tục → vào ngay, không hỏi OTP |
| Các số hợp lệ khác | Tương tự: chỉ nhập số, không cần OTP |

Đây là cơ chế demo do chủ sản phẩm yêu cầu. Không gửi SMS, không xác minh chủ sở hữu số điện thoại và không thu phí. Hai số chỉ định bắt buộc nhập đúng mã demo; nhập sai sẽ báo lỗi. Có thể bấm **Đổi số** để quay lại trường SĐT. App không yêu cầu email, mật khẩu hay đăng ký tài khoản riêng.

Nhập lại cùng số sẽ vào lại cùng tài khoản demo; các số khác nhau có dữ liệu riêng. Vì không có xác minh thực, tài khoản demo không dùng làm tài khoản thuê bao chính thức hay lưu thông tin nhạy cảm. Đây chưa phải kết nối OTP của Mytel.

Sau đăng nhập, tài khoản mới/chưa hoàn tất onboarding sẽ làm onboarding ngay, dù bắt đầu đăng nhập từ Plan, Profile hay trang giá. Tài khoản đã hoàn tất onboarding vào thẳng mục vừa chọn, không phải điền lại. Hoàn tất onboarding sẽ tiếp tục đến mục đã chọn.

### Khi nối Mytel sau này

1. MyID tự xác thực người dùng và tạo phiên đăng nhập được server xác nhận.
2. Người có phiên hợp lệ vào thẳng Home hoặc `/billing` theo deeplink.
3. Nếu tự đăng nhập lỗi, dùng SĐT và OTP thật do Mytel cấp.
4. Tắt đăng nhập demo; tài khoản demo không tự biến thành thuê bao thật và không tự gộp dữ liệu với tài khoản MyID.

## 4. Cấu trúc ứng dụng

Trên điện thoại có bốn tab dưới cùng. Trên máy tính các mục tương ứng nằm ở thanh bên.

| Tab | Nội dung chính |
| --- | --- |
| Home / Today | Kế hoạch hôm nay, nước uống, chuỗi tập, tiến độ tuần, nhóm bài tập; nút gói trên cùng |
| Workouts | Khám phá nhóm tập, Home/Gym, thư viện bài tập và buổi tập |
| Progress | Số buổi đã tập, chỉ số cơ thể, chuỗi, thành tích và biểu đồ |
| Me | Dữ liệu cơ thể/dinh dưỡng, mục tiêu, thông báo và hồ sơ/cài đặt |

Trên cùng luôn có nút gói, chuông thông báo, đổi ngôn ngữ, đổi sáng/tối và biểu tượng tài khoản. Khi đăng nhập, nút gói hiển thị gói/credit cá nhân; khi chưa đăng nhập, đây là nút xem/mua gói. Bấm để mở `/billing` toàn màn hình. Trong lúc tập, giao diện ưu tiên video và điều khiển buổi tập.

## 5. Điền thông tin để tạo kế hoạch

Tài khoản mới hoặc chưa hoàn tất thông tin sẽ vào phần giới thiệu và bảng câu hỏi ngay sau đăng nhập. Tài khoản cũ đã hoàn tất onboarding không phải làm lại. Home trước đăng nhập vẫn xem công khai với đầy đủ bố cục và thẻ như Home sau đăng nhập.

Người dùng khai báo mục tiêu, kinh nghiệm, nơi tập Home/Gym, thiết bị, số ngày mỗi tuần, thời gian mỗi buổi, chiều cao/cân nặng, thông tin cơ thể và các câu hỏi sàng lọc sức khỏe. Các bước cụ thể phụ thuộc câu trả lời và cấu hình Home/Gym.

- Chọn câu trả lời rồi bấm tiếp tục theo từng bước.
- Kiểm tra thông tin trước khi xác nhận lưu.
- Sau lưu thành công, app tiếp tục đến mục đã chọn trước đăng nhập; nếu chọn Plan thì mở **My Plan**.
- Sửa lại thông tin qua **Me → Hồ sơ/Cài đặt** và phần xem lại thông tin kế hoạch.

Kế hoạch sử dụng dữ liệu đã khai báo, nơi tập được CMS cho phép, bài tập đang được xuất bản và quyền lợi của gói. Tính năng AI chỉ hoạt động khi có kết nối và đủ quyền/credit; app không coi kết quả giả là phản hồi AI thật.

## 6. Home sau đăng nhập

| Bấm vào đâu | Kết quả |
| --- | --- |
| Thẻ kế hoạch lớn / My Plan | Xem kế hoạch, ngày hiện tại và danh sách bài |
| Lời nhắc phía trên | Đi đến mục liên quan, chẳng hạn buổi đang tập, nước, Coach hoặc gói |
| Thẻ nước | Mở trang theo dõi nước |
| Nút `+250` trên thẻ nước | Ghi thêm 250 ml |
| Thẻ chuỗi tập | Mở Progress |
| Thẻ tiến độ tuần | Mở kế hoạch |
| Nhóm bài tập dành cho bạn | Xem giới thiệu và bắt đầu buổi phù hợp |
| Xem tất cả | Mở Workouts |
| Nút gói trên cùng | Mở `/billing` |

Home công khai giữ các thẻ nước, chuỗi và lịch/tiến độ tuần; chưa có dữ liệu cá nhân thì hiện “—”. Tài khoản mới đăng nhập sẽ làm onboarding trước; sau đó Home hiển thị số liệu theo dữ liệu đã lưu. Bố cục và design system được giữ nguyên, chỉ rút gọn câu chữ.

Banner có lớp bóng lướt nhẹ khi vào màn hình và khi chạm. Thẻ, nút và tab phản hồi ngắn khi thao tác; không chạy hiệu ứng bóng liên tục. Bật giảm chuyển động trong cài đặt thiết bị sẽ tắt các chuyển động này.

## 7. My Plan và quy tắc mở ngày tập

- Mở từ thẻ kế hoạch trên Home.
- Xem chương trình, tuần/ngày hiện tại, bài tập, số set và nội dung từng ngày.
- Ngày được mở có nút bắt đầu. Các ngày chưa đủ điều kiện vẫn bị khóa theo tiến độ; đăng nhập demo không bỏ quy tắc này.
- Buổi đang tập có thể tiếp tục thay vì tạo buổi trùng.
- Các điều chỉnh bài, mức tập và các lựa chọn nâng cao phụ thuộc gói và dữ liệu chương trình.
- Nghỉ/phục hồi là một phần của kế hoạch, không buộc người dùng tập nặng mỗi ngày để giữ chuỗi.

Lịch và chuỗi dùng múi giờ sản phẩm Asia/Yangon, hoặc tùy chọn tài khoản khi tính năng đó cho phép. Việc chuyển ngày dựa vào quy tắc server, không chỉ dựa vào nút trên giao diện.

## 8. Bắt đầu và điều khiển buổi tập

1. Chọn ngày hoặc nhóm bài → xem phần giới thiệu.
2. Bấm bắt đầu để vào trình tập.
3. Bấm **Tap to begin** để thực sự phát và chạy buổi tập.

| Điều khiển | Công dụng |
| --- | --- |
| Video ở giữa | Quan sát toàn thân và động tác mẫu |
| Đếm nhỏ phía trên | Theo dõi thời gian/trạng thái set hiện tại |
| Thanh tiến độ phía trên | Biết vị trí trong chuỗi bài của buổi |
| Nút Next/hoàn tất set có phần hồng chạy | Chuyển bước hoặc xác nhận set tùy kiểu bài |
| Tạm dừng / tiếp tục | Dừng và chạy tiếp bộ đếm |
| Nhạc/âm thanh | Điều khiển phần nghe theo các nút trình tập hỗ trợ |
| Số reps / mức tạ ở bài Gym | Xem và chỉnh thông số set khi có hỗ trợ |
| Thoát | Kết thúc hoặc rời buổi theo lựa chọn xác nhận |

Thời gian không cố định cho mọi set: phụ thuộc bài theo thời gian hay theo reps, cấu hình liều tập, cường độ và khoảng nghỉ. Bài theo reps cần xác nhận hoàn tất; thời gian ước tính không đồng nghĩa đã hoàn thành động tác. Nhạc được giữ nhỏ qua giai đoạn giới thiệu/chờ và các khoảng giữa lời hướng dẫn.

Sau buổi tập, app ghi tiến độ theo dữ liệu hoàn thành, hiển thị kết quả và có thể hỏi cảm nhận, độ khó, kỹ thuật hoặc khó chịu. Không tự đánh giá y khoa hay khuyến khích tiếp tục tập khi đau.

## 9. Workouts và thư viện

- Vào tab **Workouts** để xem nhóm bài, chương trình và thư viện.
- Chọn Home/Gym nếu CMS đang bật cả hai; nếu chỉ bật một, app dùng chế độ đó.
- Dùng tìm kiếm và các bộ lọc đang hiển thị để tìm bài theo nhu cầu.
- Bấm một bài để xem video, hướng dẫn, cơ tác động, dụng cụ và các thông tin kỹ thuật có sẵn.
- Bấm nhóm buổi tập để xem giới thiệu, mức tập/thời lượng và bắt đầu.
- Những lựa chọn có nhãn Premium có thể mở trang gói khi tài khoản chưa có quyền.
- Tự tạo buổi tập, thay đổi bài/mức tập và thư viện đầy đủ phụ thuộc quyền lợi gói; không phải mọi tài khoản đều được mở toàn bộ.

Nội dung mới dùng video/bài đang được xuất bản và phù hợp nơi tập. Các buổi/lịch sử đã lưu không bị xóa chỉ vì quản trị viên ẩn một nội dung.

### Kế hoạch đã lưu và buổi tập tự tạo

Trong **Workouts → My Plans/Kế hoạch của tôi**, bấm tên kế hoạch để mở các ngày; bấm **Start** ở ngày muốn tập. Nút tạo mới mở biểu mẫu tên kế hoạch, mục tiêu, số tuần, ngày trong tuần, bài tập, số set, reps và thời gian nghỉ. Chọn đủ bài/ngày rồi lưu; kế hoạch vừa lưu xuất hiện lại trong danh sách.

Luồng buổi tập tự tạo có các chế độ tương ứng khi giao diện và gói cho phép: **Free Workout** để chủ động ghi set/reps/tạ, và **Follow Along** để đi theo chuỗi bài có thời gian/nghỉ. Trong buổi có thể có thao tác đổi/thêm/bỏ qua bài tùy chế độ; app vẫn ghi phần công việc thực tế đã hoàn tất. Các lựa chọn này không dùng để mở khóa trước ngày của chương trình My Plan.

## 10. Progress, thành tích và mục tiêu

Vào **Progress** để xem số buổi tập, cân nặng, BMI khi đủ dữ liệu, chuỗi và các thành tích. Bấm **Biểu đồ** để xem tiến độ chi tiết khi gói cho phép.

Vào **Me → Mục tiêu** để xem bảng duy trì thói quen: tập luyện, nước, ghi bữa ăn và ảnh bữa ăn. Các ô lịch và mốc thể hiện dữ liệu thực đã ghi. Đạt mốc có thể có hiệu ứng/thành tích theo quy tắc ứng dụng.

Phần giải thưởng/quyền lợi chỉ thể hiện cấu hình chương trình đang có. Không đồng nghĩa ứng dụng đã kết nối trả thưởng hay thanh toán của Mytel.

Trong phần duy trì thói quen của Progress có XP/cấp độ, chuỗi dài nhất, mục tiêu tuần, khiên bảo vệ và lối vào thành tích. Bấm biểu tượng cài đặt của phần này để chỉnh nhịp tập, các ngày tập và số ngày phục hồi trong phạm vi biểu mẫu. Nghỉ có kế hoạch được xử lý theo quy tắc chuỗi, không phải tập bù nặng để giữ thành tích.

## 11. Nước, dinh dưỡng và dữ liệu cơ thể

- Từ Home bấm thẻ nước; hoặc vào **Me → Dữ liệu cơ thể/dinh dưỡng** rồi chọn tab nước/thức ăn.
- Nước: xem lượng đã uống, mục tiêu và lịch sử gần đây; chọn lượng để ghi thêm. Có thao tác hoàn tác mục vừa ghi khi giao diện cho phép.
- Thức ăn: xem/ghi các mục dinh dưỡng theo biểu mẫu đang có. Tính năng đọc ảnh món ăn và phân tích nội dung bằng AI yêu cầu kết nối AI, quyền gói và credit.
- Theo dõi cơ thể: thông tin cân nặng, chiều cao và các số đo có liên quan được dùng để thể hiện tiến độ/mục tiêu. Cập nhật qua hồ sơ hoặc biểu mẫu theo dõi đang hiển thị.

Mục tiêu dinh dưỡng/nước là thông tin hỗ trợ thói quen, không phải chẩn đoán hoặc chỉ định điều trị.

Trong phần dinh dưỡng còn có bảng năng lượng và mục hướng dẫn có thể mở rộng để xem gợi ý protein/nước, khẩu phần, thời điểm ăn và nguồn tham khảo. Những mục cần số đo sẽ yêu cầu có dữ liệu cơ thể trước khi tính. Đóng/mở mục hướng dẫn giúp màn hình chính gọn hơn.

## 12. Coach và các tính năng AI

Mở Coach từ lối vào Coach trên Home/lời nhắc phù hợp. Các nhóm tính năng có thể dùng AI gồm trò chuyện Coach, cập nhật kế hoạch tuần, đánh giá tuần, đọc ảnh món ăn, ghi món ăn hoặc set bằng chữ và gợi ý buổi tập tự do.

- Mỗi hành động có chi phí credit riêng do CMS cấu hình.
- Có đủ credit vẫn cần đúng quyền lợi của gói nếu tính năng đó bị giới hạn.
- Không có kết nối AI sẽ báo chưa khả dụng/lỗi phù hợp; không tạo câu trả lời giả.
- Thiếu credit chặn hành động AI. Không có công tắc mở miễn phí tất cả.
- Các đề xuất có ghi dữ liệu quan trọng cần được người dùng xem và xác nhận theo luồng của tính năng.

Việc đăng nhập bằng SĐT demo chỉ tạo phiên tài khoản, không tự cấp gói trả phí hay bỏ qua giới hạn credit.

## 13. Trang gói và mua thêm credit

Mở bằng biểu tượng gói/credit trên cùng hoặc vào thẳng `/billing`.

1. So sánh gói và quyền lợi.
2. Bấm gói muốn chọn; bấm lại để bỏ chọn.
3. Chọn thêm credit nếu cần; bấm lại gói credit để bỏ chọn.
4. Có thể chọn **chỉ gói**, **chỉ credit** hoặc **cả hai**.
5. Nút tiếp tục hiển thị tổng giá của lựa chọn; màn xác nhận liệt kê từng mục.
6. Chưa đăng nhập sẽ được dẫn vào đăng nhập trước khi tiếp tục; lựa chọn được giữ lại.

Gói thuê bao quyết định thời hạn, quyền tính năng và credit đi kèm. Credit mua thêm bổ sung số dư, không tự mở mọi quyền Premium. Giá/quyền lợi lấy từ CMS, không cố định theo tài liệu này.

Trong POC chỉ có **mua thử**, không thu tiền thật; chỉ thực hiện được khi quản trị viên bật mua thử. Thanh toán thuê bao thật, tự gia hạn phía nhà mạng và thưởng Daily Quest cần API/callback Mytel riêng. Đăng nhập thành công không chứng minh đã thanh toán.

## 14. Profile, thông báo và cài đặt

- Bấm avatar phía trên, hoặc **Me → Hồ sơ/Cài đặt** để chỉnh hồ sơ, thiết bị, ngày tập và xem lại phần khai báo kế hoạch.
- Bấm chuông hoặc **Me → Thông báo** để mở hộp thông báo.
- Bấm nút ngôn ngữ để đổi Myanmar/Anh.
- Bấm biểu tượng sáng/tối để đổi giao diện.
- Các tùy chọn giảm dữ liệu và chia sẻ thống kê sử dụng nằm trong hồ sơ khi hiển thị.
- Bấm đăng xuất trong hồ sơ để kết thúc phiên; Home và giá vẫn xem được.

Trong hộp thông báo có thể bấm **Đánh dấu đã đọc tất cả**, chọn nhóm thông báo muốn nhận, giờ nhắc và khoảng giờ yên lặng rồi lưu. Push trên trình duyệt cần bật nhận thông báo, trình duyệt hỗ trợ và cấp quyền; có nút bật/tắt/hủy nhận. Thông báo trong app và push là hai cách hiển thị khác nhau, không phải SMS OTP.

## 15. Đăng nhập CMS và đổi ngôn ngữ

1. Mở `https://fitness.aibinhdan.vn/admin`.
2. Chọn tiếng Việt, English hoặc Myanmar ở bộ chọn ngôn ngữ.
3. Nhập tài khoản quản trị do chủ hệ thống cấp; không dùng số điện thoại demo để vào CMS.
4. Sau đăng nhập, chọn một trong bảy tab quản trị.

Ngôn ngữ CMS được lưu riêng, không đổi ngôn ngữ app của người dùng. Đổi ngôn ngữ chỉ dịch giao diện; tên/nội dung đang nhập vẫn giữ nguyên. Nội dung có trường Anh/Myanmar cần điền riêng. Bản dịch Myanmar vẫn cần người thông thạo kiểm duyệt.

## 16. CMS — Kho video

| Thao tác | Cách dùng và tác động |
| --- | --- |
| Tìm/lọc | Tìm bản ghi và lọc Đã xuất bản, Bản nháp, Đã ẩn |
| Thêm video | Chọn bài tập, nhập thông tin, chọn/tải video và ảnh theo các trường trong form |
| Xem/chỉnh sửa | Mở thẻ video để sửa nội dung, liên kết bài và trạng thái |
| Lưu/xuất bản | Bản xuất bản hợp lệ được dùng cho nội dung tập mới |
| Đã ẩn | Tạm ngừng dùng cho nội dung mới, giữ bản ghi để quản lý |
| Xóa vĩnh viễn | Xóa video/tệp tương ứng sau xác nhận; nên dùng ẩn nếu chỉ tạm ngừng |
| Thêm/sửa bài tập | Chỉnh tên, Home/Gym, nhóm cơ, thiết bị và metadata mà form cung cấp |
| Quản lý PT | Thêm/sửa/ẩn/khôi phục thông tin PT và liên kết video |

PT ở đây là metadata của kho nội dung, chưa phải một dịch vụ đặt lịch PT riêng. Chỉ tải tài sản có quyền sử dụng phù hợp. Kiểm tra video sau lưu và mở app để xác nhận hiển thị.

## 17. CMS — Home / Gym

Chọn tab **Home / Gym**, bật chế độ muốn cung cấp rồi bấm **Lưu cấu hình**.

- Bật Home: ứng dụng cung cấp luồng/bài tập tại nhà.
- Bật Gym: cung cấp luồng/bài tập phòng gym.
- Bật cả hai: cho phép chọn cả hai theo giao diện.
- Phải giữ ít nhất một chế độ.

App áp dụng khi tải/mở lại dữ liệu. Cấu hình tác động cả lựa chọn trên giao diện và các kiểm tra nội dung nơi tập phía server; không chỉ ẩn một nút.

## 18. CMS — Gói & tính năng

Trong tab này có thể:

- Thêm/sửa gói: mã, loại, tên Anh/Myanmar, mô tả, giá, đơn vị tiền, số ngày, credit và các trường quyền lợi.
- Chỉnh số bài trong kế hoạch cơ bản nếu gói hỗ trợ giới hạn đó.
- Chọn quyền tính năng cho từng gói; gói thuê bao còn có quy tắc kế thừa từ gói cơ bản và các bậc đứng trước. Xem phần quyền kế thừa trên form.
- Đổi thứ tự, nhãn đề xuất và trạng thái hiển thị.
- Ẩn gói không bán nữa; gói đang có người dùng có thể không xóa được.
- Chọn tính năng cần giới hạn theo gói.
- Chỉnh chi phí credit của từng hành động AI.
- Bật/tắt **Mua thử** cho POC.

Bấm nút lưu trong đúng form/phần đang chỉnh. Mở lại bản ghi và `/billing` để kiểm tra giá/quyền lợi. Giá mới dùng cho lựa chọn hiện tại; không tự viết lại lịch sử giao dịch đã ghi. Không có chế độ “mở miễn phí tất cả”; AI vẫn tuân thủ chi phí và số dư.

### Giải thưởng tháng và bảng xếp hạng

Cũng trong tab **Gói & tính năng**, mở phần **Giải thưởng tháng** để bật/tắt hiển thị chương trình, đặt các mức giải/đơn vị tiền và điểm cho các hoạt động mà form cung cấp. Bấm **Lưu giải thưởng** để áp dụng. Phần **Bảng xếp hạng** có bộ chọn tháng để tra danh sách tài khoản, XP, buổi tập, ngày đủ nước, chuỗi và giải dự kiến.

Đây là bảng tính/xếp hạng cho chương trình thuê bao theo cấu hình, không phải lệnh chuyển tiền. Việc duyệt và chi giải do chủ chương trình thực hiện; chỉ bật khi đã chốt thể lệ và ngân sách với đối tác. Điểm/giải không tự thay thế gói hay số dư credit AI.

## 19. CMS — Lịch sử mua

- Tìm theo thông tin tài khoản, mã gói hoặc mã giao dịch mà form hỗ trợ; lọc trạng thái.
- Xem thời gian, gói, kỳ hạn, giá, credit, kênh và ghi chú của từng lần mua/cấp.
- Bấm **Thu hồi** ở giao dịch phù hợp, đọc thông tin và nhập lý do trước khi xác nhận.
- Thu hồi lấy lại quyền lợi/ngày/credit tương ứng theo quy tắc; credit đã tiêu không luôn thu lại đủ.
- Không tự hoàn tiền nhà mạng. Nếu đã có tiền thật trong tương lai, việc hoàn tiền phải được xử lý qua Mytel.

Nhật ký giao dịch được giữ riêng theo thiết kế để phục vụ tra soát, kể cả khi một tài khoản bị xóa.

## 20. CMS — AI

Tab **AI** quản lý kết nối máy chủ AI, model chính, model ảnh, API key và các cấu hình/prompt mà form đang cung cấp.

- Nhập cấu hình phù hợp rồi lưu.
- API key được che, không dùng làm dữ liệu gửi vào tài liệu hoặc chụp ảnh chia sẻ.
- Đọc mô tả phạm vi và các giới hạn của trường trước khi thay đổi prompt.
- Nút kiểm tra kết nối có thể gọi dịch vụ AI thật khi đã có cấu hình; chỉ dùng khi được phép sử dụng tài khoản dịch vụ đó.
- Cấu hình AI không tự mở quyền gói hoặc cấp thêm credit cho tài khoản.

## 21. CMS — Thống kê

Chọn tab **Thống kê**, đổi khoảng 7/30/90 ngày theo các nút, xem tổng quan, mức sử dụng, tập luyện, phản hồi và các biểu đồ có dữ liệu. Bấm **CSV** để xuất dữ liệu trong phạm vi được hỗ trợ.

Số liệu trống có nghĩa chưa có dữ liệu phù hợp hoặc người dùng không chia sẻ thống kê; không được hiểu thành các con số minh họa. Danh sách/biểu đồ phụ thuộc khoảng thời gian đã chọn.

## 22. CMS — Tài khoản

- Xem và tìm tài khoản theo trường tìm kiếm.
- Mở phần **gói/credit** của một tài khoản để xem trạng thái gói, hạn dùng, số dư và lịch sử ví.
- Ghi nhận/cấp gói, cộng hoặc điều chỉnh credit/ngày theo các thao tác đang có; nhập mã giao dịch và lý do khi form yêu cầu.
- Mã giao dịch được dùng để tránh cộng lặp cùng một lần.
- Phân quyền quản trị cho tài khoản qua phần quyền quản trị được cung cấp. Quyền CMS và phiên app là hai luồng khác nhau.
- Xóa tài khoản phải đọc hộp xác nhận; đây là thao tác khác với đăng xuất hoặc thu hồi một giao dịch.

Các tài khoản SĐT trong bản này có tên bắt đầu bằng **Demo**. Đó là dữ liệu chạy thử, không phải bằng chứng về thuê bao đã được Mytel xác minh.

## 23. Cách kiểm tra CMS đã tác động tới app

| Thay đổi trong CMS | Kiểm tra ở app |
| --- | --- |
| Sửa giá/tên gói | Mở lại Home và `/billing`, xem thẻ giá và tổng lựa chọn |
| Sửa quyền gói/chi phí AI | Đăng nhập tài khoản có gói tương ứng, mở tính năng liên quan |
| Bật/tắt Home/Gym | Tải lại app, mở Workouts/Plan và kiểm tra chế độ |
| Xuất bản/ẩn video | Xem thư viện và nội dung buổi mới phù hợp |
| Cấp gói/credit | Mở lại phần gói/credit của đúng tài khoản |
| Thu hồi giao dịch | Xem lại ví, kỳ hạn và lịch sử mua |
| Đổi cấu hình AI | Xem trạng thái kết nối; chỉ gọi thử khi đã được phép |

Nếu báo không lưu được: giữ nội dung đang sửa, đọc lỗi, kiểm tra các trường bắt buộc và phiên quản trị rồi thử lại. Không coi form đang hiện là đã lưu; chỉ coi thành công khi server xác nhận và mở lại vẫn còn giá trị mới.

## 24. Phạm vi đang chạy thử

- Đăng nhập SĐT/OTP hiện là demo, không gửi SMS.
- Chưa có SSO MyID, OTP thật, thanh toán thật hay xác nhận thưởng Daily Quest.
- AI cần cấu hình dịch vụ thực, quyền gói và credit; không phải lúc nào cũng sẵn sàng.
- Luồng khóa ngày tập, chủ sở hữu dữ liệu, quyền gói và trừ credit vẫn áp dụng với tài khoản demo.
- Không cần thay lại các màn sản phẩm khi nối Mytel: thay phần xác thực/thanh toán tại các điểm tích hợp, giữ các kiểm tra server.
