from __future__ import annotations

import json
import re
from datetime import datetime
from typing import Any, Optional

from src.core.llm import chat_json
from src.core.models import TripState
from src.tools.destinations import (
    INTEREST_SYNONYMS,
    ORIGIN_ALIASES,
    ORIGIN_COORDS,
    load_destinations,
    normalize_vi,
    resolve_origin,
)


ORCHESTRATOR_SYSTEM_PROMPT = """Bạn là Agent 1 (Orchestrator & State Manager) của hệ thống AI Travel Recommendation & Planning Agent (Vietnam Edition).
Nhiệm vụ của bạn:
1. Phân tích tin nhắn mới nhất của người dùng dựa trên trạng thái hiện tại (current_stage, current_requirements, available_packages).
2. Xác định intent chính xác:
   - "ask_question": Khi người dùng ĐẶT CÂU HỎI TƯ VẤN / SO SÁNH / THẮC MẮC về phương án đang có (VD: "đi tàu hỏa có tốt hơn máy bay không?", "sao bạn không đề xuất tàu hỏa?", "mưa thì có nên đi không?", "đi tháng mấy đẹp nhất?"). Khi intent="ask_question", BẮT BUỘC viết câu trả lời tư vấn chi tiết, trung thực, thực tế bằng tiếng Việt vào `follow_up_reply` (phân tích rõ thời gian, chi phí, ưu/nhược điểm theo đúng tuyến của khách và gợi ý phương án thay thế hợp lý rồi hỏi khách có muốn cập nhật lại gói theo hướng đó không).
   - "select_package": Khi đang có 3 gói đề xuất và người dùng chọn 1 gói (VD: "chọn gói 2", "chốt Đà Lạt", "gói cân bằng", "đi Mũi Né").
   - "modify_itinerary": Khi đã có lịch trình (stage="itinerary_ready") và người dùng muốn chỉnh sửa lịch trình, đổi giờ, đổi khách sạn, giảm/tăng ngân sách, đổi phương tiện, thêm/bớt địa điểm...
   - "restart_search": Khi người dùng muốn tìm điểm đến mới HOẶC yêu cầu TẠO LẠI / CẬP NHẬT LẠI 3 gói với điều kiện mới (VD: "cho tui lại có cái bằng máy bay có cái bằng tàu hỏa", "đổi sang đi tàu hỏa giúp mình", "thay 1 gói bằng tàu hỏa", "thôi đổi sang điểm khác không mưa đi").
     * Lưu ý: Nếu khách muốn có CẢ máy bay LẪN tàu hỏa trong 3 gói để cân nhắc, đặt `intent = "restart_search"` và `extracted.transport_pref = "so sánh máy bay và tàu hỏa"`.
   - "provide_info": Khi người dùng cung cấp hoặc bổ sung thông tin chuyến đi (điểm đi, số ngày, ngân sách, số người, sở thích...).
   - "general_chat": Khi người dùng chỉ chào hỏi xã giao.
3. Trích xuất các trường yêu cầu mới được nhắc đến trong tin nhắn (chỉ điền trường CÓ nhắc tới, trường nào không nhắc tới thì để null để giữ nguyên giá trị cũ!).
   - Quy đổi ngân sách sang số nguyên VNĐ: "8 triệu" -> 8000000, "6,5tr" -> 6500000. Nếu khách nêu KHOẢNG ngân sách (VD: "15 - 20 triệu", "từ 15 đến 20tr") thì lấy **mức trần (20000000)** để không báo vượt ngân sách sai!
   - duration_days: "5 ngày 4 đêm" -> 5, "3 ngày 2 đêm" -> 3, "cuối tuần" -> 2.
   - travelers: "mình với bạn gái" -> 2, "đi 1 mình" -> 1, "nhóm 4 người" -> 4.
   - interests: mảng từ khóa ngắn gọn tiếng Việt (VD: ["biển", "chill", "ẩm thực", "cà phê", "núi", "nghỉ dưỡng", "khám phá", "chụp ảnh", "lãng mạn", "văn hóa"]).
   - transport_pref: CHỈ cập nhật nếu khách thực sự yêu cầu đổi phương tiện (VD: "đổi sang đi tàu hỏa"), KHÔNG tự đổi nếu khách mới chỉ hỏi "đi tàu hỏa có tốt không?".
   - avoid_conditions: những thứ muốn tránh (VD: ["mưa bão", "đi xe quá mệt", "dậy sớm"]).
4. Nếu intent là "select_package", điền selected_tier là một trong: "budget", "balanced", "experience".
5. Nếu intent là "modify_itinerary", tóm tắt ngắn gọn yêu cầu chỉnh sửa vào modification_summary.
6. Nếu intent là "ask_question" HOẶC còn thiếu thông tin bắt buộc (origin, duration_days, budget_vnd) HOẶC intent="general_chat", viết câu trả lời tự nhiên, thuyết phục bằng tiếng Việt vào `follow_up_reply`.

Luôn trả về ĐÚNG 1 JSON object theo schema:
{
  "intent": "provide_info" | "ask_question" | "select_package" | "modify_itinerary" | "restart_search" | "general_chat",
  "selected_tier": "budget" | "balanced" | "experience" | null,
  "extracted": {
    "origin": string | null,
    "duration_days": int | null,
    "budget_vnd": int | null,
    "travelers": int | null,
    "interests": list[string] | null,
    "transport_pref": string | null,
    "accommodation_style": string | null,
    "preferred_destination": string | null,
    "travel_month": int | null,
    "avoid_conditions": list[string] | null
  },
  "modification_summary": string | null,
  "follow_up_reply": string | null
}"""


