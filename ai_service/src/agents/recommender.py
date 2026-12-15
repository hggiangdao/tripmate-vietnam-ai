from __future__ import annotations

import json
from typing import Any, Literal

from src.core.llm import chat_json
from src.core.models import (
    BudgetBreakdownItem,
    CandidateDestination,
    TravelPackage,
    TripState,
)
from src.tools.destinations import normalize_vi, resolve_origin


RECOMMENDER_SYSTEM_PROMPT = """Bạn là Agent 3 (Recommendation & Scoring Agent) của hệ thống AI Travel Recommendation & Planning Agent (Vietnam Edition).
Bạn nhận được dữ liệu 3 gói du lịch đã được tính sẵn chi phí thực tế (Tiết kiệm - Cân bằng - Trải nghiệm) và danh sách điểm đến bị loại do thời tiết/khoảng cách.

Nhiệm vụ của bạn:
1. Viết đoạn lời dẫn ngắn gọn, tự nhiên, thuyết phục bằng tiếng Việt (field "intro_message") tóm tắt kết quả lọc (nêu rõ nếu có điểm bị loại do mưa bão/quá xa) và mời người dùng bấm chọn 1 trong 3 gói.
2. Với mỗi gói ("budget", "balanced", "experience"), viết nội dung tư vấn sắc nét, thực tế bằng tiếng Việt:
   - "tagline": 1 câu khẩu hiệu ngắn (<= 12 từ).
   - "reason": 1-2 câu giải thích vì sao điểm đến và gói này hợp với yêu cầu của khách.
   - "pros": mảng 2-3 ưu điểm rõ ràng, cụ thể.
   - "cons": mảng 1-2 nhược điểm trung thực (VD: ngồi xe hơi lâu, vượt ngân sách nhẹ, trưa hơi nắng...).

QUAN TRỌNG: Không thay đổi tên điểm đến hay con số chi phí đã tính.
Trả về ĐÚNG 1 JSON object theo schema:
{
  "intro_message": string,
  "packages": {
    "budget": {"tagline": string, "reason": string, "pros": [string], "cons": [string]},
    "balanced": {"tagline": string, "reason": string, "pros": [string], "cons": [string]},
    "experience": {"tagline": string, "reason": string, "pros": [string], "cons": [string]}
  }
}"""


def _round_50k(amount: float) -> int:
    return int(round(amount / 50_000.0) * 50_000)


def _format_vnd_short(amount: int) -> str:
    if amount >= 1_000_000:
        tr = amount / 1_000_000
        return f"{tr:.1f} triệu".replace(".0 ", " ")
    return f"{amount:,}đ".replace(",", ".")


