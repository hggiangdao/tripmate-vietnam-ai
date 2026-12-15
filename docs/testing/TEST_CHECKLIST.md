# QA Release Checklist — TripMate Vietnam

Danh sách kiểm thử tinh gọn theo 5 phân hệ chính trước khi phát hành. Chi tiết từng bước xem tại [TEST_CASES.md](TEST_CASES.md).

## 1. Tài khoản & Hồ sơ du lịch (`AUTH`)
- [x] `TC-AUTH-01` Đăng ký tài khoản mới, nhận JWT + Refresh Cookie, không lộ `passwordHash` *(Vitest / Playwright)*
- [x] `TC-AUTH-02` Chặn đăng ký trùng email (`409`) & chặn sai mật khẩu (`401`) kèm thông báo tiếng Việt *(Vitest / Playwright)*
- [x] `TC-AUTH-03` Tự cấp lại `accessToken` bằng Refresh Cookie (`/api/auth/refresh`) *(Vitest)*
- [x] `TC-AUTH-04` Chặn dữ liệu đầu vào sai định dạng bằng Zod (`400 VALIDATION_ERROR`) *(Vitest)*
- [x] `TC-AUTH-05` Cập nhật Hồ sơ du lịch cá nhân (điểm đi, ngân sách, gu du lịch) *(Vitest)*

## 2. Khám phá 65 địa điểm & Kho ảnh đa góc nhìn (`EXPLORE`)
- [x] `TC-EXP-01` Tải đủ 65 địa điểm, tìm kiếm không dấu (`ben tre` → Bến Tre), lọc miền/phong cách/tháng *(Vitest / Playwright)*
- [x] `TC-EXP-02` Trạng thái trống tiếng Việt khi không có kết quả và nút đặt lại bộ lọc *(Playwright)*
- [x] `TC-EXP-03` Thẻ lật 3D (bấm hoặc giữ chuột 5s) + mở hộp chi tiết + lưu/bỏ yêu thích *(Vitest / Playwright)*
- [x] `TC-EXP-04` Kiểm định toàn bộ ảnh cục bộ `anhdiadiem/` + nút trượt `<` `>` không làm lật thẻ nhầm *(verify:images / Playwright)*

## 3. Lập lịch trình AI (`PLANNER`)
- [x] `TC-PLN-01` Chuyển điểm đến từ Khám phá sang `/planner`, sinh đủ 3 gói (*Tiết kiệm – Cân bằng – Trải nghiệm*) kèm ảnh trượt *(Playwright)*
- [x] `TC-PLN-02` Chọn 1 gói sinh lịch trình chi tiết từng buổi + bảng dự trù 4 hạng mục VNĐ *(Playwright)*
- [x] `TC-PLN-03` Tinh chỉnh lịch trình qua hội thoại (Human-in-the-loop) và không lộ thuật ngữ kỹ thuật lên UI *(Playwright)*
- [ ] `TC-PLN-04` Dùng thử ở chế độ Khách (Guest) → Đăng nhập tự gắn chuyến đi (`claim`) *(Manual QA)*

## 4. Quản lý Chuyến đi, Tự sửa tay & Chia tiền nhóm (`TRIP`)
- [x] `TC-TRP-01` Lưu bản tự chỉnh sửa tay tách biệt (`userEdits`) — không bị ghi đè khi AI tạo phiên bản mới `v2` *(Vitest / Playwright)*
- [x] `TC-TRP-02` Thêm/tích hoàn thành Checklist hành lý & Thêm/xóa Chi tiêu thực tế (chặn số âm `400`) *(Vitest / Playwright)*
- [x] `TC-TRP-03` Chia tiền nhóm: đi **3 người** nhưng chỉ **2 người chi tiền** → tự chia đều 3, tính đúng Dương/Âm & gợi ý chuyển khoản *(Playwright)*

## 5. Bảo mật, Chia sẻ công khai & Responsive (`SEC`)
- [x] `TC-SEC-01` Chống IDOR: User B không thể xem, sửa, xóa `tripId` hoặc chat bằng `threadId` của User A (`403`) *(Vitest)*
- [x] `TC-SEC-02` Link chia sẻ công khai mở ở trình duyệt ẩn danh: hiện lịch trình & checklist, **ẩn hoàn toàn chi tiêu cá nhân** *(Vitest / Playwright)*
- [x] `TC-SEC-03` Responsive Mobile (`390×844`): không tràn ngang (`overflow <= 2px`) trên `/`, `/explore`, `/planner`, `/trips` *(Playwright)*

---

## Lệnh chạy nhanh bộ test tự động

```powershell
# 1. Backend API Integration Tests + Kiểm tra ảnh cục bộ
cd server
npm run verify:images
npm test

# 2. Frontend E2E Tests trên Chrome thật (yêu cầu đã chạy .\run-dev.bat)
cd client
npm run test:e2e
```
