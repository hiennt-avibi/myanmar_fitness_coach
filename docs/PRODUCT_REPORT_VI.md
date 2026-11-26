# BÁO CÁO GIỚI THIỆU SẢN PHẨM MINGALAR FIT

**Tài liệu giới thiệu sản phẩm và sơ đồ luồng — bản ngày 26/11/2026**

## 1. Tóm tắt sản phẩm

**Mingalar Fit** là ứng dụng huấn luyện thể chất trực tuyến dành cho người dùng Myanmar, hoạt động trên trình duyệt máy tính và điện thoại. Ứng dụng lấy tiếng Myanmar Unicode làm ngôn ngữ mặc định, có tiếng Anh để chuyển đổi và dự phòng.

Sản phẩm giúp người chưa biết bắt đầu tập thế nào có thể khai báo mục tiêu, kinh nghiệm, điều kiện tập và giới hạn sức khỏe; nhận lịch tập cá nhân hóa; tập theo hướng dẫn video/đồng hồ; rồi theo dõi lịch sử và tiến độ. Người dùng cũng có thể chọn bài tập nhanh, tự ghép buổi tập, ghi nhận lượng nước và thông tin dinh dưỡng.

Phiên bản hiện tại là POC miễn phí: không quảng cáo, không gói Premium, không thanh toán hay khóa tính năng. Đây là ứng dụng web responsive, chưa phải ứng dụng native iOS/Android.

## 2. Người dùng mục tiêu và giá trị

- Người mới tập tại nhà hoặc phòng gym, cần lộ trình dễ bắt đầu và hướng dẫn trực quan.
- Người đã tập muốn có lịch theo mục tiêu, nhóm cơ, thời lượng và thiết bị sẵn có.
- Người muốn ghi lại hoạt động, nước uống, dữ liệu cơ thể và xem tiến độ theo thời gian.

Giá trị chính là đưa người dùng từ bước “không biết tập gì” đến một buổi tập có thể bắt đầu ngay, đồng thời lưu lại kết quả để họ tiếp tục theo dõi. Sản phẩm ưu tiên hướng dẫn rõ ràng, bài tập phù hợp bối cảnh nhà/gym, ngày nghỉ và hồi phục, cùng cách khích lệ không phán xét.

## 3. Các chức năng sản phẩm

### 3.1 Tạo hồ sơ và cá nhân hóa

Sau khi đăng ký/đăng nhập, người dùng hoàn thành quy trình hỏi nhanh. Các mục thay đổi theo lựa chọn nhà hoặc gym, gồm: tuổi, chiều cao/cân nặng, giới tính, mục tiêu, kinh nghiệm, mức hoạt động, địa điểm tập, thiết bị, số ngày và thời lượng mỗi tuần, sàng lọc sức khỏe, vùng muốn tập trung và một số lựa chọn hình thể.

Hồ sơ này được dùng để lựa chọn bài tập, lịch tuần, độ khó và cách trình bày buổi tập. Câu trả lời sức khỏe được dùng cho quy tắc thận trọng; ứng dụng không chẩn đoán bệnh và không thay thế tư vấn chuyên môn.

### 3.2 Lịch tập và hướng dẫn tập

- Tạo lịch theo mục tiêu, kinh nghiệm, thời lượng, địa điểm và thiết bị.
- Hỗ trợ buổi tập tại nhà và phòng gym; có bài tập video và hướng dẫn một số máy gym.
- Hiển thị lịch tuần, nhóm cơ, số hiệp/lần hoặc thời gian cho từng bài.
- Trình phát hướng dẫn từng bước với video, bộ đếm, thời gian nghỉ và điều khiển tiếp tục/bỏ qua.
- Có buổi tập nhanh và chế độ tự chọn/ghép bài từ thư viện.
- Sau buổi tập, lưu kết quả và cảm nhận để hỗ trợ theo dõi, điều chỉnh đề xuất sau này.

### 3.3 Theo dõi sức khỏe và động lực

- Ghi nhận nước uống và xem mục tiêu nước theo hồ sơ.
- Khu vực dinh dưỡng/thực phẩm cho nhật ký và thông tin dinh dưỡng; một số khả năng phụ thuộc cấu hình AI.
- Theo dõi lịch sử tập, số buổi, chỉ số cơ thể và biểu đồ tiến độ.
- Mục tiêu, chuỗi hoạt động, điểm thưởng/huy hiệu và hộp thư tạo động lực.
- Thông báo web là tính năng tùy chọn theo cấu hình và quyền của người dùng.

### 3.4 Trợ lý AI tùy cấu hình

