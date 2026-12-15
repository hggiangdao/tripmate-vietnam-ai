from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from typing import Any

from src.core.models import CandidateDestination, FilteredOutDestination, TripState
from src.tools.destinations import normalize_vi, query_destination_db, resolve_origin
from src.tools.distance import calc_distance
from src.tools.weather import check_weather


def research_agent(state: TripState) -> TripState:
    """
    Agent 2: Research & Filter Agent
    Skills: QueryDestinationDBSkill, CheckWeatherSkill (Open-Meteo), CalcDistanceSkill (OSRM)
    """
    state.agent_trace.append(
        "Agent 2: Research & Filter (DestinationDB + Open-Meteo Weather + OSRM Distance)"
    )

    req = state.requirements
    duration = req.duration_days or 3
    travel_month = req.travel_month or datetime.now().month
    origin_info = resolve_origin(req.origin)

    raw_scored = query_destination_db(
        origin_text=req.origin,
        duration_days=duration,
        interests=req.interests,
        preferred_destination=req.preferred_destination,
        travel_month=travel_month,
        top_k=8,
    )

    def _enrich(item: tuple[dict[str, Any], float, list[str]]) -> CandidateDestination:
        dest, base_score, notes = item
        weather = check_weather(
            lat=dest["lat"],
            lng=dest["lng"],
            days=duration,
            rainy_months=dest.get("rainy_months"),
            travel_month=travel_month,
        )
        distance = calc_distance(
            origin_lat=origin_info["lat"],
            origin_lng=origin_info["lng"],
            dest=dest,
            origin_hub=origin_info["hub"],
        )
        return CandidateDestination(
            destination=dest,
            match_score=base_score,
            weather=weather,
            distance=distance,
            notes=list(notes),
        )

    with ThreadPoolExecutor(max_workers=8) as pool:
        enriched: list[CandidateDestination] = list(pool.map(_enrich, raw_scored))

    avoid_norm = normalize_vi(" ".join(req.avoid_conditions) + " " + (req.transport_pref or ""))
    avoid_long_ride = any(k in avoid_norm for k in ["khong met", "khong qua met", "gan", "do met", "it di chuyen"])
    avoid_rain = any(k in avoid_norm for k in ["mua", "bao", "thoi tiet xau"])
    pref_norm = normalize_vi(req.preferred_destination or "")

    survivors: list[CandidateDestination] = []
    filtered_out: list[FilteredOutDestination] = []
    fallback_pool: list[CandidateDestination] = []

    for cand in enriched:
        dest = cand.destination
        is_user_explicit = bool(pref_norm and (pref_norm in normalize_vi(dest["name"]) or dest["id"] == pref_norm))

        # 1. Đánh giá thời tiết
        if cand.weather.status == "bad" and not is_user_explicit:
            filtered_out.append(
                FilteredOutDestination(
                    name=dest["name"],
                    reason=f"Thời tiết dự báo xấu: {cand.weather.summary}",
                )
            )
            fallback_pool.append(cand)
            continue
        elif cand.weather.status == "caution":
            cand.match_score -= 10.0 if avoid_rain else 4.0
            cand.notes.append(f"Lưu ý thời tiết: {cand.weather.summary}")
        else:
            cand.match_score += 8.0

        # 2. Đánh giá thời gian di chuyển so với số ngày đi
        road_h = cand.distance.road_hours
        flight_h = cand.distance.flight_hours
        best_h = min([h for h in (road_h, flight_h) if h is not None], default=10.0)

        if not is_user_explicit:
            if duration <= 2 and best_h > 6.5:
                filtered_out.append(
                    FilteredOutDestination(
                        name=dest["name"],
                        reason=f"Di chuyển mất ~{best_h}h, quá dài cho lịch trình {duration} ngày",
                    )
                )
                fallback_pool.append(cand)
                continue
            if duration <= 3 and best_h > 9.5:
                filtered_out.append(
                    FilteredOutDestination(
                        name=dest["name"],
                        reason=f"Di chuyển mất ~{best_h}h, không tối ưu cho chuyến {duration} ngày",
                    )
                )
                fallback_pool.append(cand)
                continue

        if avoid_long_ride:
            if best_h <= 4.0:
                cand.match_score += 12.0
                cand.notes.append(f"Di chuyển nhẹ nhàng (~{best_h}h)")
            elif best_h >= 7.0:
                cand.match_score -= 10.0

        # 3. Đánh giá độ khớp ngân sách sơ bộ
        if req.budget_vnd:
            per_person_budget = req.budget_vnd / max(1, req.travelers)
            bal_daily = dest["daily_cost_vnd"]["balanced"]
            hub = origin_info["hub"]
            t_info = dest.get("transport_from", {}).get(hub, {})
            min_transport = min(
                [c for c in (t_info.get("road_cost_rt"), t_info.get("flight_cost_rt")) if c is not None],
                default=800_000,
            )
            est_balanced_pp = bal_daily * duration + min_transport
            ratio = est_balanced_pp / max(1, per_person_budget)
            if 0.65 <= ratio <= 1.15:
                cand.match_score += 12.0
            elif ratio > 1.5:
                cand.match_score -= 8.0

        cand.match_score = round(cand.match_score, 1)
        survivors.append(cand)

    # Đảm bảo luôn có ít nhất 3 ứng viên để Agent 3 đóng gói 3 phương án
    if len(survivors) < 3:
        fallback_pool.sort(key=lambda c: c.match_score, reverse=True)
        for cand in fallback_pool:
            if len(survivors) >= 3:
                break
            cand.notes.append("Đưa vào diện dự phòng do số lựa chọn tối ưu có hạn")
            survivors.append(cand)

    survivors.sort(key=lambda c: c.match_score, reverse=True)
    state.candidates = survivors[:5]
    # Nếu khách đã chỉ đích danh 1 điểm đến (VD: "muốn đi Sa Pa"), không cần hiển thị các tỉnh không liên quan bị lọc bỏ
    state.filtered_out = [] if pref_norm else filtered_out[:4]
    return state

