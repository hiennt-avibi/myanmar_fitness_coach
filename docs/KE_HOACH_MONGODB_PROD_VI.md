# Kế hoạch MongoDB production và SQLite UAT

Ngày: 02/12/2026. Trạng thái: kế hoạch, chưa chuyển database hay traffic. Chủ sản phẩm yêu cầu bản SQLite hiện tại làm UAT, nhánh riêng chuẩn bị MongoDB production theo hai bản nháp HA đã gửi. Không đồng nghĩa đã nghiệm thu production.

## 1. Phạm vi và môi trường

Giữ nguyên giao diện/DS, URL API và hành vi: Home công khai; các mục cá nhân yêu cầu đăng nhập; tài khoản mới onboarding ngay, tài khoản cũ không lặp; Home/Gym theo CMS; khóa ngày tập; quyền gói; credit luôn bị trừ khi dùng AI, hết số dư bị chặn; mua gói/credit độc lập và tổng tiền chung. Không thêm chức năng hay đổi nhà cung cấp AI/auth trong lần chuyển DB.

| Môi trường | Database | Triển khai |
| --- | --- | --- |
| UAT hiện tại | SQLite, một web ghi DB | Giữ nguyên bản đang chạy và dữ liệu; tách cấu hình/secret khỏi prod |
| Mongo thử nghiệm | Replica set dành riêng cho thử nghiệm | Worktree/CI độc lập, dữ liệu giả hoặc bản sao được cho phép; không kết nối DB thật của MyTel |
| Prod đích | Mongo replica set s1/s2/s3, database Fitness riêng | Fitness active s2, standby s1; edge VIP s1/s2 theo tài liệu HA |

Tên miền UAT và production cần chốt với DevOps: `fitness.aibinhdan.vn` hiện đang phục vụ bản SQLite. Chưa đổi DNS, cookie, deeplink hay tên miền tại bước lập kế hoạch. UAT và prod không dùng chung session secret, DB credentials, scheduler token hoặc cookie scope. Redis không nằm trong phạm vi chuyển DB Fitness.

## 2. Baseline và nhánh

- Nhánh hiện tại: `ui-v2-mytel-review`; release đang chạy được ghi nhận gần nhất `20261202T063830Z`.
- Commit toàn bộ thay đổi sản phẩm đã hoàn tất sau khi rà secrets; không commit `.env`, SQLite, backup, output hoặc evidence chứa dữ liệu riêng.
- Nhánh `migration/mongodb-prod` phải bắt đầu tại commit baseline này. Bản nhánh tạo trước commit chưa chứa các thay đổi chưa commit, không được dùng làm nguồn triển khai.
- Tạo worktree riêng cho triển khai Mongo sau baseline; không đổi provider/schema trong workspace UAT. Hotfix sau này cần đưa qua cả hai nhánh có review, tránh để sản phẩm phân kỳ.
- Mỗi image được đóng từ commit/tag cụ thể; không dùng một image có Prisma Client SQLite để chạy với Mongo URI. Không push/deploy prod trong bước commit baseline.

## 3. Những chỗ đã xác định cần đổi

| Đường dẫn | Công việc |
| --- | --- |
| `prisma/schema.prisma` | Provider Mongo, ánh xạ `_id`, quan hệ, unique/index và null/missing. `FitnessProfile.waterGoalMl` (`Int?`, ml/ngày) phải đi cùng: `null` hoặc thiếu field = công thức `waterTargetMl` (~35 ml/kg, +500 ml ngày có tập, kẹp 1500–5000). Không đổi `WaterLog`. Thêm `HomeCollection` (`slug` + `place` unique, `title` Json `{en,my}`, `imageUrl` và `focus` có thể thiếu) và `HomeCollectionItem` (`catalogVideoId` có thể thiếu). Thêm `CatalogGroup` (`slug` unique, `title` Json `{vi,en,my}`, `status` published|hidden). Slug không trùng nhóm hệ thống. Bài tập gắn bằng tag `group:<slug>`; thẻ lưu cùng giá trị ở `focus`. Nhóm ẩn không dùng cho bài mới. Yoga được seed sẵn. Bảng `HomeCollection` trống thì app đọc mảng thẻ tĩnh, không tự tạo dòng. `HomeCollection` và `HomeCollectionItem` vẫn là đường đọc của app, không xóa. `HomeSection` (`slug` + `place` unique, `title` Json `{en,my}`, ảnh Today riêng, `access` giữ nguyên), `HomeWorkout` (mọi bài seed là `auto`) và `HomeWorkoutItem` là nguồn kế tiếp. API đọc/ghi sections và workouts đã có. Workouts và Today của app đọc `HomeSection`. Tab CMS Thêm Component sửa nhóm, bài và video của các bảng này. Khoá Premium trong app giữ nguyên. `HomeCollection` và đường đọc cũ vẫn còn. Kiểm thử nằm ở `tests/home-sections.test.ts`. |
| `src/shared/lib/prisma.ts` | Kết nối, giới hạn pool/timeouts, đóng kết nối đúng; loại bỏ cấu hình SQLite nếu có |
| `src/server/auth.ts` | Adapter hiện ghi cứng sqlite; chứng minh adapter Mongo tương thích Better Auth đang khóa phiên bản |
| `src/server/{billing,gamification,intake,training,adaptation,notifications,admin-users,catalog}.ts` | Rà transaction, quan hệ, retry, owner isolation, thao tác xóa và chống trùng |
| `src/server/{backup,durability,purchase-log}.ts` | Bỏ phụ thuộc đường dẫn SQLite/VACUUM ở bản Mongo; backup DB và nhật ký dùng cơ chế phù hợp HA |
| `infrastructure/docker/compose.yaml`, Dockerfile và startup/CI scripts | Bỏ `DATABASE_URL=file:/data/fitness.db` ghi cứng; không chạy SQL migration khi startup Mongo; tách env/project/ports/storage UAT/prod |
| Tests và migration tools | Fixtures Mongo replica set thật, export/import/đối soát dữ liệu, kiểm thử lỗi và failover |

