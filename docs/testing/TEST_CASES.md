# Bộ Test Cases — TripMate Vietnam

Tài liệu đặc tả các ca kiểm thử trọng tâm (Happy Path, Edge Case, Security) cho toàn bộ ứng dụng.

---

## 1. Tài khoản & Hồ sơ (`AUTH`)

| TC ID | Tên ca kiểm thử | Tiền điều kiện | Bước thực hiện | Kết quả mong đợi | Thực thi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-AUTH-01` | Đăng ký tài khoản hợp lệ | Chưa có email trong DB | Mở modal Đăng nhập → tab Đăng ký → nhập Họ tên, Email, Mật khẩu ≥ 8 ký tự → Gửi | HTTP `201`, trả `accessToken`, set Refresh Cookie, không trả `passwordHash`, hiển thị tên người dùng | Automated (Vitest, Playwright) |
| `TC-AUTH-02` | Đăng ký trùng email & Đăng nhập sai mật khẩu | Email đã tồn tại | 1. Đăng ký lại cùng email<br>2. Đăng nhập với mật khẩu sai | 1. HTTP `409`<br>2. HTTP `401`, UI hiển thị *"Email hoặc mật khẩu không chính xác."* | Automated (Vitest, Playwright) |
| `TC-AUTH-03` | Cấp lại token bằng Refresh Cookie | Đã đăng nhập | Gọi `POST /api/auth/refresh` kèm cookie | HTTP `200`, cấp `accessToken` mới hợp lệ | Automated (Vitest) |
| `TC-AUTH-04` | Validate dữ liệu lỗi (Zod) | Không yêu cầu | Gửi email sai định dạng, mật khẩu < 8 ký tự hoặc tin nhắn chat rỗng | HTTP `400`, `error.code = VALIDATION_ERROR` | Automated (Vitest) |
| `TC-AUTH-05` | Cập nhật Hồ sơ du lịch | Đã đăng nhập | Vào `/profile` (hoặc `PATCH /api/users/profile`), đổi điểm đi mặc định, ngân sách, gu du lịch → Lưu | HTTP `200`, dữ liệu mới lưu vào MongoDB và giữ nguyên sau F5 | Automated (Vitest) |

---

## 2. Khám phá 65 địa điểm & Kho ảnh (`EXPLORE`)

| TC ID | Tên ca kiểm thử | Tiền điều kiện | Bước thực hiện | Kết quả mong đợi | Thực thi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-EXP-01` | Danh sách 65 điểm & Tìm kiếm không dấu | Backend đang chạy | Vào `/explore`, nhập `"ben tre"` hoặc `"da lat"` vào ô tìm kiếm | Trả đúng 65 điểm khi không lọc; tìm không dấu khớp chính xác Bến Tre / Đà Lạt | Automated (Vitest, Playwright) |
| `TC-EXP-02` | Trạng thái trống & Đặt lại bộ lọc | Đang ở `/explore` | Nhập từ khóa không tồn tại (`"khongtontai999"`) → bấm nút xem lại 65 địa điểm | Hiển thị *"Chưa tìm thấy điểm đến nào khớp bộ lọc"*; bấm đặt lại hiện đủ danh sách | Automated (Playwright) |
| `TC-EXP-03` | Lật thẻ 3D, xem chi tiết & Lưu yêu thích | Đã đăng nhập, ở `/explore` | Bấm vào thẻ Đà Lạt (lật 3D ra mặt sau `#F7F3EC`) → bấm **Chi tiết** → bấm **Lưu yêu thích** | Thẻ lật mượt, modal hiện bảng 3 mức giá/ngày, trạng thái đổi sang **Đã yêu thích** (`isFavorite: true`) | Automated (Vitest, Playwright) |
| `TC-EXP-04` | Trượt nhiều ảnh `<` `>` & Kiểm định file ảnh | Đang ở `/explore` (Đà Lạt có 2 ảnh) | Bấm nút `>` ở mặt trước thẻ Đà Lạt; chạy `npm run verify:images` | Ảnh chuyển sang ảnh 2/2 mà **không làm lật thẻ**; tất cả file ảnh cục bộ tồn tại (`size > 0`, `naturalWidth > 0`) | Automated (verify:images, Playwright) |

---

## 3. Lập lịch trình AI (`PLANNER`)

