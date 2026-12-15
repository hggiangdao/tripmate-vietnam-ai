import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { createApp } from "../src/app.js";
import { UserModel } from "../src/models/User.model.js";
import { TripModel } from "../src/models/Trip.model.js";
import { FavoriteModel } from "../src/models/Favorite.model.js";
import { aiProxyService } from "../src/services/aiProxy.service.js";
import type { AIServiceChatResponse } from "../src/types/contracts.js";

const app = createApp();

function makeMockAIResponse(overrides: Partial<AIServiceChatResponse> = {}): AIServiceChatResponse {
  return {
    success: true,
    thread_id: "vn_test_thread_001",
    stage: "itinerary_ready",
    reply: "# Lịch trình Đà Lạt v1\nNgày 1: Hồ Xuân Hương",
    requirements: {
      origin: "TP.HCM",
      origin_key: "hcm",
      duration_days: 3,
      budget_vnd: 8_000_000,
      travelers: 2,
      interests: ["chill", "ẩm thực"],
      transport_pref: "xe limousine",
      accommodation_style: "boutique",
      preferred_destination: "Đà Lạt",
      travel_month: 12,
      avoid_conditions: ["mưa bão"],
    },
    missing_fields: [],
    packages: [
      {
        tier: "budget",
        tier_label: "Gói Tiết kiệm",
        destination_id: "dalat",
        destination_name: "Đà Lạt",
        province: "Lâm Đồng",
        recommended: false,
        tagline: "Tiết kiệm tối đa",
        reason: "Giá hợp lý",
        transport_mode: "Xe khách",
        travel_time: "~6.0 giờ",
        accommodation_type: "Homestay 2★",
        estimated_total_vnd: 5_200_000,
        per_person_vnd: 2_600_000,
        budget_status: "Tiết kiệm được ~2.8 triệu",
        weather_badge: "☀️ Nắng đẹp 15–24°C",
        highlights: ["Hồ Xuân Hương"],
        pros: ["Rẻ"],
        cons: ["Cơ bản"],
        cost_breakdown: [{ category: "Di chuyển", amount_vnd: 1_200_000, note: "Khứ hồi" }],
      },
      {
        tier: "balanced",
        tier_label: "Gói Cân bằng",
        destination_id: "dalat",
        destination_name: "Đà Lạt",
        province: "Lâm Đồng",
        recommended: true,
        tagline: "Hài hòa chi phí & trải nghiệm",
        reason: "Vừa khít 8 triệu",
        transport_mode: "Xe Limousine VIP",
        travel_time: "~6.0 giờ",
        accommodation_type: "Boutique 3–4★",
        estimated_total_vnd: 7_600_000,
        per_person_vnd: 3_800_000,
        budget_status: "Vừa khít ngân sách dự kiến",
        weather_badge: "☀️ Nắng đẹp 15–24°C",
        highlights: ["Hồ Xuân Hương", "Đồi chè Cầu Đất"],
        pros: ["Đúng gu chill"],
        cons: ["Ngồi xe 6h"],
        cost_breakdown: [{ category: "Di chuyển", amount_vnd: 1_500_000, note: "Limousine khứ hồi" }],
      },
      {
        tier: "experience",
        tier_label: "Gói Trải nghiệm",
        destination_id: "dalat",
        destination_name: "Đà Lạt",
        province: "Lâm Đồng",
        recommended: false,
        tagline: "Nghỉ dưỡng cao cấp",
        reason: "Resort 5★",
        transport_mode: "Máy bay khứ hồi",
        travel_time: "~1.0 giờ bay",
        accommodation_type: "Resort 5★",
        estimated_total_vnd: 13_500_000,
        per_person_vnd: 6_750_000,
        budget_status: "Vượt ngân sách ~5.5 triệu",
        weather_badge: "☀️ Nắng đẹp 15–24°C",
        highlights: ["Hồ Tuyền Lâm"],
        pros: ["Bay nhanh"],
        cons: ["Chi phí cao"],
        cost_breakdown: [{ category: "Di chuyển", amount_vnd: 4_400_000, note: "Bay khứ hồi" }],
      },
    ],
    selected_package: {
      tier: "balanced",
      tier_label: "Gói Cân bằng",
      destination_id: "dalat",
      destination_name: "Đà Lạt",
      province: "Lâm Đồng",
      recommended: true,
      tagline: "Hài hòa chi phí & trải nghiệm",
      reason: "Vừa khít 8 triệu",
      transport_mode: "Xe Limousine VIP",
      travel_time: "~6.0 giờ",
      accommodation_type: "Boutique 3–4★",
      estimated_total_vnd: 7_600_000,
      per_person_vnd: 3_800_000,
      budget_status: "Vừa khít ngân sách dự kiến",
      weather_badge: "☀️ Nắng đẹp 15–24°C",
      highlights: ["Hồ Xuân Hương", "Đồi chè Cầu Đất"],
      pros: ["Đúng gu chill"],
      cons: ["Ngồi xe 6h"],
      cost_breakdown: [{ category: "Di chuyển", amount_vnd: 1_500_000, note: "Limousine khứ hồi" }],
    },
    filtered_out: [],
    itinerary_markdown: "# Lịch trình Đà Lạt v1\nNgày 1: Hồ Xuân Hương",
    agent_trace: ["Agent 1: Orchestrator", "Agent 4: Itinerary Planner"],
    messages: [],
    ...overrides,
  };
}