Hệ thống có adapter phía máy chủ cho AI Coach và việc tạo/đề xuất kế hoạch. Khi được cấu hình và dịch vụ hoạt động, trợ lý có thể hỗ trợ trên dữ liệu của chính người dùng thông qua các thao tác đã giới hạn. Các thay đổi quan trọng cần có sự chấp thuận của người dùng. Khi gateway chưa sẵn sàng, ứng dụng cần hiển thị trạng thái không khả dụng hoặc dùng quy tắc kế hoạch; không giả lập câu trả lời AI.

## 4. TOPO LUỒNG NGƯỜI DÙNG

Sơ đồ dưới đây mô tả luồng sản phẩm chính; người dùng có thể quay lại các khu vực theo dõi, khám phá hoặc hồ sơ bất kỳ lúc nào.

```text
┌──────────────────────────┐
│ Người dùng mở Mingalar Fit│
│ web trên mobile / laptop  │
└────────────┬─────────────┘
             ▼
┌──────────────────────────┐
│ Đăng ký / đăng nhập       │
│ email; Google tùy cấu hình│
└────────────┬─────────────┘
             ▼
┌──────────────────────────┐
│ Chào mừng + hỏi nhanh     │
│ hồ sơ, mục tiêu, sức khỏe,│
│ nhà/gym, lịch và thời gian│
└────────────┬─────────────┘
             ▼
┌──────────────────────────┐
│ Tạo lộ trình cá nhân      │
│ quy tắc sản phẩm + AI     │
│ nếu gateway khả dụng      │
└────────────┬─────────────┘
             ▼
┌────────────────────────────────────────────┐
│ TRANG CHỦ — hôm nay                         │
│ buổi tập · gợi ý nhóm cơ · nước · chuỗi     │
└───────┬──────────────────────┬──────────────┘
        │                      │
        ▼                      ▼
┌──────────────────┐   ┌─────────────────────┐
│ Lịch tập          │   │ Khám phá / tập nhanh│
│ xem ngày và bài   │   │ thư viện video, gym │
└────────┬─────────┘   │ chọn bài, tự ghép   │
         │             └──────────┬──────────┘
         └─────────────┬──────────┘
                       ▼
             ┌────────────────────┐
             │ Xem phần giới thiệu│
             │ rồi bắt đầu buổi   │
             └─────────┬──────────┘
                       ▼
             ┌────────────────────┐
             │ Trình tập có hướng │
             │ dẫn video/đồng hồ, │
             │ nghỉ và điều khiển │
             └─────────┬──────────┘
                       ▼
             ┌────────────────────┐
             │ Hoàn thành + phản  │
             │ hồi cảm nhận       │
             └─────────┬──────────┘
                       ▼
             ┌────────────────────┐
             │ Lưu lịch sử, tiến  │
             │ độ và động lực     │
             └─────────┬──────────┘
                       │
                       └──────► quay lại Trang chủ / lịch tiếp theo

Nhánh theo dõi có thể mở bất cứ lúc nào:
  Tôi → tiến độ / mục tiêu / dữ liệu cơ thể / nước và dinh dưỡng /
        hộp thư / cài đặt ngôn ngữ và hồ sơ

Nhánh hỗ trợ tùy cấu hình:
  AI Coach hoặc kế hoạch AI → gateway phía máy chủ → phản hồi/trợ giúp
```

## 5. TOPO KIẾN TRÚC HỆ THỐNG

```text
┌──────────────────────────────────────────────┐
│ Người dùng                                    │
│ Trình duyệt mobile hoặc laptop                │
└──────────────────────┬───────────────────────┘
                       │ HTTPS
                       ▼
┌──────────────────────────────────────────────┐
│ fitness.aibinhdan.vn                          │
│ Next.js: giao diện web + API trong cùng app   │
│ Better Auth: phiên đăng nhập                  │
└────────────┬───────────────────┬──────────────┘
             │                   │
             │ Prisma            ├────────► AI/LLM gateway
             ▼                   ├────────► TTS gateway
┌─────────────────────────┐      └────────► Google OAuth
│ SQLite trên máy chủ     │
│ hồ sơ, lịch tập, log và │
│ dữ liệu ứng dụng        │
└─────────────────────────┘

┌─────────────────────────┐       HTTPS gọi endpoint được bảo vệ
│ Scheduler thông báo     │ ──────────────────────────────────────► Next.js API
│ không gắn trực tiếp DB  │
└─────────────────────────┘
```

Ứng dụng web và API dùng chung một backend Next.js. Dữ liệu được truy cập qua server và Prisma; tài khoản chỉ được thao tác dữ liệu thuộc quyền của mình. Dịch vụ scheduler chạy riêng cho chu kỳ thông báo nhưng không gắn trực tiếp vào SQLite; nó gọi endpoint được bảo vệ của ứng dụng web. Thiết kế hiện tại giữ một web container ghi SQLite để tránh nhiều tiến trình ghi đồng thời.