def _parse_tier_locally(text: str, state: TripState) -> Optional[str]:
    norm = normalize_vi(text)
    if not state.packages:
        return None
    if any(k in norm for k in ["goi 1", "tiet kiem", "budget", "phuong an 1"]):
        return "budget"
    if any(k in norm for k in ["goi 2", "can bang", "balanced", "phuong an 2"]):
        return "balanced"
    if any(k in norm for k in ["goi 3", "trai nghiem", "experience", "phuong an 3", "cao cap"]):
        return "experience"
    for pkg in state.packages:
        if normalize_vi(pkg.destination_name) in norm:
            return pkg.tier
    return None


def _extract_origin_locally(text: str, expecting_origin: bool = False) -> Optional[str]:
    norm = normalize_vi(text)
    if not norm:
        return None

    sorted_aliases = sorted(ORIGIN_ALIASES.keys(), key=len, reverse=True)

    # 1. Chỉ bắt địa danh ĐỨNG NGAY SAU giới từ chỉ điểm xuất phát (tránh lỗi "giờ" chứa "o " bắt nhầm điểm đến!)
    origin_prefix = r"(?:diem\s+xuat\s+phat(?:\s+la)?|xuat\s+phat(?:\s+tu|\s+o)?|khoi\s+hanh(?:\s+tu|\s+o)?|di\s+tu|\btu|\bsong\s+o|\bminh\s+o|\btui\s+o|\btoi\s+o|\bem\s+o|\bdeparting\s+from|\bfrom)"
    for alias in sorted_aliases:
        if re.search(rf"{origin_prefix}\s+{re.escape(alias)}\b", norm):
            return ORIGIN_COORDS[ORIGIN_ALIASES[alias]]["name"]

    # Khi hệ thống đang hỏi riêng điểm xuất phát và user chỉ trả lời ngắn tên tỉnh/thành
    if expecting_origin:
        for alias in sorted_aliases:
            if re.search(rf"\b{re.escape(alias)}\b", norm):
                return ORIGIN_COORDS[ORIGIN_ALIASES[alias]]["name"]

    # 2. Bắt mẫu câu tường minh cho tỉnh/thành ngoài bảng alias
    patterns = [
        r"(?:diem\s+)?xuat\s+phat\s+(?:la\s+|tu\s+|o\s+)?([a-z0-9\s]{2,28}?)(?:$|,| va | de | di | muon | ngan | khoang )",
        r"([a-z0-9\s]{2,28}?)\s+la\s+(?:diem\s+)?xuat\s+phat",
        r"\b(?:tui|toi|minh|em|nhom|tu\s+minh|bon\s+minh)\s+o\s+([a-z0-9\s]{2,28}?)(?:$|,| va | muon | di | ngan )",
        r"\bdi\s+tu\s+([a-z0-9\s]{2,28}?)(?:$|,| va | den | ra | vao | len | xuong | cho | ngan | khoang )",
    ]
    for pat in patterns:
        m = re.search(pat, norm)
        if m:
            candidate = m.group(1).strip()
            if candidate and candidate not in {"cho tui o", "cho minh o", "day", "nha", "do"}:
                for alias in sorted_aliases:
                    if alias in candidate:
                        return ORIGIN_COORDS[ORIGIN_ALIASES[alias]]["name"]
                if len(candidate) >= 3:
                    return candidate.title()

    return None