Định hướng ban đầu: giữ Prisma trong dòng v6 tương thích để giảm phạm vi; hiện repo khóa 6.10.1. Kiểm tra connector/auth bằng spike trước khi quyết định có nâng minor/patch. Không tự nâng major ORM hoặc viết lại toàn bộ tầng dữ liệu. Mongo không dùng Prisma Migrate SQL; tạo script quản lý index/backfill có phiên bản, chạy một lần qua CI, không `db push --accept-data-loss` vào prod.

Giữ ID chuỗi hiện có, ánh xạ `_id` nếu connector hỗ trợ, không ép mọi UUID/cuid/stable exercise ID thành ObjectId. Kiểm thử unique nullable (nhiều null/missing), quan hệ vòng/cascade, JSON, ngày giờ UTC, số tiền và số dư. Schema Mongo không có FK vật lý: phải có kiểm tra nhất quán và xóa owner-scoped thay thế tương đương.

## 4. Các giai đoạn và đầu ra nghiệm thu

1. **Baseline:** commit sạch, ghi tag/release và checksum; lập ma trận API/hành vi không đổi. PASS khi tái tạo được bản UAT từ commit.
2. **Spike Mongo:** replica set thử nghiệm; chứng minh đăng nhập/session, ID chuỗi, unique nullable, nested writes và transaction rollback hoạt động trên đúng bộ phiên bản. Nếu không tương thích, ghi phương án adapter trước khi mở rộng sửa code.
3. **Chuyển lớp lưu dữ liệu:** schema/client/auth/queries/backup/scripts; giữ response API và FE. Không giữ hai database đồng thời làm nguồn sự thật, không dual-write.
4. **Công cụ chuyển dữ liệu:** SQLite backup nhất quán chỉ đọc → export có manifest phiên bản/checksum → import vào database đích trống được chỉ định rõ. Resume có kiểm chứng, không nhân đôi bản ghi, không ghi đè prod tùy tiện. Chuẩn bị index/validators và phát hiện dữ liệu trùng trước khi mở traffic.
5. **Đối soát:** số lượng theo collection, ID/liên kết, nội dung CMS/video, Unicode, ngày giờ, hạn gói, ví và sổ giao dịch theo từng user. Không chỉ so tổng số dư toàn hệ thống. UAT demo không tự trở thành thuê bao MyID đã xác minh.
6. **Regression và đồng thời:** chạy lại toàn bộ test hiện có với fixture Mongo thích hợp, thêm kiểm thử đồng thời/timeout/election. Browser en/my, sáng/tối,320/390/1280; CMS vi/en/my; không đổi DS hay nội dung sản phẩm. Không gọi AI tính phí hoặc thu tiền thật.
7. **HA thử nghiệm:** cùng image s2/s1, DB và media dùng chung; readiness kiểm tra DB thay vì chỉ `/` 200. Scheduler giữ một active với lease/lock và job idempotency, không gắn volume DB. Chứng minh mất từng VM và quay lại không sinh hai scheduler ghi trùng.
8. **Hồ sơ sẵn sàng prod:** kết quả test, sizing đo thực tế, runbook import/rollback, backup/restore đã diễn tập, cấu hình secrets/network đã xác nhận. Chỉ sau đó mới lên lịch chuyển thật với người phụ trách hạ tầng.

## 5. Transaction và dữ liệu quan trọng

- Cấp gói, cộng/trừ ví và ghi lịch sử phải cùng thành công hoặc cùng hủy; retry không trừ/cộng thêm lần nữa.
- Unique transaction/reference và job/delivery keys phải có index thực trên Mongo; retry write-conflict/election có giới hạn, không lặp callback có tác dụng ngoài DB.
- Thử hai request tiêu credit cùng lúc khi số dư chỉ đủ một lần; không cho âm hoặc cấp quyền khi giao dịch chưa commit.
- Hoàn tất buổi/set/checkpoint/XP lặp không nhân đôi; không mở ngày tương lai ngoài quy tắc hiện tại.
- Đọc gói/ví cần tính nhất quán; không tự chuyển các truy vấn này sang secondary có thể trễ. Chốt write concern majority và chính sách timeout với DevOps.
- Xác minh owner từ session trên mọi record, không tin userId người gọi gửi lên; không để khóa distributed thay thế giao dịch/unique constraints.

