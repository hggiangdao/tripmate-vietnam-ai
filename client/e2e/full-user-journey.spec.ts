import { expect, test } from "@playwright/test";

const RUN_ID = Date.now();
const TEST_EMAIL = `e2e.tripmate.${RUN_ID}@example.com`;
const TEST_PASSWORD = "Password123!";
const TEST_FULLNAME = "Nguyễn Minh E2E";
const MANUAL_MARKER = `[GHI CHÚ TỰ SỬA TAY E2E #${RUN_ID}] Đã đặt homestay view đồi thông nhận phòng 14h00.`;

test.describe("TripMate Vietnam — Full-Stack E2E User Journey", () => {
  test("Luồng trọn vẹn: Đăng ký -> Khám phá & Trượt ảnh -> AI Planner -> Sửa tay -> Chia tiền 3 người / 2 người chi -> Chia sẻ công khai", async ({
    page,
    browser,
  }) => {
    // 1. Trang chủ (Hero 2 nút + không lộ thuật ngữ kỹ thuật) -> Mở AuthModal tab Đăng ký
    await page.goto("/");
    await expect(page.getByText(/LangGraph|Open-Meteo|OSRM|Agent 2/i)).toHaveCount(0);

    await page.getByRole("button", { name: "Đăng nhập" }).first().click();
    const authDialog = page.getByRole("dialog");
    await expect(authDialog).toBeVisible();

    await authDialog.getByRole("button", { name: "Đăng ký", exact: true }).click();
    await authDialog.locator("#auth-fullname").fill(TEST_FULLNAME);
    await authDialog.locator("#auth-email").fill(TEST_EMAIL);
    await authDialog.locator("#auth-password").fill(TEST_PASSWORD);
    await authDialog.getByRole("button", { name: /Đăng ký & Lưu phiên hiện tại/i }).click();

    await expect(authDialog).toBeHidden();

    // 2. Trang Khám phá: Empty state, lọc Đà Lạt, trượt nhiều ảnh (< >), lật thẻ 3D -> Chi tiết -> Yêu thích -> AI Planner
    await page.goto("/explore");
    await expect(page.getByText(/Tìm thấy/i)).toBeVisible();

    const searchInput = page.getByPlaceholder(/Tìm tên điểm đến/i);
    await searchInput.fill("khongtontaidiadiem999");
    await expect(
      page.getByText("Chưa tìm thấy điểm đến nào khớp bộ lọc")
    ).toBeVisible();
    await page.getByRole("button", { name: "Xem lại toàn bộ 65 địa điểm" }).click();

    await searchInput.fill("Đà Lạt");
    const dalatCardHeading = page.getByRole("heading", { name: "Đà Lạt" }).first();
    await expect(dalatCardHeading).toBeVisible();

    const firstImg = page.locator("img[alt^='Đà Lạt']").first();
    await firstImg.scrollIntoViewIfNeeded();
    await expect(firstImg).toBeVisible();
    await expect
      .poll(async () => firstImg.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0);

    // Kiểm tra nút trượt sang ảnh tiếp theo trên thẻ Đà Lạt không làm lật thẻ nhầm
    const nextPhotoBtn = page.getByRole("button", { name: "Ảnh tiếp theo của Đà Lạt" }).first();
    if (await nextPhotoBtn.isVisible()) {
      await nextPhotoBtn.click();
      await expect(page.locator("img[alt='Đà Lạt — ảnh 2/2']").first()).toBeVisible();
    }

    // Bấm vào thẻ để lật 3D sang mặt sau -> bấm nút "Chi tiết" mở modal
    await dalatCardHeading.click();
    await page.getByRole("button", { name: "Chi tiết" }).first().click();

    const detailDialog = page.getByRole("dialog");
    await expect(detailDialog).toBeVisible();
    await expect(detailDialog.getByText("Chi phí tham khảo / người / ngày")).toBeVisible();

    await detailDialog.getByRole("button", { name: /Lưu yêu thích/i }).click();
    await expect(detailDialog.getByRole("button", { name: /Đã yêu thích/i })).toBeVisible();

    await detailDialog.getByRole("button", { name: /Lên lịch trình đi Đà Lạt với AI/i }).click();

    // 3. Trang AI Planner: chờ 3 gói (Tiết kiệm – Cân bằng – Trải nghiệm)
    await expect(page).toHaveURL(/\/planner/);
    await expect(page.getByText("So sánh 3 phương án tối ưu cho bạn")).toBeVisible({
      timeout: 90_000,
    });
    await expect(page.getByRole("heading", { name: /Gói Tiết kiệm/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Gói Cân bằng/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Gói Trải nghiệm/i })).toBeVisible();

    // 4. Chọn Gói Cân bằng -> sinh lịch trình chi tiết
    await page.getByRole("button", { name: /Chọn Gói Cân bằng/i }).click();
    await expect(page.getByText("Dự trù chi phí theo hạng mục")).toBeVisible({
      timeout: 90_000,
    });

    // 5. Nhắn AI chỉnh sửa lịch trình trực tiếp & xác nhận sạch thuật ngữ kỹ thuật
    const chatBox = page.getByPlaceholder(/Nhập nhu cầu hoặc yêu cầu chỉnh sửa/i);
    await chatBox.fill("Gợi ý thêm giúp mình 1 quán cà phê view đồi thông chill ở Đà Lạt vào buổi chiều ngày 2");
    await page.getByRole("button", { name: "Gửi tin nhắn" }).click();

    await expect(page.getByText("Đang xây dựng gợi ý phù hợp...")).toBeVisible({
      timeout: 15_000,
    }).catch(() => {});
    await expect(page.getByText("Đang xây dựng gợi ý phù hợp...")).toBeHidden({
      timeout: 90_000,
    });
    await expect(page.getByText(/Orchestrator|ExtractRequirements|Agent 1:/i)).toHaveCount(0);

    // 6. Tự chỉnh sửa tay lịch trình & lưu tách biệt
    await page.getByRole("button", { name: /Tự chỉnh sửa tay/i }).click();
    await expect(
      page.getByText(/Bản chỉnh sửa tay được lưu tách biệt khỏi dữ liệu AI/i)
    ).toBeVisible();

    const manualEditor = page.locator("textarea").nth(1);
    const currentManualText = await manualEditor.inputValue();
    await manualEditor.fill(`${MANUAL_MARKER}\n\n${currentManualText}`);

    const preferCheckbox = page.getByLabel(/Ưu tiên hiển thị bản này khi chia sẻ/i);
    if (!(await preferCheckbox.isChecked())) {
      await preferCheckbox.check();
    }
    await page.getByRole("button", { name: "Lưu bản tự sửa" }).click();
    await expect(page.getByText("Đã lưu bản chỉnh sửa tay thành công!")).toBeVisible();

    // 7. Vào "Chuyến đi của tôi" và mở lại chuyến đi vừa lưu
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Chuyến đi của tôi" }).click();
    await expect(page).toHaveURL(/\/trips$/);
    await expect(page.getByRole("link", { name: /Đà Lạt/i }).first()).toBeVisible();

    await page.getByRole("link", { name: "Xem & Quản lý" }).first().click();
    await expect(page).toHaveURL(/\/trips\/[a-f0-9]+/i);

    // 8. Kiểm tra phần tự sửa tay được giữ nguyên 100%
    const detailManualEditor = page.locator("textarea").first();
    await expect(detailManualEditor).toHaveValue(
      new RegExp(MANUAL_MARKER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    );
    await page.getByRole("button", { name: "Xem trước" }).click();
    await expect(page.getByText(MANUAL_MARKER)).toBeVisible();

    // 9. Thêm Checklist hành lý
    await page.getByRole("button", { name: /Checklist/i }).click();
    await page.getByPlaceholder(/Thêm mục mới/i).fill("Mang áo khoác ấm buổi tối Đà Lạt");
    await page.getByRole("button", { name: "Thêm mục" }).click();
    await expect(page.getByText("Mang áo khoác ấm buổi tối Đà Lạt")).toBeVisible();

    // 10. Thêm Chi tiêu thực tế & Kiểm tra Chia tiền nhóm (đi 3 người, chỉ 2 người chi tiền)
    await page.getByRole("button", { name: /Chi tiêu/i }).click();

    await page.getByPlaceholder(/Khoản chi/i).fill("Tiền phòng homestay riêng tư E2E");
    await page.getByPlaceholder(/Số tiền/i).fill("1500000");
    await page.getByPlaceholder("Ai trả").fill("Tôi");
    await page.getByRole("button", { name: "Thêm", exact: true }).first().click();
    await expect(page.getByText("Tiền phòng homestay riêng tư E2E")).toBeVisible();

    await page.getByPlaceholder(/Khoản chi/i).fill("Ăn uống cả nhóm");
    await page.getByPlaceholder(/Số tiền/i).fill("900000");
    await page.getByPlaceholder("Ai trả").fill("Hà");
    await page.getByRole("button", { name: "Thêm", exact: true }).first().click();
    await expect(page.getByText("Ăn uống cả nhóm")).toBeVisible();

    // Chỉnh Tổng số người đi = 3 -> Tổng 2.400.000đ / 3 = 800.000đ/người; Người thứ 3 âm 800.000đ
    const totalPeopleInput = page.getByLabel("Tổng số người đi chia tiền");
    await totalPeopleInput.fill("3");
    await expect(page.getByText("800.000đ").first()).toBeVisible();
    await expect(page.getByText("Người thứ 3").first()).toBeVisible();
    await expect(page.getByText("+700.000đ · Dương")).toBeVisible();
    await expect(page.getByText("+100.000đ · Dương")).toBeVisible();
    await expect(page.getByText("−800.000đ · Âm")).toBeVisible();

    // 11. Tạo link chia sẻ công khai & mở trong cửa sổ ẩn danh
    await page.getByRole("button", { name: /Chia sẻ bạn bè/i }).click();
    await page.getByRole("button", { name: "Tạo link chia sẻ công khai" }).click();

    const shareInput = page.locator("input[readonly]");
    await expect(shareInput).toBeVisible();
    const shareUrl = await shareInput.inputValue();
    expect(shareUrl).toMatch(/\/share\/[a-zA-Z0-9_-]+/);

    const publicContext = await browser.newContext({ locale: "vi-VN" });
    const publicPage = await publicContext.newPage();
    await publicPage.goto(shareUrl);

    await expect(publicPage.getByText("Lịch trình chia sẻ từ TripMate Vietnam")).toBeVisible();
    await expect(publicPage.getByText(MANUAL_MARKER)).toBeVisible();
    await expect(publicPage.getByText("Mang áo khoác ấm buổi tối Đà Lạt")).toBeVisible();
    // Chi tiêu cá nhân tuyệt đối KHÔNG bị lộ ra trang công khai
    await expect(publicPage.getByText("Tiền phòng homestay riêng tư E2E")).toHaveCount(0);

    await publicContext.close();
  });

  test("Responsive Mobile (390x844), Empty States & Thông báo lỗi tiếng Việt thân thiện", async ({
    browser,
  }) => {
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "vi-VN",
    });
    const page = await mobileContext.newPage();

    // 1. Kiểm tra không tràn ngang trên các trang chính ở Mobile
    for (const path of ["/", "/explore", "/planner", "/trips"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth - document.documentElement.clientWidth;
      });
      expect(overflow, `Trang ${path} bị tràn ngang trên màn hình mobile 390px`).toBeLessThanOrEqual(2);
    }

    // 2. Kiểm tra Empty/Unauthenticated state thân thiện tại /trips
    await page.goto("/trips");
    await expect(
      page.getByText("Lưu trữ & quản lý mọi chuyến đi của bạn")
    ).toBeVisible();

    // 3. Kiểm tra menu drawer trên mobile và thông báo lỗi đăng nhập tiếng Việt
    await page.getByRole("button", { name: "Mở menu" }).click();
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    const authDialog = page.getByRole("dialog");
    await expect(authDialog).toBeVisible();

    await authDialog.locator("#auth-email").fill("khong.ton.tai@example.com");
    await authDialog.locator("#auth-password").fill("wrongpass123");
    await authDialog.getByRole("button", { name: "Đăng nhập ngay" }).click();

    await expect(
      authDialog.getByText(/Email hoặc mật khẩu không chính xác/i)
    ).toBeVisible();

    await mobileContext.close();
  });
});