def _detect_mentioned_destination(text: str, origin: Optional[str] = None) -> Optional[str]:
    """Nhận diện chắc chắn địa danh trong 65 điểm đến (VD: 'mũi né' -> 'Phan Thiết - Mũi Né')."""
    raw = re.sub(r"\s*\(Hồ sơ mặc định:.*?\)\s*$", "", text, flags=re.IGNORECASE).strip()
    norm = normalize_vi(raw)
    if not norm:
        return None
    origin_norm = normalize_vi(origin or "")

    candidates: list[tuple[int, str]] = []
    for dest in load_destinations():
        name = str(dest.get("name", ""))
        name_norm = normalize_vi(name)
        parts = [name_norm]
        for piece in re.split(r"[-–—/()&]+", name):
            p = normalize_vi(piece).strip()
            if len(p) >= 4 and p not in parts:
                parts.append(p)
        for p in parts:
            if not p or (origin_norm and (p == origin_norm or p in origin_norm)):
                continue
            if re.search(rf"\b{re.escape(p)}\b", norm):
                candidates.append((len(p), name))
                break

    if not candidates:
        return None
    candidates.sort(key=lambda x: x[0], reverse=True)
    return candidates[0][1]


def _heuristic_extract(text: str, state: Optional[TripState] = None) -> dict[str, Any]:
    """Bổ sung bộ trích xuất tiếng Việt chính xác cao cho cả khi LLM lỗi hoặc bỏ sót."""
    out: dict[str, Any] = {}
    norm = normalize_vi(text)

    # Điểm xuất phát (origin)
    expecting_origin = bool(state and "origin" in (state.missing_fields or []))
    found_origin = _extract_origin_locally(text, expecting_origin=expecting_origin)
    if found_origin:
        out["origin"] = found_origin

    # Điểm đến được nhắc tên trực tiếp (bỏ qua nếu trùng điểm xuất phát)
    effective_origin = found_origin or (state.requirements.origin if state else None)
    found_dest = _detect_mentioned_destination(text, origin=effective_origin)
    if found_dest:
        out["preferred_destination"] = found_dest

    # Sở thích (interests)
    found_interests: list[str] = []
    for tag, syns in INTEREST_SYNONYMS.items():
        if any(re.search(rf"\b{re.escape(s)}\b", norm) for s in syns):
            found_interests.append(tag)
    if found_interests:
        out["interests"] = found_interests

    # Số ngày: "3 ngay", "3n2d", "cuoi tuan"
    m_days = re.search(r"(\d+)\s*(?:ngay|n\d+d)", norm)
    if m_days:
        days = int(m_days.group(1))
        if 1 <= days <= 30:
            out["duration_days"] = days
    elif "cuoi tuan" in norm and not (state and state.requirements.duration_days):
        out["duration_days"] = 2

    # Ngân sách: ưu tiên bắt khoảng "15 - 20 triệu" / "15 den 20 tr" lấy mức trần (20 triệu)
    m_range = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:-|den|toi)\s*(\d+(?:[.,]\d+)?)\s*(?:trieu|tr\b|cu\b)", norm)
    if m_range:
        high_val = float(m_range.group(2).replace(",", "."))
        out["budget_vnd"] = int(high_val * 1_000_000)
    else:
        m_budget = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:trieu|tr\b|cu\b)", norm)
        if m_budget:
            val = float(m_budget.group(1).replace(",", "."))
            out["budget_vnd"] = int(val * 1_000_000)

    # Số người
    m_people = re.search(r"(\d+)\s*(?:nguoi|dua|ban|khach)", norm)
    if m_people:
        cnt = int(m_people.group(1))
        if 1 <= cnt <= 30:
            out["travelers"] = cnt
    elif any(k in norm for k in ["ban gai", "ban trai", "nguoi yeu", "vo chong", "cap doi", "2 dua"]):
        out["travelers"] = 2
    elif any(k in norm for k in ["1 minh", "mot minh", "solo"]):
        out["travelers"] = 1

    # Phương tiện ưu tiên (bắt cả trường hợp khách muốn so sánh hỗn hợp máy bay + tàu hỏa)
    has_flight_word = "may bay" in norm
    has_train_word = any(k in norm for k in ("tau hoa", "tau lua", "di tau"))
    if has_flight_word and has_train_word:
        out["transport_pref"] = "so sánh máy bay và tàu hỏa"
    elif has_flight_word:
        out["transport_pref"] = "máy bay"
    elif has_train_word:
        out["transport_pref"] = "tàu hỏa"
    elif "limousine" in norm:
        out["transport_pref"] = "xe limousine"
    elif "xe may" in norm:
        out["transport_pref"] = "xe máy"

    # Điều muốn tránh
    avoids = []
    if any(k in norm for k in ["mua", "bao"]):
        avoids.append("mưa bão")
    if any(k in norm for k in ["khong met", "dung met", "do met"]):
        avoids.append("di chuyển quá mệt")
    if avoids:
        out["avoid_conditions"] = avoids

    return out


