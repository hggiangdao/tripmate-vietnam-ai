# TripMate Vietnam — Design System

Tài liệu đặc tả hệ thống giao diện cho `/client` (React + TypeScript + Tailwind CSS).

Phong cách chủ đạo: **Atmospheric Editorial** — kết hợp nền ảnh phong cảnh Việt Nam phủ sương mờ dịu, bề mặt kính mờ tối xuyên ảnh (`Frosted Dark Glass`), thẻ nội dung màu giấy trắng be ấm (`#F7F3EC`), chữ biên tập tiếng Việt rõ dấu (`Lora` + `Be Vietnam Pro`) và nút bấm viên thuốc tối giản.

---

## 1. Hệ thống Token màu (`client/src/styles/tokens.css`)

### Màu gốc (Primitive)
| Token | Giá trị | Vai trò |
| :--- | :--- | :--- |
| `--primitive-cream-50` | `#FAF8F5` | Nền sáng chính / chữ nút sáng trên nền tối |
| `--primitive-cream-100` | `#F3EFE8` | Nền phụ cho khu vực xen kẽ |
| `--primitive-cream-200` | `#E6DFD3` | Viền mảnh, đường phân cách |
| `--primitive-cream-300` | `#D5CBB9` | Viền hover / input |
| `--primitive-forest-950` | `#112B20` | Tiêu đề đậm |
| `--primitive-forest-900` | `#1B4332` | Màu chủ đạo (Xanh lá rừng đậm) |
| `--primitive-forest-800` | `#23533F` | Trạng thái hover nút chính |
| `--primitive-forest-700` | `#2D6A4F` | Icon / nhấn phụ |
| `--primitive-forest-100` | `#E8F0EC` | Nền badge nhẹ |
| `--primitive-amber-600` | `#D97706` | Màu điểm nhấn (Cam đất) |
| `--primitive-amber-700` | `#B45309` | Hover cam đất |
| `--primitive-ink-900` | `#1C1917` | Văn bản chính |
| `--primitive-ink-600` | `#57534E` | Văn bản mô tả phụ |
| `--primitive-ink-400` | `#8C857D` | Chú thích, placeholder |

### Bề mặt đặc trưng
- **Nền sương mờ (`AtmosphericBackdrop`):** Ảnh phong cảnh Việt Nam cố định (`fixed inset-0`), làm mờ `blur(28px)` kết hợp lớp phủ xanh rừng `rgba(14, 34, 28, 0.56 → 0.82)`.
- **Kính mờ tối (Navbar, thanh lọc, chip gợi ý):** `rgba(12, 29, 22, 0.44 – 0.58)` + `backdrop-filter: blur(16px)` + viền `rgba(255, 255, 255, 0.16 – 0.24)`.
- **Thẻ giấy trắng be (Nội dung chính, mặt sau thẻ lật, lịch trình, chi tiêu):** `#F7F3EC`, viền `cream-200`, bo góc `20px – 24px`.

> Lưu ý kỹ thuật Tailwind v3: Với các màu biến CSS dạng hex, không dùng modifier độ mờ (`/90`, `/40`) trực tiếp mà viết `rgba(...)` rõ ràng qua inline style hoặc class chuẩn để đảm bảo trình duyệt render đúng.

---

## 2. Chữ viết (Typography)

| Cấp độ | Font Family | Ứng dụng |
| :--- | :--- | :--- |
| **Display / Tiêu đề trang** | `Lora` (Serif) | Tiêu đề trang, tên địa điểm, tiêu đề gói |
| **Giao diện & Nội dung** | `Be Vietnam Pro` (400–700) | Văn bản, menu, nút bấm, hội thoại, lịch trình |
| **Số tiền & Thống kê** | `Be Vietnam Pro` (`tabular-nums`) | Giá VNĐ, bảng dự trù, chia tiền nhóm |

Quy ước hiển thị giá: dùng `Từ ...` hoặc `Khoảng ...`, tránh dùng ký hiệu `~` dễ nhìn nhầm thành dấu trừ.

---

## 3. Bố cục & Chuyển động

- **Container chuẩn:** `max-w-[1280px] mx-auto px-5 sm:px-8`.
- **Bo góc:** Nút bấm & thanh tìm kiếm dạng viên thuốc `rounded-full`; thẻ nội dung `rounded-[20px]` – `rounded-[24px]`.
- **Navbar:**
  - Trên Trang chủ (`/`): ẩn mặc định ở mép trên, trượt xuống khi rê chuột vào vùng trên cùng (`clientY <= 28px`).
  - Trên các trang con: cố định dạng kính mờ tối xuyên nền.
- **Thẻ Khám phá (`DestinationCard`):** Tỷ lệ `aspect-[5/6]`, lưới 4 cột desktop; lật 3D sang mặt sau `#F7F3EC` khi bấm hoặc giữ chuột 5 giây (có thanh tiến trình 2px ở mép đáy).

---

## 4. Component chính

| Component | Vai trò |
| :--- | :--- |
| `AtmosphericBackdrop` | Nền phong cảnh phủ sương mờ toàn màn hình |
| `SafeDestinationImage` | Ảnh chống lỗi 404 theo cơ chế 3 tầng (ảnh địa điểm → ảnh dự phòng vùng miền → gradient) |
| `DestinationGalleryCarousel` | Khung trượt nhiều ảnh (`<` `>`) kèm chấm/bộ đếm cho Khám phá, AI Planner và Chuyến đi |
| `DestinationCard` | Thẻ lật 3D mặt trước poster ảnh + mặt sau thông tin điểm đến |
| `PackageCompareGrid` | Lưới so sánh 3 gói (*Tiết kiệm – Cân bằng – Trải nghiệm*) kèm ảnh trượt & phân bổ VNĐ |
| `ItineraryWorkspace` | Không gian đọc lịch trình, chuyển đổi bản AI / tự chỉnh sửa tay và in PDF |
| `ExpenseSplitPanel` | Bảng chia tiền nhóm sau chuyến đi (nhập tổng số người đi, dương/âm, gợi ý chuyển khoản) |
