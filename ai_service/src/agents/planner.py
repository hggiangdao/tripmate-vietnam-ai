from __future__ import annotations

import json

from src.core.llm import chat_text
from src.core.models import TripState
from src.tools.destinations import find_destination_by_name, resolve_origin
from src.tools.places import search_live_places_for_trip


PLANNER_SYSTEM_PROMPT = """Bạn là Agent 4 (Itinerary Planner Agent) của hệ thống AI Travel Recommendation & Planning Agent (Vietnam Edition).
Nhiệm vụ của bạn là lập lịch trình du lịch Việt Nam THỰC TẾ, CHI TIẾT TỪNG KHOẢN CHI PHÍ, DỄ ÁP DỤNG bằng tiếng Việt đẹp mắt (Markdown).

Yêu cầu bắt buộc:
1. **BẮT BUỘC tính đủ TẤT CẢ CÁC CHẶNG di chuyển từ ĐÚNG điểm xuất phát của khách (`origin_info.name`) đến tận điểm đến (`selected_package.destination_name`):**
   - **TUYỆT ĐỐI KHÔNG** bỏ qua chặng từ tỉnh của khách ra sân bay (VD: khách ở **Đồng Tháp** đi **Sa Pa** → BẮT BUỘC ghi đủ 3 chặng khứ hồi: **Chặng 1:** Xe khách/Limousine `Đồng Tháp ↔ Sân bay Tân Sơn Nhất (TP.HCM)`; **Chặng 2:** Máy bay `TP.HCM (SGN) ↔ Hà Nội (HAN)`; **Chặng 3:** Xe limousine/cabin `Nội Bài ↔ Sa Pa`).
   - Phải bám sát phương tiện thực tế hợp lý với số ngày đi (KHÔNG tự ý đề xuất đi tàu hỏa 2 ngày đêm xuyên Việt nếu khách chỉ có 3–4 ngày và có đường bay!).
   - Ghi rõ đơn giá × số người × 2 lượt (khứ hồi) cho **từng chặng**, không bao giờ chỉ tính 1 lượt!
2. **Ghi rõ chi phí cụ thể ngay bên cạnh TỪNG HẠNG MỤC & TỪNG HOẠT ĐỘNG (VNĐ):**
   - Trong mục **Lưu trú**: gợi ý **2–3 khách sạn/homestay/resort thực tế** từ dữ liệu Tavily kèm **mức giá/đêm** và **tổng tiền cho số đêm** (VD: `~850.000đ/đêm × 2 đêm = 1.700.000đ`).
   - Trong **Lịch trình từng ngày (Sáng / Trưa / Chiều / Tối)**: MỖI quán ăn, quán café, vé tham quan, thuê xe đều phải gắn mức giá ước tính cụ thể ngay sau nó (VD: *Ăn bánh căn (`~120.000đ / 2 người`)*, *Vé tham quan (`~100.000đ/người × 2 = 200.000đ`)*, *Café ngắm view (`~130.000đ / 2 người`)*).
   - Cuối mỗi ngày bắt buộc có dòng tổng kết nhỏ: **`💰 Tạm tính chi phí ăn chơi & đi lại Ngày X: ~...đ`** (chưa tính tiền vé khứ hồi & tiền phòng).
3. Sắp xếp các điểm trong cùng buổi gần nhau về mặt địa lý để không chạy ngược đường.
4. **BudgetReconcilerSkill**: Mục 4 phải là **Bảng dự trù ngân sách chi tiết từng khoản** gồm 4 cột: `Hạng mục | Chi tiết đơn giá × số lượng | Thành tiền (VNĐ) | Ghi chú` — tách rõ **từng chặng di chuyển khứ hồi** (chặng trung chuyển từ tỉnh ra sân bay + vé máy bay/xe chính + xe trung chuyển tới điểm đến), Lưu trú, Thuê xe/di chuyển nội bộ, Ăn uống & Café, Vé tham quan, Dự phòng; cộng tổng **khớp toán học chính xác** cho cả **tổng số người** lẫn **bình quân/người**, và so sánh rõ với ngân sách mục tiêu (`budget_vnd`)!
5. Nếu có `latest_modification` (yêu cầu chỉnh sửa từ người dùng trên lịch trình cũ):
   - **GIỮ NGUYÊN** các phần người dùng không yêu cầu đổi.
   - Chỉ điều chỉnh chính xác phần khách yêu cầu, tính lại giá của những khoản thay đổi và ghi rõ 1 mục ngắn đầu bài: **"✨ Các điểm đã điều chỉnh theo yêu cầu của bạn"**.
6. Kết thúc bằng 1 câu hỏi ngắn mời khách nếu muốn tinh chỉnh thêm (giảm ngân sách, đổi giờ, đổi khách sạn, thêm/bớt địa điểm...).

Cấu trúc Markdown chuẩn:
# 🗺️ Kế hoạch du lịch [Điểm đến] — [Số ngày] ngày [Số đêm] đêm ([Tên gói])
## 1. Tổng quan chuyến đi & Thời tiết
## 2. Chi tiết các chặng di chuyển từ [Điểm xuất phát] & Gợi ý lưu trú kèm giá thực tế
## 3. Lịch trình chi tiết từng ngày (Kèm chi phí từng hoạt động)
(### Ngày 1: ... / ### Ngày 2: ... với Sáng / Trưa / Chiều / Tối + 💰 Tạm tính chi phí Ngày X)
## 4. Bảng dự trù ngân sách chi tiết từng khoản (VNĐ)
## 5. Lưu ý & Mẹo tối ưu chi phí"""