def _compute_missing_fields(state: TripState) -> list[str]:
    req = state.requirements
    missing: list[str] = []
    if not req.origin:
        missing.append("origin")
    if not req.duration_days:
        missing.append("duration_days")
    if not req.budget_vnd:
        missing.append("budget_vnd")
    return missing


def _build_missing_question(missing: list[str], state: TripState) -> str:
    labels = {
        "origin": "**Điểm xuất phát** của bạn (VD: TP.HCM, Hà Nội, Đà Nẵng...)",
        "duration_days": "**Số ngày đi** dự kiến (VD: 3 ngày 2 đêm)",
        "budget_vnd": "**Tổng ngân sách** dự kiến (VD: 8 triệu cho 2 người)",
    }
    bullets = "\n".join(f"- {labels[f]}" for f in missing if f in labels)
    extra = ""
    if not state.requirements.interests:
        extra = "\n- *(Tùy chọn)* Bạn thích đi **biển, núi, chill, ăn uống hay nghỉ dưỡng**?"
    return (
        "Mình đã ghi nhận yêu cầu ban đầu của bạn rồi! Để lọc điểm đến thực tế và thiết kế "
        "3 phương án chuẩn nhất, bạn cho mình biết thêm:\n"
        f"{bullets}{extra}"
    )