| TC ID | Tên ca kiểm thử | Tiền điều kiện | Bước thực hiện | Kết quả mong đợi | Thực thi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-PLN-01` | Tạo 3 gói du lịch từ điểm đã chọn | Đang mở chi tiết Đà Lạt, `ai_service` chạy | Bấm **Lên lịch trình đi Đà Lạt với AI** → chờ phản hồi | Điều hướng sang `/planner`, hiện đủ 3 thẻ (*Tiết kiệm – Cân bằng – Trải nghiệm*) kèm ảnh địa điểm | Automated (Playwright) |
| `TC-PLN-02` | Chọn gói & Sinh lịch trình chi tiết | Đã có 3 gói trên `/planner` | Bấm **Chọn gói này** ở *Gói Cân bằng* | Hiển thị banner ảnh điểm đến, bảng dự trù 4 hạng mục VNĐ và lịch trình chi tiết từng buổi | Automated (Playwright) |
| `TC-PLN-03` | Tinh chỉnh qua chat & Không lộ log kỹ thuật | Đã có lịch trình trên `/planner` | Nhắn yêu cầu thêm quán cà phê chiều ngày 2 | AI cập nhật lịch trình; giao diện không chứa từ khóa kỹ thuật (`LangGraph`, `Open-Meteo`, `OSRM`, `Agent 1/2`, `Orchestrator`) | Automated (Playwright) |
| `TC-PLN-04` | Chế độ Khách → Đăng nhập tự `claim` | Chưa đăng nhập | Tạo lịch trình ở `/planner` → bấm **Lưu chuyến đi này** → đăng nhập | Chuyến đi Khách tự động gắn về tài khoản vừa đăng nhập và xuất hiện trong `/trips` | Manual QA |

---

## 4. Chuyến đi, Tự sửa tay & Chia tiền nhóm (`TRIP`)

| TC ID | Tên ca kiểm thử | Tiền điều kiện | Bước thực hiện | Kết quả mong đợi | Thực thi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-TRP-01` | Bảo toàn bản tự sửa tay trước bản cập nhật AI | Đã có chuyến đi lưu trong `/trips` | Bật tab **Tự chỉnh sửa tay**, thêm ghi chú riêng, tích ưu tiên → Lưu → cho AI sinh lại lịch trình `v2` | `aiGenerated` cập nhật `v2` nhưng `userEdits` (tiêu đề, ghi chú, lịch trình tay, checklist, chi tiêu) giữ nguyên 100% | Automated (Vitest, Playwright) |
| `TC-TRP-02` | Checklist & Chi tiêu thực tế (chặn số âm) | Đang ở `/trips/:id` | 1. Thêm mục Checklist & đánh dấu xong<br>2. Thêm khoản chi hợp lệ<br>3. Gửi khoản chi `-50000đ` qua API | 1–2. Lưu thành công và cộng đúng tổng chi<br>3. API từ chối HTTP `400` | Automated (Vitest, Playwright) |
| `TC-TRP-03` | Chia tiền nhóm: 3 người đi, 2 người chi tiền | Đang ở tab **Chi tiêu** (`/trips/:id`) | Nhập khoản chi `Tôi` = `1.500.000đ`, `Hà` = `900.000đ`; chỉnh **Tổng số người đi = 3** | Tổng `2.400.000đ`, bình quân `800.000đ/người`; `Tôi` `+700.000đ · Dương`, `Hà` `+100.000đ · Dương`, `Người thứ 3` `−800.000đ · Âm`; gợi ý chuyển: `Người thứ 3 → Tôi (700.000đ)` và `Người thứ 3 → Hà (100.000đ)` | Automated (Playwright) |

---

## 5. Bảo mật, Chia sẻ & Responsive (`SEC`)

| TC ID | Tên ca kiểm thử | Tiền điều kiện | Bước thực hiện | Kết quả mong đợi | Thực thi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-SEC-01` | Chống IDOR giữa 2 tài khoản | Có User A (chủ Trip) và User B | User B gọi `GET /trips/:id`, `PATCH /trips/:id/edits`, `DELETE /trips/:id`, `POST /ai/chat` với `threadId` của A | Tất cả đều bị chặn `403 Forbidden` | Automated (Vitest) |
| `TC-SEC-02` | Chia sẻ công khai ẩn chi tiêu cá nhân | Trip đã có lịch sửa tay, checklist & chi tiêu | Bật chia sẻ ở tab **Chia sẻ bạn bè** → mở link `/share/:slug` bằng cửa sổ ẩn danh | Hiển thị bản lịch trình ưu tiên & checklist; **ẩn hoàn toàn** mọi khoản chi tiêu cá nhân (`actualExpenses: []`) | Automated (Vitest, Playwright) |
| `TC-SEC-03` | Responsive Mobile (`390×844`) | Trình duyệt giả lập `390×844` | Mở lần lượt `/`, `/explore`, `/planner`, `/trips`, mở menu mobile & thử đăng nhập sai | Không tràn ngang (`scrollWidth - clientWidth <= 2px`); menu & thông báo lỗi tiếng Việt hiển thị rõ | Automated (Playwright) |
