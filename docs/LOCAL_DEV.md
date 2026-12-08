# Chạy Mingalar Fit trên máy local

`.env.example` trỏ `DATABASE_URL=file:/data/fitness.db`. Đó là đường dẫn Volume trên Modal, không có trên Windows. Repo không commit `.env` hay `.env.local`. Thiếu biến hoặc trỏ sai file thì đăng nhập demo thất bại với câu chung "Could not sign in. Please try again." Không sửa code đăng nhập để chữa lỗi này.

## Biến môi trường

PowerShell, từ thư mục gốc của repo. Không dùng khóa thật. Không commit `.env.local`.

```powershell
$env:DATABASE_URL = "file:D:/myanmar_fitness_coach/output/local-dev.db"
$env:BETTER_AUTH_URL = "http://localhost:3000"
$env:BETTER_AUTH_SECRET = "<chuỗi ngẫu nhiên >= 32 ký tự>"
$env:DEMO_PHONE_LOGIN = "1"
# Optional. Unset is off, including production. 1 (or true) gives the designated demo phones product-admin access.
# $env:DEMO_PHONE_ADMIN = "1"
$env:PERSISTENCE_MODE = "test"
$env:VOICE_WARMUP = "0"
$env:LLM_BASE_URL = ""
$env:LLM_API_KEY = ""
$env:LLM_MODEL = ""
npx prisma generate
npm run db:migrate
npm run db:seed
npm run dev
```

Mở **http://localhost:3000**. Không mở `127.0.0.1`: `trustedOrigins` lấy từ `BETTER_AUTH_URL`, origin khác bị từ chối.

Cùng các biến có thể ghi trong `.env.local`. Next đọc file đó. `.gitignore` đã có `.env`, `.env.*` (trừ `.env.example`) và `output/`, nên `.env.local` và `output/*.db` không vào git.

`npm run db:seed` nạp bài tập. Plan và Workouts cần dữ liệu này.

## Đăng nhập demo

- `0123456789`: không cần OTP.
- `0989403965` hoặc `0963948901`: bước OTP, mã `332004`.

`DEMO_PHONE_LOGIN=1` chỉ mở đăng nhập demo. Hai số OTP không còn quyền admin hay khoản credit thử, trừ khi `DEMO_PHONE_ADMIN` là `1` hoặc `true`. Bỏ trống là tắt, kể cả khi `NODE_ENV=production`. Không ghi cờ này vào repo; trên server đặt trong `runtime.env` nếu vẫn cần thử bằng số đó.

## Đọc lỗi của `POST /api/auth/sign-in/demo-phone`

| Dấu hiệu | Nguyên nhân | Cách sửa |
|---|---|---|
| 403, `Invalid origin` | `BETTER_AUTH_URL` thiếu hoặc khác origin đang mở | Đặt `http://localhost:3000` và mở đúng host đó |
| 500, `Environment variable not found: DATABASE_URL` hoặc `unable to open database file` | Thiếu hoặc sai `DATABASE_URL` | Trỏ tới file SQLite trong `output/` |
| 500, `no such table` hoặc `no such column` | Chưa migrate (gồm cột `FitnessProfile.waterGoalMl`) | `npm run db:migrate`, rồi `npx prisma generate` |
| 429 | Quá 20 lần mỗi phút | Đợi một phút |
| 403, `DEMO_LOGIN_DISABLED` | `DEMO_PHONE_LOGIN` khác `1` | Đặt `DEMO_PHONE_LOGIN=1` |