## 6. Cấu hình và tích hợp

Kiểm tra tên biến và trạng thái có/không trong `.env` local, không đưa giá trị bí mật vào báo cáo:

| Thành phần | Trạng thái cấu hình local | Ghi chú |
|---|---|---|
| AI/LLM | Có các trường cấu hình gateway/model/key | Không đồng nghĩa đã xác nhận gateway hoạt động trên production. |
| Google OAuth | Có trường Client ID/Secret | Đăng nhập Google phụ thuộc cấu hình OAuth và URL callback production. |
| TTS tiếng Myanmar | Có các trường gateway/model/key/voice | Khả năng phát giọng thực tế cần kiểm tra trên môi trường đang chạy. |
| TTS tiếng Anh | Có các trường gateway/model/key/voice | Có thể có phương án giọng đọc từ trình duyệt khi TTS ngoài không sẵn sàng. |
| URL Auth và database local | Không khai báo trong `.env` local được rà soát | Giá trị runtime được cấp riêng theo môi trường; không lấy file local làm nguồn xác nhận cấu hình server. |

`.env` là cấu hình riêng tư. Không chèn API key, mật khẩu, token, URL có thông tin xác thực hoặc nội dung đầy đủ của file này vào tài liệu Google Docs. Báo cáo này chỉ ghi nhận trạng thái có cấu hình ở mức tên tích hợp; chưa xác minh trực tiếp từng nhà cung cấp ở production trong lần lập tài liệu.

## 7. Phạm vi, giới hạn và trạng thái

- Sản phẩm hiện là POC web responsive dành cho Myanmar, không phải ứng dụng mobile native.
- Các tính năng AI, OAuth, TTS và push phụ thuộc cấu hình và khả dụng của dịch vụ tương ứng.
- Nội dung tiếng Myanmar hiện vẫn cần fluent speaker rà soát trước khi xem là bản dịch đã được duyệt.
- Sản phẩm không chẩn đoán y tế và không đảm bảo kết quả giảm/tăng cân.
- Kiến trúc hiện tại dùng SQLite và một web writer; cần đánh giá lại database/infrastructure trước khi mở rộng nhiều instance.
- Repo ghi nhận Myanmar là môi trường triển khai sản phẩm. Tài liệu này được tổng hợp từ source/config và handover trong repo; không phải báo cáo kiểm tra live production trong ngày lập tài liệu.
- `docs/PRODUCT_FLOW_VI.md` là tài liệu ý tưởng/luồng đã ghi chú cả phần “đã có” và “cần làm thêm”; khi báo cáo trạng thái hiện tại, ưu tiên các chức năng đối chiếu được trong source thay vì coi toàn bộ đề xuất trong tài liệu đó là đã phát hành.

## 8. Lời giới thiệu ngắn dùng khi trình bày

> Mingalar Fit là ứng dụng huấn luyện thể chất trực tuyến dành cho người dùng Myanmar, hỗ trợ tiếng Myanmar và tiếng Anh. Người dùng tạo hồ sơ tập luyện, nhận kế hoạch phù hợp với mục tiêu, kinh nghiệm và điều kiện tập tại nhà hoặc phòng gym, sau đó tập theo hướng dẫn video và theo dõi tiến độ, lượng nước cùng lịch sử hoạt động. AI Coach, đăng nhập Google và giọng đọc là các tích hợp tùy cấu hình; phiên bản POC hiện cung cấp tính năng miễn phí cho mọi tài khoản.

## 9. Tài liệu tham chiếu nội bộ

- `myanmar-fitness-coach/README.md` — mô tả kỹ thuật tổng quan.
- `myanmar-fitness-coach/docs/DEPLOYMENT.md` và `docs/DOCKER_DEPLOYMENT.md` — các môi trường/kiến trúc triển khai đã ghi nhận.
- `myanmar-fitness-coach/src/features/fitness-app.tsx` — điều hướng và các màn hình chính.
- `myanmar-fitness-coach/src/features/onboarding/quick-onboarding.tsx` — các bước hỏi hồ sơ.
- `myanmar-fitness-coach/src/features/plan/plan-screen.tsx`, `guided-player.tsx` — lịch và trình tập.
- `myanmar-fitness-coach/src/features/discover/discover-view.tsx`, `training/training-hub.tsx` — khám phá, thư viện và tập nhanh.
- `myanmar-fitness-coach/src/server/agent.ts`, `ai-plan.ts` — adapter AI phía máy chủ.
- `myanmar-fitness-coach/.env.example` — tên biến mẫu; không phải cấu hình production.