describe("TripMate Vietnam Server — Production API Integration Tests", () => {
  beforeAll(async () => {
    const testUri = env.MONGODB_TEST_URI ?? env.MONGODB_URI;
    await connectDatabase(testUri);
    await Promise.all([
      UserModel.syncIndexes(),
      TripModel.syncIndexes(),
      FavoriteModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    await Promise.all([
      UserModel.deleteMany({}),
      TripModel.deleteMany({}),
      FavoriteModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    if (mongoose.connection.db?.databaseName === "tripmate_vietnam_test") {
      await Promise.all([
        UserModel.deleteMany({}),
        TripModel.deleteMany({}),
        FavoriteModel.deleteMany({}),
      ]);
    }
    await disconnectDatabase();
  });

  it("1. Đăng ký, Đăng nhập, Refresh Token và cập nhật Hồ sơ du lịch cá nhân", async () => {
    const regRes = await request(app).post("/api/auth/register").send({
      email: "minh@tripmate.vn",
      password: "Password123!",
      fullName: "Nguyễn Minh",
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.accessToken).toBeTruthy();
    expect(regRes.body.data.user.email).toBe("minh@tripmate.vn");
    expect(regRes.body.data.user.passwordHash).toBeUndefined();
    const cookies = regRes.headers["set-cookie"];
    expect(cookies).toBeDefined();

    // Đăng ký trùng email -> 409
    const dupRes = await request(app).post("/api/auth/register").send({
      email: "minh@tripmate.vn",
      password: "Password123!",
      fullName: "Minh Trùng",
    });
    expect(dupRes.status).toBe(409);

    // Sai mật khẩu -> 401
    const badLogin = await request(app).post("/api/auth/login").send({
      email: "minh@tripmate.vn",
      password: "WrongPassword",
    });
    expect(badLogin.status).toBe(401);

    // Đăng nhập đúng -> 200
    const loginRes = await request(app).post("/api/auth/login").send({
      email: "minh@tripmate.vn",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.accessToken as string;

    // Cập nhật Hồ sơ du lịch cá nhân
    const profRes = await request(app)
      .patch("/api/users/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({
        travelProfile: {
          defaultOrigin: "Đồng Tháp",
          typicalBudgetVnd: 12_000_000,
          favoriteStyles: ["biển", "nghỉ dưỡng", "hẻo lánh"],
        },
      });
    expect(profRes.status).toBe(200);
    expect(profRes.body.data.user.travelProfile.defaultOrigin).toBe("Đồng Tháp");
    expect(profRes.body.data.user.travelProfile.typicalBudgetVnd).toBe(12_000_000);

    // Refresh cookie cấp lại accessToken mới
    const rawCookies = loginRes.headers["set-cookie"];
    const cookieHeader = Array.isArray(rawCookies) ? rawCookies : rawCookies ? [rawCookies] : [];
    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", cookieHeader);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
  });

  it("2. Zod Validation chặn dữ liệu đầu vào không hợp lệ", async () => {
    const invalidReg = await request(app).post("/api/auth/register").send({
      email: "khong-phai-email",
      password: "123",
      fullName: "A",
    });
    expect(invalidReg.status).toBe(400);
    expect(invalidReg.body.success).toBe(false);
    expect(invalidReg.body.error.code).toBe("VALIDATION_ERROR");

    const invalidChat = await request(app).post("/api/ai/chat").send({
      message: "   ",
    });
    expect(invalidChat.status).toBe(400);
    expect(invalidChat.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("3. Danh mục 65 địa điểm Việt Nam & Yêu thích (Favorites)", async () => {
    const listRes = await request(app).get("/api/destinations");
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.total).toBe(65);
    expect(listRes.body.data.items).toHaveLength(65);
    expect(listRes.body.data.items[0].imageUrl).toMatch(/^(\/images\/|https?:\/\/)/);
    expect(Array.isArray(listRes.body.data.items[0].images)).toBe(true);
    expect(listRes.body.data.items[0].images.length).toBeGreaterThanOrEqual(1);
    expect(listRes.body.data.items[0].fallbackImageUrl).toMatch(/^\/images\/fallbacks\//);

    const searchRes = await request(app).get("/api/destinations?search=ben%20tre");
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items.some((d: { id: string }) => d.id === "bentre")).toBe(true);

    // Đăng ký user & lưu yêu thích Bến Tre
    const reg = await request(app).post("/api/auth/register").send({
      email: "fav@tripmate.vn",
      password: "Password123!",
      fullName: "Lan Anh",
    });
    const token = reg.body.data.accessToken as string;

    const addFav = await request(app)
      .post("/api/favorites/bentre")
      .set("Authorization", `Bearer ${token}`)
      .send({ note: "Đi nghỉ dưỡng eco-resort cuối tuần" });
    expect(addFav.status).toBe(201);
    expect(addFav.body.data.favorite.destinationId).toBe("bentre");

    const detail = await request(app)
      .get("/api/destinations/bentre")
      .set("Authorization", `Bearer ${token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.destination.isFavorite).toBe(true);
  });

  it("4. Chống IDOR (chặn User B truy cập Trip/threadId của User A) & Bảo toàn userEdits không bị AI ghi đè", async () => {
    const regA = await request(app).post("/api/auth/register").send({
      email: "userA@tripmate.vn",
      password: "Password123!",
      fullName: "User A",
    });
    const tokenA = regA.body.data.accessToken as string;

    const regB = await request(app).post("/api/auth/register").send({
      email: "userB@tripmate.vn",
      password: "Password123!",
      fullName: "User B",
    });
    const tokenB = regB.body.data.accessToken as string;

    const sendChatSpy = vi
      .spyOn(aiProxyService, "sendChat")
      .mockResolvedValueOnce(makeMockAIResponse({ itinerary_markdown: "# Lịch trình Đà Lạt v1" }))
      .mockResolvedValueOnce(makeMockAIResponse({ itinerary_markdown: "# Lịch trình Đà Lạt v2 (AI mới cập nhật)" }));

    // User A tạo chuyến đi qua AI Proxy
    const chat1 = await request(app)
      .post("/api/ai/chat")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ message: "Lập kế hoạch Đà Lạt 3 ngày 2 đêm 8 triệu từ TP.HCM" });

    expect(chat1.status).toBe(200);
    const tripIdA = chat1.body.data.tripId as string;
    const threadIdA = chat1.body.data.ai.thread_id as string;
    expect(tripIdA).toBeTruthy();

    // --- KIỂM TRA CHỐNG IDOR ---
    const stealGet = await request(app)
      .get(`/api/trips/${tripIdA}`)
      .set("Authorization", `Bearer ${tokenB}`);
    expect(stealGet.status).toBe(403);

    const stealEdit = await request(app)
      .patch(`/api/trips/${tripIdA}/edits`)
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ customTitle: "Hacked Title" });
    expect(stealEdit.status).toBe(403);

    const stealDelete = await request(app)
      .delete(`/api/trips/${tripIdA}`)
      .set("Authorization", `Bearer ${tokenB}`);
    expect(stealDelete.status).toBe(403);

    const stealChatByThread = await request(app)
      .post("/api/ai/chat")
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ threadId: threadIdA, message: "Sửa chuyến đi của A" });
    expect(stealChatByThread.status).toBe(403);

    // --- KIỂM TRA TÁCH BẠCH userEdits KHÔNG BỊ AI GHI ĐÈ ---
    const badExpense = await request(app)
      .patch(`/api/trips/${tripIdA}/edits`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        actualExpenses: [
          { id: "e-bad", category: "Ăn uống", title: "Âm tiền", amountVnd: -50000, paidBy: "A" },
        ],
      });
    expect(badExpense.status).toBe(400);

    const manualEdit = await request(app)
      .patch(`/api/trips/${tripIdA}/edits`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        customTitle: "Kỷ niệm Đà Lạt của tụi mình",
        personalNotes: "Nhớ mang áo khoác gió và đặt bàn lẩu gà lá é trước.",
        checklist: [
          { id: "chk-1", label: "Đặt vé xe Limousine", category: "booking", completed: true },
        ],
        actualExpenses: [
          { id: "exp-1", category: "Di chuyển", title: "Cọc xe Limousine", amountVnd: 500_000, paidBy: "Minh" },
        ],
      });
    expect(manualEdit.status).toBe(200);
    expect(manualEdit.body.data.trip.userEdits.customTitle).toBe("Kỷ niệm Đà Lạt của tụi mình");

    // User A tiếp tục chat yêu cầu AI sửa lịch trình -> AI trả về bản v2
    const chat2 = await request(app)
      .post("/api/ai/chat")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ tripId: tripIdA, message: "Bỏ săn mây sáng ngày 2 giúp mình" });
    expect(chat2.status).toBe(200);
    expect(sendChatSpy).toHaveBeenCalledTimes(2);

    // Kiểm tra lại trong MongoDB: aiGenerated đã sang v2, nhưng userEdits GIỮ NGUYÊN 100%!
    const afterAI = await request(app)
      .get(`/api/trips/${tripIdA}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(afterAI.status).toBe(200);
    expect(afterAI.body.data.trip.aiGenerated.itineraryMarkdown).toContain("v2 (AI mới cập nhật)");
    expect(afterAI.body.data.trip.userEdits.customTitle).toBe("Kỷ niệm Đà Lạt của tụi mình");
    expect(afterAI.body.data.trip.userEdits.personalNotes).toBe(
      "Nhớ mang áo khoác gió và đặt bàn lẩu gà lá é trước."
    );
    expect(afterAI.body.data.trip.userEdits.checklist).toHaveLength(1);
    expect(afterAI.body.data.trip.userEdits.actualExpenses).toHaveLength(1);

    // --- KIỂM TRA CHIA SẺ CÔNG KHAI (ẩn chi tiêu cá nhân) ---
    const shareOn = await request(app)
      .post(`/api/trips/${tripIdA}/share`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ isPublic: true });
    expect(shareOn.status).toBe(200);
    const slug = shareOn.body.data.trip.sharing.shareSlug as string;
    expect(slug).toBeTruthy();

    const publicView = await request(app).get(`/api/public/trips/${slug}`);
    expect(publicView.status).toBe(200);
    expect(publicView.body.data.trip.userEdits.customTitle).toBe("Kỷ niệm Đà Lạt của tụi mình");
    expect(publicView.body.data.trip.userEdits.actualExpenses).toEqual([]);
  });
});