def planner_agent(state: TripState) -> TripState:
    """
    Agent 4: Itinerary Planner Agent
    Skills: LivePlaceSearchSkill (Tavily), DayByDaySchedulerSkill, BudgetReconcilerSkill
    """
    pkg = state.selected_package
    if pkg is None and state.packages:
        pkg = next((p for p in state.packages if p.tier == "balanced"), state.packages[0])
        state.selected_package = pkg

    if pkg is None:
        state.assistant_reply = "Bạn hãy chọn 1 trong 3 gói đề xuất trước để mình lập lịch trình chi tiết nhé!"
        return state

    req = state.requirements
    is_modification = bool(state.latest_modification and state.itinerary_markdown)

    # LivePlaceSearchSkill: gọi Tavily lần đầu cho gói đã chọn (hoặc khi đổi phong cách lưu trú)
    need_live_search = not state.live_places_context or (
        is_modification and any(k in state.latest_modification.lower() for k in ("khách sạn", "homestay", "resort", "quán", "cafe", "cà phê"))
    )
    if need_live_search:
        state.agent_trace.append("Agent 4: Itinerary Planner (Tavily LivePlaceSearch + Scheduler + BudgetReconciler)")
        state.live_places_context = search_live_places_for_trip(
            destination_name=pkg.destination_name,
            accommodation_type=req.accommodation_style or pkg.accommodation_type,
            interests=req.interests,
        )
    else:
        state.agent_trace.append("Agent 4: Itinerary Planner (DayByDayScheduler + BudgetReconciler)")

    dest_meta = find_destination_by_name(pkg.destination_id) or {}
    origin_info = resolve_origin(req.origin)
    duration = req.duration_days or 3
    nights = max(0, duration - 1)

    payload = {
        "mode": "modify_existing_itinerary" if is_modification else "create_new_itinerary",
        "origin_info": origin_info,
        "requirements": req.model_dump(),
        "duration_text": f"{duration} ngày {nights} đêm" if nights else f"{duration} ngày",
        "selected_package": pkg.model_dump(),
        "destination_local_knowledge": {
            "highlights": dest_meta.get("highlights", pkg.highlights),
            "signature_foods": dest_meta.get("signature_foods", []),
            "description": dest_meta.get("description", ""),
        },
        "live_tavily_places": state.live_places_context,
        "previous_itinerary": state.itinerary_markdown if is_modification else None,
        "latest_modification": state.latest_modification if is_modification else None,
        "all_modifications_so_far": state.modification_history,
    }

    planner_sys_prompt = PLANNER_SYSTEM_PROMPT
    if state.language == "en":
        planner_sys_prompt += (
            "\n\nIMPORTANT: The user's language is ENGLISH. Write the ENTIRE Markdown itinerary, "
            "all section titles (Overview & Weather, Transport & Stays, Day 1 / Day 2... with Morning / Lunch / Afternoon / Evening, "
            "Itemized Budget Table, and Tips) in clear, natural ENGLISH. Keep prices in VND (e.g., 1,200,000 VND)."
        )

    user_prompt = (
        (
            "Create (or update) a detailed Vietnam travel itinerary in ENGLISH based on this verified data:\n\n"
            if state.language == "en"
            else "Hãy tạo (hoặc cập nhật) lịch trình du lịch chi tiết dựa trên dữ liệu chuẩn sau:\n\n"
        )
        + json.dumps(payload, ensure_ascii=False, indent=2)
    )

    try:
        itinerary_md = chat_text(
            system_prompt=planner_sys_prompt,
            user_prompt=user_prompt,
            temperature=0.35,
            max_tokens=3600,
        )
        # Dọn thẻ <think> nếu model reasoning (VD: Qwen3) trả kèm suy nghĩ nội bộ
        import re
        itinerary_md = re.sub(r"<think>.*?</think>", "", itinerary_md, flags=re.DOTALL).strip()
    except Exception as exc:
        print(f"[Planner] LLM fallback active (internal log only): {exc}", flush=True)
        highlights = list(dest_meta.get("highlights", pkg.highlights) or [pkg.destination_name])
        foods = list(dest_meta.get("signature_foods", []) or ["Đặc sản địa phương"])

        def _fmt_vnd(n: int) -> str:
            return f"{int(round(n / 10000) * 10000):,}đ".replace(",", ".")

        travelers = max(1, req.travelers)
        rooms = max(1, (travelers + 1) // 2)
        transport_total = pkg.cost_breakdown[0].amount_vnd if len(pkg.cost_breakdown) > 0 else 600_000
        accom_total = pkg.cost_breakdown[1].amount_vnd if len(pkg.cost_breakdown) > 1 else 800_000
        food_total = pkg.cost_breakdown[2].amount_vnd if len(pkg.cost_breakdown) > 2 else 900_000
        activity_total = pkg.cost_breakdown[3].amount_vnd if len(pkg.cost_breakdown) > 3 else 500_000

        transport_pp_oneway = transport_total / (travelers * 2)
        room_per_night = accom_total / max(1, nights * rooms) if nights else accom_total
        food_per_day = food_total / max(1, duration)
        breakfast_cost = food_per_day * 0.20
        lunch_cost = food_per_day * 0.30
        cafe_cost = food_per_day * 0.18
        dinner_cost = food_per_day * 0.32
        bike_per_day = 150_000 * max(1, (travelers + 1) // 2)
        ticket_per_day = max(0, (activity_total - bike_per_day * duration) / max(1, duration))

        day_sections = []
        for d_idx in range(1, duration + 1):
            spot1 = highlights[((d_idx - 1) * 2) % len(highlights)]
            spot2 = highlights[((d_idx - 1) * 2 + 1) % len(highlights)]
            food1 = foods[((d_idx - 1) * 2) % len(foods)]
            food2 = foods[((d_idx - 1) * 2 + 1) % len(foods)]
            day_subtotal = food_per_day + bike_per_day + ticket_per_day

            if d_idx == 1:
                morning = (
                    f"Xuất phát từ **{req.origin}** bằng {pkg.transport_mode} ({pkg.travel_time}), "
                    f"nhận xe máy (`~{_fmt_vnd(bike_per_day)}/ngày`), ăn sáng nhẹ (`~{_fmt_vnd(breakfast_cost)}`) và ghé **{spot1}**."
                )
            elif d_idx == duration:
                morning = (
                    f"Ăn sáng thong thả (`~{_fmt_vnd(breakfast_cost)}`), ghé **{spot1}** và mua đặc sản địa phương làm quà."
                )
            else:
                morning = (
                    f"Ăn sáng (`~{_fmt_vnd(breakfast_cost)}`), di chuyển khám phá & chụp ảnh tại **{spot1}** "
                    f"(`Vé/chi phí phát sinh: ~{_fmt_vnd(ticket_per_day)}`)."
                )

            if d_idx == duration:
                evening = f"Trả phòng, ăn nhẹ (`~{_fmt_vnd(dinner_cost * 0.6)}`) và lên xe về lại **{req.origin}**."
            else:
                evening = f"Dạo phố về đêm, thưởng thức **{food2}** (`~{_fmt_vnd(dinner_cost)}`) cùng ăn vặt địa phương."

            day_sections.append(
                f"### Ngày {d_idx}\n"
                f"- **Sáng:** {morning}\n"
                f"- **Trưa:** Thưởng thức đặc sản **{food1}** (`~{_fmt_vnd(lunch_cost)} / {travelers} người`) và nghỉ trưa.\n"
                f"- **Chiều:** Check-in **{spot2}**, nghỉ chân quán café view đẹp (`~{_fmt_vnd(cafe_cost)} / {travelers} người`).\n"
                f"- **Tối:** {evening}\n"
                f"- **💰 Tạm tính ăn uống & đi lại Ngày {d_idx}:** `~{_fmt_vnd(day_subtotal)}`"
            )

        days_md = "\n\n".join(day_sections)
        budget_target = req.budget_vnd or pkg.estimated_total_vnd
        diff = budget_target - pkg.estimated_total_vnd
        diff_note = (
            f"Còn dư ~{_fmt_vnd(diff)} so với ngân sách {_fmt_vnd(budget_target)}"
            if diff >= 0
            else f"Vượt ~{_fmt_vnd(abs(diff))} so với ngân sách {_fmt_vnd(budget_target)}"
        )

        itinerary_md = (
            f"# 🗺️ Kế hoạch du lịch {pkg.destination_name} — {duration} ngày {nights} đêm ({pkg.tier_label})\n\n"
            f"## 1. Tổng quan chuyến đi & Thời tiết\n"
            f"- **Hành trình:** {req.origin} → {pkg.destination_name} ({pkg.province})\n"
            f"- **Thời tiết dự kiến:** {pkg.weather_badge}\n"
            f"- **Số người:** {travelers} người • **Tổng chi phí dự kiến:** **{_fmt_vnd(pkg.estimated_total_vnd)}** (~{_fmt_vnd(pkg.per_person_vnd)}/người — *{diff_note}*)\n\n"
            f"## 2. Chi tiết di chuyển & Gợi ý lưu trú kèm giá\n"
            f"- **Di chuyển khứ hồi:** {pkg.transport_mode} ({pkg.travel_time}) — `~{_fmt_vnd(transport_pp_oneway)}/người/lượt × {travelers} người × 2 lượt = {_fmt_vnd(transport_total)}`\n"
            f"- **Di chuyển nội bộ:** Thuê xe máy + xăng — `~{_fmt_vnd(bike_per_day)}/ngày × {duration} ngày = {_fmt_vnd(bike_per_day * duration)}`\n"
            f"- **Lưu trú ({nights} đêm):** {pkg.accommodation_type} — `~{_fmt_vnd(room_per_night)}/đêm × {nights} đêm × {rooms} phòng = {_fmt_vnd(accom_total)}`\n\n"
            f"## 3. Lịch trình chi tiết từng ngày (Kèm chi phí từng hoạt động)\n\n{days_md}\n\n"
            f"## 4. Bảng dự trù ngân sách chi tiết từng khoản (VNĐ)\n"
            f"| Hạng mục | Chi tiết đơn giá × số lượng | Thành tiền (VNĐ) | Ghi chú |\n"
            f"| :--- | :--- | ---: | :--- |\n"
            f"| 🚐 Di chuyển khứ hồi | ~{_fmt_vnd(transport_pp_oneway)} × {travelers} người × 2 lượt | {_fmt_vnd(transport_total)} | {pkg.transport_mode} |\n"
            f"| 🏨 Lưu trú ({nights} đêm) | ~{_fmt_vnd(room_per_night)}/đêm × {nights} đêm × {rooms} phòng | {_fmt_vnd(accom_total)} | {pkg.accommodation_type} |\n"
            f"| 🍜 Ăn uống & Café ({duration} ngày) | ~{_fmt_vnd(food_per_day)}/ngày × {duration} ngày | {_fmt_vnd(food_total)} | Sáng, trưa, café, tối cho {travelers} người |\n"
            f"| 🛵 Thuê xe, vé tham quan & dự phòng | ~{_fmt_vnd(activity_total / max(1, duration))}/ngày × {duration} ngày | {_fmt_vnd(activity_total)} | Thuê xe máy, xăng, vé vào cổng |\n"
            f"| **💰 TỔNG CỘNG** | **Bình quân ~{_fmt_vnd(pkg.per_person_vnd)}/người** | **{_fmt_vnd(pkg.estimated_total_vnd)}** | **{diff_note}** |\n\n"
            f"## 5. Lưu ý & Mẹo tối ưu chi phí\n"
            f"- Mang theo áo khoác mỏng/ô dù nhẹ nếu thời tiết có mưa rào bất chợt.\n"
            f"- Bạn muốn cắt giảm hạng mục nào, đổi khách sạn hay thêm/bớt địa điểm cứ nhắn trực tiếp bên dưới nhé!"
        )

    state.itinerary_markdown = itinerary_md
    state.stage = "itinerary_ready"
    state.assistant_reply = itinerary_md
    return state