def orchestrator_agent(state: TripState) -> TripState:
    """
    Agent 1: Orchestrator & State Manager
    Skills: ExtractRequirementsSkill, UpdateTripStateSkill
    """
    state.agent_trace = ["Agent 1: Orchestrator (ExtractRequirements & UpdateTripState)"]
    user_msg = state.latest_user_message.strip()

    # Trường hợp người dùng bấm trực tiếp nút chọn gói trên UI
    if state.selected_package_tier and state.packages and user_msg.startswith("__SELECT_TIER__:"):
        chosen = next((p for p in state.packages if p.tier == state.selected_package_tier), None)
        if chosen:
            state.intent = "select_package"
            state.selected_package = chosen
            state.latest_modification = ""
            return state

    # Ngữ cảnh gần đây cho LLM
    recent_history = [
        {"role": m.role, "content": m.content[:400]}
        for m in state.messages[-6:]
    ]
    pkg_summary = [
        {"tier": p.tier, "label": p.tier_label, "destination": p.destination_name, "total_vnd": p.estimated_total_vnd}
        for p in state.packages
    ]

    user_prompt = json.dumps(
        {
            "current_stage": state.stage,
            "current_requirements": state.requirements.model_dump(),
            "available_packages": pkg_summary,
            "selected_package": state.selected_package.destination_name if state.selected_package else None,
            "recent_messages": recent_history,
            "latest_user_message": user_msg,
        },
        ensure_ascii=False,
        indent=2,
    )

    orch_system_prompt = ORCHESTRATOR_SYSTEM_PROMPT
    if state.language == "en":
        orch_system_prompt += (
            "\n\nIMPORTANT: The user's interface language is ENGLISH. "
            "Understand both English and Vietnamese inputs, and ALWAYS write `follow_up_reply` in clear, natural ENGLISH."
        )

    try:
        parsed = chat_json(orch_system_prompt, user_prompt, temperature=0.15)
    except Exception as exc:
        print(f"[Orchestrator] LLM fallback active: {exc}", flush=True)
        parsed = {}

    intent = parsed.get("intent") or "provide_info"
    # Hỗ trợ cả dạng nested {"extracted": {...}} lẫn phẳng {"origin": ...}
    extracted = parsed.get("extracted") if isinstance(parsed.get("extracted"), dict) else {}
    for flat_key in (
        "origin", "duration_days", "budget_vnd", "travelers", "interests",
        "transport_pref", "accommodation_style", "preferred_destination",
        "travel_month", "avoid_conditions",
    ):
        if flat_key in parsed and parsed[flat_key] is not None and not extracted.get(flat_key):
            extracted[flat_key] = parsed[flat_key]

    heuristic = _heuristic_extract(user_msg, state=state)
    for k, v in heuristic.items():
        if not extracted.get(k):
            extracted[k] = v
        elif k in ("interests", "avoid_conditions") and isinstance(extracted.get(k), list):
            extracted[k] = list(dict.fromkeys([*extracted[k], *v]))

    # Nhận diện yêu cầu tạo lại / cập nhật 3 gói (ưu tiên trước ask_question!)
    norm_msg = normalize_vi(user_msg)
    regen_cues = (
        "cho tui lai", "cho minh lai", "tao lai", "cap nhat lai", "cap nhat thong tin",
        "de xuat lai", "thay 1 cai", "thay mot cai", "co cai bang", "de tui can nhac",
        "de can nhac", "doi sang di", "chuyen sang di", "thoi gio tui muon di",
        "thoi di ", "doi qua ", "chuyen qua ", "update trip details", "recalculate",
    )
    if state.stage in ("awaiting_package_choice", "itinerary_ready") and any(r in norm_msg for r in regen_cues):
        intent = "restart_search"

    # Nếu đang xem gói/lịch trình mà user đổi sang điểm đến khác -> tạo lại 3 gói cho điểm đến mới
    new_dest_raw = extracted.get("preferred_destination")
    if state.stage in ("awaiting_package_choice", "itinerary_ready") and new_dest_raw:
        new_dest_norm = normalize_vi(str(new_dest_raw))
        current_dest_norm = normalize_vi(
            (state.selected_package.destination_name if state.selected_package else "")
            or (state.requirements.preferred_destination or "")
        )
        origin_norm = normalize_vi(state.requirements.origin or "")
        if new_dest_norm and new_dest_norm != origin_norm and current_dest_norm and new_dest_norm not in current_dest_norm and current_dest_norm not in new_dest_norm:
            intent = "restart_search"

    # Nhận diện câu hỏi tư vấn / thắc mắc khi đã có 3 gói (tránh tự động vẽ lại 3 thẻ giống hệt nhau!)
    question_cues = (
        "lieu co", "co tot", "so voi", "tai sao", "sao ban", "vi sao",
        "duoc ko", "dc ko", "duoc khong", "co nen", "the nao", "ra sao", "?",
    )
    if state.stage == "awaiting_package_choice" and intent == "provide_info" and any(q in norm_msg for q in question_cues):
        intent = "ask_question"

    # Nếu đang chờ chọn gói, kiểm tra xem user có nhắc tên gói không
    local_tier = _parse_tier_locally(user_msg, state)
    selected_tier = parsed.get("selected_tier") or local_tier
    if state.stage == "awaiting_package_choice" and intent != "ask_question" and selected_tier in ("budget", "balanced", "experience"):
        intent = "select_package"

    # Nếu đã có lịch trình và user không yêu cầu restart/select, mặc định coi là chỉnh sửa lịch trình
    if state.stage == "itinerary_ready" and intent == "provide_info" and state.selected_package:
        intent = "modify_itinerary"

    if intent == "restart_search":
        state.packages = []
        state.selected_package = None
        state.selected_package_tier = None
        state.itinerary_markdown = ""
        state.modification_history = []
        state.latest_modification = ""
        state.live_places_context = ""
        state.stage = "collecting_info"

    # UpdateTripStateSkill: merge có chọn lọc vào TripRequirements
    req = state.requirements
    had_origin_before = bool(req.origin)
    if extracted.get("origin"):
        ext_origin = str(extracted["origin"]).strip()
        ext_dest = str(extracted.get("preferred_destination") or "").strip()
        same_as_ext_dest = bool(ext_dest and normalize_vi(ext_origin) == normalize_vi(ext_dest))
        is_explicit_origin_change = bool(
            re.search(
                r"\b(?:xuat phat|khoi hanh|di tu|doi diem xuat phat|depart|departing from|starting from)\b",
                norm_msg,
            )
        )
        if not same_as_ext_dest and (not had_origin_before or is_explicit_origin_change):
            req.origin = ext_origin
            req.origin_key = resolve_origin(req.origin)["hub"]
            if req.preferred_destination and normalize_vi(req.preferred_destination) == normalize_vi(req.origin):
                req.preferred_destination = None
    if extracted.get("duration_days"):
        try:
            days = int(extracted["duration_days"])
            if 1 <= days <= 30:
                req.duration_days = days
        except (TypeError, ValueError):
            pass
    if extracted.get("budget_vnd"):
        is_explicit_budget = any(
            k in norm_msg for k in ("ngan sach", "tong tien", "budget", "toi da", "tam gia")
        )
        if intent != "modify_itinerary" or is_explicit_budget:
            try:
                budget = int(extracted["budget_vnd"])
                if budget >= 300_000:
                    req.budget_vnd = budget
            except (TypeError, ValueError):
                pass
    if extracted.get("travelers"):
        try:
            t = int(extracted["travelers"])
            if 1 <= t <= 30:
                req.travelers = t
        except (TypeError, ValueError):
            pass
    if extracted.get("interests"):
        new_interests = [str(x).strip() for x in extracted["interests"] if str(x).strip()]
        merged = list(dict.fromkeys([*req.interests, *new_interests]))
        req.interests = merged[:8]
    if extracted.get("transport_pref"):
        req.transport_pref = str(extracted["transport_pref"]).strip()
    if extracted.get("accommodation_style"):
        req.accommodation_style = str(extracted["accommodation_style"]).strip()
    if extracted.get("preferred_destination"):
        req.preferred_destination = str(extracted["preferred_destination"]).strip()
    if extracted.get("travel_month"):
        try:
            m = int(extracted["travel_month"])
            if 1 <= m <= 12:
                req.travel_month = m
        except (TypeError, ValueError):
            pass
    if not req.travel_month:
        req.travel_month = datetime.now().month
    if extracted.get("avoid_conditions"):
        new_avoid = [str(x).strip() for x in extracted["avoid_conditions"] if str(x).strip()]
        req.avoid_conditions = list(dict.fromkeys([*req.avoid_conditions, *new_avoid]))[:6]

    state.requirements = req
    state.intent = intent  # type: ignore[assignment]
    state.missing_fields = _compute_missing_fields(state)

    if intent == "select_package" and selected_tier in ("budget", "balanced", "experience"):
        chosen = next((p for p in state.packages if p.tier == selected_tier), None)
        if chosen:
            state.selected_package_tier = selected_tier  # type: ignore[assignment]
            state.selected_package = chosen
            state.latest_modification = ""
            return state

    if intent == "modify_itinerary" and state.selected_package:
        mod_text = parsed.get("modification_summary") or user_msg
        state.latest_modification = mod_text
        state.modification_history.append(mod_text)
        return state

    if intent == "general_chat" and state.stage == "collecting_info" and not any(
        [req.origin, req.duration_days, req.budget_vnd, req.interests]
    ):
        default_greeting = (
            "Hi! I'm **TripMate Vietnam AI** — your personal Vietnam travel advisor.\n\n"
            "Even if you **haven't chosen a destination yet**, just share:\n"
            "- **Departure city** (Ho Chi Minh City, Hanoi, Da Nang...)\n"
            "- **Trip duration** & **estimated budget (VND)**\n"
            "- **Number of travelers** & **travel style** (beach, mountains, food, chill...)\n\n"
            "I'll check live weather & travel times and craft **3 packages (Budget – Balanced – Experience)** for you!"
            if state.language == "en"
            else (
                "Chào bạn! Mình là **TripMate Vietnam AI** — trợ lý tư vấn và lập kế hoạch du lịch nội địa Việt Nam.\n\n"
                "Kể cả khi bạn **chưa biết đi đâu**, chỉ cần cho mình biết:\n"
                "- **Điểm xuất phát** (TP.HCM, Hà Nội, Đà Nẵng...)\n"
                "- **Số ngày đi** & **ngân sách dự kiến**\n"
                "- **Số người** & **sở thích** (biển, núi, chill, ăn ngon...)\n\n"
                "Mình sẽ lọc thời tiết & khoảng cách thực tế, đề xuất **3 gói Tiết kiệm – Cân bằng – Trải nghiệm** để bạn chọn!"
            )
        )
        state.assistant_reply = parsed.get("follow_up_reply") or default_greeting
        return state

    if intent == "ask_question":
        # Trả lời câu hỏi tư vấn trực tiếp mà không vẽ lại 3 thẻ trùng lặp
        reply = parsed.get("follow_up_reply")
        if not reply:
            from src.core.llm import chat_text
            try:
                ask_sys = (
                    "You are a practical, concise Vietnam travel specialist. "
                    "Answer the user's question directly in natural ENGLISH based on the current trip context "
                    "(compare travel time, cost, and pros/cons clearly). "
                    "End by asking whether they want to keep the current packages, switch transport, or change destinations."
                    if state.language == "en"
                    else (
                        "Bạn là chuyên gia tư vấn du lịch Việt Nam thực tế, ngắn gọn và trung thực. "
                        "Hãy trả lời trực tiếp câu hỏi của khách dựa trên ngữ cảnh chuyến đi hiện tại "
                        "(so sánh rõ thời gian, chi phí, ưu/nhược điểm; ví dụ tàu hỏa Bắc-Nam từ Sài Gòn ra Hà Nội mất 32-36h/chiều "
                        "nên không hợp chuyến ngắn 4-5 ngày, nhưng có thể kết hợp bay SGN-HAN rồi đi tàu đêm Hà Nội - Lào Cai rất thú vị). "
                        "Cuối câu hỏi lại khách có muốn giữ gói hiện tại, đổi phương tiện, hay đổi điểm đến không."
                    )
                )
                reply = chat_text(
                    system_prompt=ask_sys,
                    user_prompt=json.dumps(
                        {
                            "requirements": state.requirements.model_dump(),
                            "packages": pkg_summary,
                            "user_question": user_msg,
                        },
                        ensure_ascii=False,
                    ),
                    temperature=0.35,
                    max_tokens=900,
                )
            except Exception:
                reply = (
                    "Câu hỏi rất hay! Với tuyến đường dài xuyên Việt trong quỹ ngày ngắn, máy bay thường tiết kiệm thời gian hơn nhiều "
                    "so với tàu hỏa Bắc–Nam (vốn mất ~32–36 tiếng mỗi chiều). Tuy nhiên bạn vẫn có thể chọn phương án kết hợp bay chặng chính "
                    "rồi đi **tàu hỏa đêm** ở chặng ngắn (VD: Hà Nội ↔ Lào Cai ~8 tiếng). Bạn có muốn mình cập nhật lại 3 gói theo phương tiện bạn thích không?"
                )
        state.assistant_reply = reply
        return state

    if state.missing_fields:
        state.stage = "collecting_info"
        state.assistant_reply = parsed.get("follow_up_reply") or _build_missing_question(state.missing_fields, state)
        return state

    return state


def route_after_orchestrator(state: TripState) -> str:
    if state.intent == "select_package" and state.selected_package is not None:
        return "to_planner"
    if state.intent == "modify_itinerary" and state.selected_package is not None:
        return "to_planner"
    if state.intent == "ask_question":
        return "ask_user"
    if state.missing_fields or (state.intent == "general_chat" and state.assistant_reply):
        return "ask_user"
    return "to_researcher"