def _choose_transport(
    cand: CandidateDestination,
    tier: Literal["budget", "balanced", "experience"],
    origin_info: dict[str, Any],
    transport_pref: str,
) -> tuple[str, str, int, str]:
    """
    Trả về:
      (tên phương tiện, thời gian di chuyển, tổng chi phí khứ hồi / 1 người, mô tả chi tiết các chặng)
    Tự động cộng thêm chặng trung chuyển từ tỉnh xuất phát (VD: Đồng Tháp) ra sân bay đầu mối khi đi máy bay!
    """
    dest = cand.destination
    origin_hub = origin_info["hub"]
    origin_name = origin_info["name"]
    airport_name = origin_info.get("airport_name", "Sân bay đầu mối")
    transfer_h = float(origin_info.get("hub_transfer_hours", 0.0) or 0.0)
    transfer_cost_rt = int(origin_info.get("hub_transfer_cost_rt", 0) or 0)
    need_airport_feeder = not origin_info.get("has_airport", False) or transfer_h >= 1.5

    t_info = dest.get("transport_from", {}).get(origin_hub, {})
    road_h = cand.distance.road_hours if cand.distance.road_hours is not None else t_info.get("road_hours")
    flight_h = cand.distance.flight_hours if cand.distance.flight_hours is not None else t_info.get("flight_hours")
    road_cost = t_info.get("road_cost_rt")
    flight_cost = t_info.get("flight_cost_rt")

    pref_norm = normalize_vi(transport_pref or "")
    wants_flight = any(k in pref_norm for k in ["may bay", "bay"])
    wants_train = any(k in pref_norm for k in ["tau hoa", "tau lua", "di tau"])
    wants_mixed_flight_train = wants_flight and wants_train
    wants_road = any(k in pref_norm for k in ["xe", "limousine", "o to"])

    def _build_train_result(hybrid_night_train: bool = False) -> tuple[str, str, int, str]:
        prefix = f"Xe {origin_name} → {airport_name} + " if (need_airport_feeder and transfer_cost_rt > 0) else ""
        # Kết hợp bay chặng dài Bắc-Nam + tàu hỏa đêm chặng Hà Nội <-> Lào Cai (hợp lý nhất cho Sa Pa)
        if hybrid_night_train and dest["id"] == "sapa" and origin_hub == "hcm":
            f_cost = int(flight_cost or 3_900_000) + 250_000
            total_cost = _round_50k(transfer_cost_rt + f_cost)
            return (
                f"{prefix}Máy bay SGN↔HAN + Tàu hỏa đêm Hà Nội ↔ Lào Cai",
                f"~{transfer_h + 2.2:.1f}h ra Hà Nội + ~8.0h tàu đêm (ngủ trên tàu)",
                total_cost,
                f"Chặng 1: {origin_name} ↔ {airport_name}; Chặng 2: Bay SGN ↔ HAN; Chặng 3: Tàu hỏa đêm Hà Nội ↔ Lào Cai + xe lên Sa Pa",
            )
        # Đi tàu hỏa xuyên suốt từ ga gần nhất (VD: Ga Sài Gòn / Ga Hà Nội)
        h = float(road_h or (34.0 if origin_hub == "hcm" and dest["region"] in ("Miền Bắc", "Tây Bắc", "Đông Bắc") else 12.0))
        train_cost = _round_50k(max(700_000, min(3_400_000, int(h * 95_000))))
        feeder_cost = transfer_cost_rt if need_airport_feeder else 0
        total_cost = _round_50k(train_cost + feeder_cost)
        station = "Ga Sài Gòn" if origin_hub == "hcm" else ("Ga Hà Nội" if origin_hub == "hanoi" else "Ga Đà Nẵng")
        feeder_txt = f"Xe {origin_name} → {station} + " if feeder_cost > 0 else ""
        extra_sapa = " + xe bus Lào Cai ↔ Sa Pa" if dest["id"] == "sapa" else ""
        return (
            f"{feeder_txt}Tàu hỏa khứ hồi{extra_sapa}",
            f"~{transfer_h + h:.1f} giờ tàu hỏa/lượt",
            total_cost,
            f"Chặng 1: {origin_name} ↔ {station} (~{_format_vnd_short(feeder_cost)}/người); Chặng 2: Tàu hỏa giường nằm mềm khứ hồi{extra_sapa} (~{_format_vnd_short(train_cost)}/người)",
        )

    def _build_flight_result() -> tuple[str, str, int, str]:
        f_h = float(flight_h or 1.5)
        f_cost = int(flight_cost or 2_500_000)
        if need_airport_feeder and transfer_cost_rt > 0:
            total_h = round(transfer_h + f_h, 1)
            total_cost = _round_50k(transfer_cost_rt + f_cost)
            mode = f"Xe từ {origin_name} → {airport_name} + Máy bay khứ hồi"
            time_str = f"~{transfer_h:.1f}h xe + ~{f_h:.1f}h bay/nối chặng (tổng ~{total_h:.1f}h)"
            leg_note = (
                f"Chặng 1: Xe {origin_name} ↔ {airport_name} (~{_format_vnd_short(transfer_cost_rt)}/người khứ hồi); "
                f"Chặng 2: Máy bay & trung chuyển tới {dest['name']} (~{_format_vnd_short(f_cost)}/người khứ hồi)"
            )
            return (mode, time_str, total_cost, leg_note)
        mode = "Máy bay khứ hồi + xe đưa đón" if tier == "experience" else "Máy bay khứ hồi"
        time_str = f"~{f_h:.1f} giờ bay/nối chặng"
        leg_note = f"Khứ hồi từ {origin_name} ({airport_name}) → {dest['name']}"
        return (mode, time_str, f_cost, leg_note)

    def _build_road_result() -> tuple[str, str, int, str]:
        h = float(road_h or 4.0)
        # Nếu đi từ tỉnh lẻ, điều chỉnh chi phí đường bộ theo giờ chạy thực tế (OSRM từ đúng tọa độ tỉnh)
        ref_h = float(t_info.get("road_hours") or h or 4.0)
        ref_cost = int(road_cost or max(350_000, int(h * 110_000)))
        scaled_cost = int(ref_cost * max(0.8, min(1.8, h / max(1.0, ref_h))))
        if tier == "budget":
            c = _round_50k(scaled_cost * 0.85)
            return (f"Xe khách giường nằm/ghế ngồi từ {origin_name}", f"~{h:.1f} giờ đường bộ", c, f"Đi thẳng đường bộ {origin_name} ↔ {dest['name']}")
        if tier == "balanced":
            c = _round_50k(scaled_cost * 1.15)
            return (f"Xe Limousine VIP từ {origin_name}", f"~{h:.1f} giờ đường bộ", c, f"Limousine khứ hồi {origin_name} ↔ {dest['name']}")
        c = _round_50k(scaled_cost * 1.55)
        return (f"Xe riêng / Limousine cao cấp từ {origin_name}", f"~{max(1.0, h * 0.9):.1f} giờ đường bộ", c, f"Xe cao cấp khứ hồi {origin_name} ↔ {dest['name']}")

    # Khi khách muốn cân nhắc CẢ tàu hỏa LẪN máy bay -> phân bổ khác nhau cho từng gói để dễ so sánh!
    if wants_mixed_flight_train or wants_train:
        if tier == "budget":
            # Gói Tiết kiệm: Tàu hỏa (rẻ hơn, trải nghiệm đường sắt)
            return _build_train_result(hybrid_night_train=False)
        if tier == "balanced":
            # Gói Cân bằng: Nếu đi Sa Pa từ miền Nam -> Bay + Tàu đêm Hà Nội-Lào Cai; các tuyến khác -> Máy bay
            if dest["id"] == "sapa" and origin_hub == "hcm":
                return _build_train_result(hybrid_night_train=True)
            return _build_flight_result() if flight_h is not None else _build_train_result(hybrid_night_train=False)
        # Gói Trải nghiệm: Máy bay khứ hồi nhanh nhất để làm đối trọng so sánh rõ rệt với tàu hỏa
        return _build_flight_result() if flight_h is not None else _build_road_result()

    # Chỉ có đường bay
    if road_h is None and flight_h is not None:
        return _build_flight_result()

    # Chỉ có đường bộ
    if flight_h is None:
        return _build_road_result()

    # Có cả đường bộ và đường bay
    if tier == "experience" or wants_flight or (road_h is not None and road_h > 10.0 and not wants_road):
        return _build_flight_result()
    if tier == "balanced" and road_h is not None and road_h <= 7.5:
        return _build_road_result()
    if tier == "budget" and road_h is not None and road_h <= 12.0:
        return _build_road_result()

    return _build_flight_result()