## 6. HA theo bản nháp: điều kiện bắt buộc

- App URI chứa replica set, không directConnection vào s3; s3 chỉ ưu tiên primary, không cố định bất chấp election.
- s1/s2 phải đủ sức chạy cả MyTel + Fitness khi failover, đồng thời giữ toàn bộ bản sao Mongo và có thể trở thành primary. Xác minh lại CPU/RAM/disk/IOPS; các tỷ lệ disk trong bản nháp chưa đo lại.
- Media, TTS cache/tệp, purchase audit và cấu hình runtime không được phụ thuộc một ổ local duy nhất nếu ảnh hưởng chức năng. Không coi một NFS trên s3 là HA.
- Giữ media ID/URL qua chuyển đổi; manifests/checksum cho tệp. Storage khác là hạng mục DevOps phối hợp, không thêm tính năng giao diện.
- Edge: xác nhận NAT/public/CDN tới VIP nội bộ, VRRP, TLS, Host/forwarded headers, readiness và timeout. Không bật retry POST tùy tiện gây xử lý giao dịch trùng.
- Sửa drill “tắt s3 Fitness không đổi”: app vẫn chạy ở s2/s1 nhưng sẽ có khoảng chờ election DB; chỉ kết luận đạt sau đo thực tế.
- RTO mục tiêu ≤2 phút theo bản nháp; đo cả đăng nhập, đọc/ghi gói/credit, upload/phát media và job nền. Chốt riêng RPO và backup giữ ngoài replica set. Không coi replication là backup.

## 7. Chuyển thật và rollback

Chốt lựa chọn **prod sạch** (chỉ CMS/catalog/cấu hình đã duyệt) hay **mang tài khoản/dữ liệu UAT**. Không tự chuyển tài khoản demo, credit/gói thử và lịch sử thử sang thuê bao thật. Prod thực tế còn cần MyID/OTP và billing thật được đối tác nghiệm thu; DB Mongo không tự cung cấp các tích hợp đó. Demo login chỉ để UAT; nếu prod chưa có auth thật thì chưa mở luồng tài khoản công khai. Không bật thanh toán thật trong đợt đổi DB.

Nếu mang dữ liệu: cửa sổ bảo trì → dừng ghi và scheduler ở nguồn → tạo backup nhất quán + media manifest → import/đối soát vào Mongo đích → kiểm tra hai web instance → mở traffic → theo dõi và lưu biên bản. Không cho UAT tiếp tục ghi vào snapshot dùng làm dữ liệu prod.

Trước khi prod nhận ghi có thể quay về SQLite snapshot. Sau khi Mongo đã nhận ghi, ưu tiên rollback image Mongo tương thích schema; không trỏ ngược SQLite cũ hoặc stack s3 cũ vì mất các ghi mới. Nếu buộc quay SQLite: dừng ghi, export ngược và đối soát bằng công cụ đã diễn tập; nếu chưa có công cụ thì giữ bảo trì, không tuyên bố rollback dữ liệu an toàn.

## 8. Thông tin cần DevOps/chủ sản phẩm cung cấp

- Replica-set name, phiên bản Mongo, DNS/port của3 node, TLS/CA, authSource và tài khoản DB Fitness giới hạn quyền; gửi secret qua kênh bí mật, không vào docs/Git/chat.
- DB staging riêng và quyền tạo index; tài khoản migration tách quyền runtime; cách chạy thử replica set local/CI.
- RAM/CPU/disk trống/IOPS từng VM, khả năng chịu tải khi mất một VM; topology ESXi không nằm trong SLA mất1 VM hiện tại.
- Storage media có dự phòng, backup/retention/restore, đường mạng từ s1/s2.
- Tên miền UAT/prod, cookie scope, lịch chuyển, người phụ trách, RPO và chính sách dữ liệu demo.
- Pipeline/registry/deploy user trên s1/s2, quyền kiểm tra VIP/nginx và lựa chọn điều phối scheduler.

## 9. Trạng thái kiểm chứng tại bước lập kế hoạch

PASS source inspection: schema sqlite, auth adapter sqlite, compose ghi cứng URL, backup VACUUM và đường dẫn purchase-log. Graphify chỉ dùng để tìm phụ thuộc (graph cũ có cảnh báo ID), không thay thế kiểm chứng runtime. Chưa có triển khai Mongo, import, benchmark hay failover: **NOT TESTED**. Bộ179 test của release SQLite trước đây không phải bằng chứng Mongo đã chạy được.

Tham khảo: [Prisma v6 MongoDB](https://www.prisma.io/docs/orm/v6/overview/databases/mongodb), [Better Auth Prisma adapter](https://github.com/better-auth/better-auth/blob/main/docs/content/docs/adapters/prisma.mdx), [Mongo replica set](https://www.mongodb.com/docs/manual/core/replica-set-members/). Khi triển khai phải đối chiếu với đúng phiên bản dependency khóa trong repo.