def estimate_trip_cost(
    cand: CandidateDestination,
    tier: Literal["budget", "balanced", "experience"],
    duration_days: int,
    travelers: int,
    budget_vnd: int,
    origin_info: dict[str, Any],
    transport_pref: str,
) -> TravelPackage:
    """
    EstimateTripCostSkill:
    Tính chi phí thực tế theo từng hạng mục (đủ cả chặng trung chuyển từ tỉnh lên sân bay nếu có).
    """
    dest = cand.destination
    nights = max(1, duration_days - 1) if duration_days > 1 else 0
    rooms = max(1, (travelers + 1) // 2)

    transport_mode, travel_time, transport_pp, transport_leg_note = _choose_transport(
        cand, tier, origin_info, transport_pref
    )
    transport_total = _round_50k(transport_pp * travelers)

    daily_base = dest["daily_cost_vnd"][tier]
    # Tách daily_base thành lưu trú (theo phòng/đêm) + ăn uống & tham quan (theo người/ngày)
    if tier == "budget":
        tier_label = "Gói Tiết kiệm"
        accom_type = "Homestay / Khách sạn 2★ sạch đẹp"
        room_night_rate = _round_50k(daily_base * 0.65)
        food_pp_day = _round_50k(daily_base * 0.30)
        activity_pp_day = _round_50k(daily_base * 0.15)
    elif tier == "balanced":
        tier_label = "Gói Cân bằng"
        accom_type = "Khách sạn Boutique 3–4★ / Homestay view đẹp"
        room_night_rate = _round_50k(daily_base * 0.80)
        food_pp_day = _round_50k(daily_base * 0.32)
        activity_pp_day = _round_50k(daily_base * 0.16)
    else:
        tier_label = "Gói Trải nghiệm"
        accom_type = "Resort / Khách sạn 4–5★ cao cấp"
        room_night_rate = _round_50k(daily_base * 0.90)
        food_pp_day = _round_50k(daily_base * 0.25)
        activity_pp_day = _round_50k(daily_base * 0.15)

    accom_total = _round_50k(room_night_rate * nights * rooms)
    food_total = _round_50k(food_pp_day * duration_days * travelers)
    activity_total = _round_50k(activity_pp_day * duration_days * travelers)
    total_vnd = transport_total + accom_total + food_total + activity_total
    per_person = _round_50k(total_vnd / max(1, travelers))

    diff = budget_vnd - total_vnd
    if diff >= 300_000:
        budget_status = f"Tiết kiệm được ~{_format_vnd_short(diff)} so với ngân sách"
    elif diff >= -250_000:
        budget_status = "Vừa khít ngân sách dự kiến"
    else:
        budget_status = f"Vượt ngân sách ~{_format_vnd_short(abs(diff))}"

    weather_icon = {"good": "☀️", "caution": "🌦️", "bad": "⛈️"}[cand.weather.status]
    weather_badge = f"{weather_icon} {cand.weather.summary}"

    breakdown = [
        BudgetBreakdownItem(
            category="Di chuyển khứ hồi (đủ chặng)",
            amount_vnd=transport_total,
            note=f"{transport_leg_note} ({travelers} người)",
        ),
        BudgetBreakdownItem(
            category=f"Lưu trú ({nights} đêm)" if nights else "Nghỉ trưa / Lưu trú",
            amount_vnd=accom_total,
            note=f"{accom_type} ({rooms} phòng)",
        ),
        BudgetBreakdownItem(
            category="Ăn uống & Cà phê",
            amount_vnd=food_total,
            note=f"Đặc sản địa phương ({duration_days} ngày × {travelers} người)",
        ),
        BudgetBreakdownItem(
            category="Tham quan, di chuyển nội bộ & dự phòng",
            amount_vnd=activity_total,
            note="Vé tham quan, thuê xe máy/taxi",
        ),
    ]

    return TravelPackage(
        tier=tier,
        tier_label=tier_label,
        destination_id=dest["id"],
        destination_name=dest["name"],
        province=dest["province"],
        recommended=(tier == "balanced"),
        tagline=dest["description"][:85],
        reason=", ".join(cand.notes[:2]) or dest["description"],
        transport_mode=transport_mode,
        travel_time=travel_time,
        accommodation_type=accom_type,
        estimated_total_vnd=total_vnd,
        per_person_vnd=per_person,
        budget_status=budget_status,
        weather_badge=weather_badge,
        highlights=dest.get("highlights", [])[:4],
        pros=[
            f"Phù hợp lịch {duration_days} ngày",
            f"Đặc sản nổi bật: {', '.join(dest.get('signature_foods', [])[:2])}",
        ],
        cons=[f"Di chuyển {travel_time}"],
        cost_breakdown=breakdown,
    )


def _select_three_candidates(
    candidates: list[CandidateDestination],
    preferred_destination: str | None,
    duration_days: int,
    travelers: int,
    budget_vnd: int,
    origin_info: dict[str, Any],
    transport_pref: str,
) -> dict[Literal["budget", "balanced", "experience"], CandidateDestination]:
    if not candidates:
        raise ValueError("Không có ứng viên điểm đến nào để đề xuất.")

    # Nếu user chỉ đích danh 1 điểm đến -> tạo 3 gói Tiết kiệm/Cân bằng/Trải nghiệm cho chính điểm đó
    pref_norm = normalize_vi(preferred_destination or "")
    if pref_norm:
        exact = next(
            (c for c in candidates if pref_norm in normalize_vi(c.destination["name"]) or c.destination["id"] == pref_norm),
            None,
        )
        if exact:
            return {"budget": exact, "balanced": exact, "experience": exact}

    if len(candidates) == 1:
        return {"budget": candidates[0], "balanced": candidates[0], "experience": candidates[0]}
    if len(candidates) == 2:
        return {"budget": candidates[0], "balanced": candidates[0], "experience": candidates[1]}

    # Tính trước chi phí từng ứng viên để ghép đúng điểm cho đúng phân khúc
    budget_ranked = sorted(
        candidates,
        key=lambda c: estimate_trip_cost(
            c, "budget", duration_days, travelers, budget_vnd, origin_info, transport_pref
        ).estimated_total_vnd,
    )
    budget_cand = budget_ranked[0]

    remaining = [c for c in candidates if c.destination["id"] != budget_cand.destination["id"]]
    # Balanced: chọn điểm có điểm khớp cao nhất và chi phí gần budget_vnd nhất
    balanced_cand = sorted(
        remaining,
        key=lambda c: (
            abs(
                estimate_trip_cost(
                    c, "balanced", duration_days, travelers, budget_vnd, origin_info, transport_pref
                ).estimated_total_vnd
                - budget_vnd
            )
            / max(1, budget_vnd)
            - c.match_score / 120.0
        ),
    )[0]

    remaining_exp = [
        c
        for c in remaining
        if c.destination["id"] != balanced_cand.destination["id"]
    ]
    # Experience: ưu tiên điểm có resort/đảo/trải nghiệm cao cấp hoặc chi phí experience cao
    exp_cand = sorted(
        remaining_exp,
        key=lambda c: (
            c.destination["daily_cost_vnd"]["experience"]
            + (600_000 if any(t in c.destination["tags"] for t in ("nghỉ dưỡng", "đảo", "sang trọng")) else 0)
        ),
        reverse=True,
    )[0]

    return {
        "budget": budget_cand,
        "balanced": balanced_cand,
        "experience": exp_cand,
    }


def recommender_agent(state: TripState) -> TripState:
    """
    Agent 3: Recommendation & Scoring Agent
    Skills: EstimateTripCostSkill, PackageComparisonFormatterSkill
    """
    state.agent_trace.append(
        "Agent 3: Recommendation & Scoring (EstimateTripCost + 3-Tier Package Formatter)"
    )

    req = state.requirements
    duration = req.duration_days or 3
    travelers = req.travelers or 2
    budget_vnd = req.budget_vnd or 8_000_000
    origin_info = resolve_origin(req.origin)

    chosen_map = _select_three_candidates(
        candidates=state.candidates,
        preferred_destination=req.preferred_destination,
        duration_days=duration,
        travelers=travelers,
        budget_vnd=budget_vnd,
        origin_info=origin_info,
        transport_pref=req.transport_pref or "",
    )

    tiers: list[Literal["budget", "balanced", "experience"]] = ["budget", "balanced", "experience"]
    packages = [
        estimate_trip_cost(
            cand=chosen_map[t],
            tier=t,
            duration_days=duration,
            travelers=travelers,
            budget_vnd=budget_vnd,
            origin_info=origin_info,
            transport_pref=req.transport_pref or "",
        )
        for t in tiers
    ]

    if state.language == "en":
        en_tier_labels = {
            "budget": "Budget Package",
            "balanced": "Balanced Package",
            "experience": "Experience Package",
        }
        for p in packages:
            p.tier_label = en_tier_labels.get(p.tier, p.tier_label)

    # PackageComparisonFormatterSkill: gọi LLM làm mượt phần lý do, ưu/nhược điểm & lời dẫn
    prompt_payload = {
        "language": state.language,
        "user_requirements": req.model_dump(),
        "filtered_out_destinations": [f.model_dump() for f in state.filtered_out],
        "packages_computed": [
            {
                "tier": p.tier,
                "tier_label": p.tier_label,
                "destination": p.destination_name,
                "province": p.province,
                "transport": p.transport_mode,
                "travel_time": p.travel_time,
                "accommodation": p.accommodation_type,
                "estimated_total_vnd": p.estimated_total_vnd,
                "budget_status": p.budget_status,
                "weather": p.weather_badge,
                "highlights": p.highlights,
                "signature_foods": chosen_map[p.tier].destination.get("signature_foods", []),
            }
            for p in packages
        ],
    }

    if state.language == "en":
        intro_message = (
            f"I've screened our 65 Vietnam destinations with live weather forecasts and travel distances "
            f"from **{origin_info['name']}** for **{duration} days**, **{travelers} travelers** "
            f"(budget **{_format_vnd_short(budget_vnd)}**). Compare these **3 tailored packages** and pick one:"
        )
        rec_sys_prompt = (
            RECOMMENDER_SYSTEM_PROMPT
            + "\n\nIMPORTANT: The user's language is ENGLISH. Write `intro_message`, `tagline`, `reason`, `pros`, and `cons` ENTIRELY in natural, concise ENGLISH."
        )
    else:
        intro_message = (
            f"Mình đã sàng lọc kho điểm đến Việt Nam kèm kiểm tra thời tiết (Open-Meteo) và khoảng cách (OSRM) "
            f"từ **{origin_info['name']}** cho lịch **{duration} ngày**, **{travelers} người** "
            f"(ngân sách **{_format_vnd_short(budget_vnd)}**). Dưới đây là **3 phương án** để bạn so sánh và chọn:"
        )
        rec_sys_prompt = RECOMMENDER_SYSTEM_PROMPT

    try:
        llm_out = chat_json(
            rec_sys_prompt,
            json.dumps(prompt_payload, ensure_ascii=False, indent=2),
            temperature=0.35,
        )
        if llm_out.get("intro_message"):
            intro_message = str(llm_out["intro_message"]).strip()
        pkg_texts = llm_out.get("packages") or {}
        for pkg in packages:
            info = pkg_texts.get(pkg.tier) or {}
            if info.get("tagline"):
                pkg.tagline = str(info["tagline"]).strip()
            if info.get("reason"):
                pkg.reason = str(info["reason"]).strip()
            if isinstance(info.get("pros"), list) and info["pros"]:
                pkg.pros = [str(x).strip() for x in info["pros"][:3]]
            if isinstance(info.get("cons"), list) and info["cons"]:
                pkg.cons = [str(x).strip() for x in info["cons"][:2]]
    except Exception:
        pass

    state.packages = packages
    state.stage = "awaiting_package_choice"
    state.assistant_reply = intro_message
    return state

