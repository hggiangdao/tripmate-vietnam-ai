from __future__ import annotations

import math
from typing import Any, Optional
import requests

from src.core.models import DistanceSummary

OSRM_BASE_URL = "https://router.project-osrm.org/route/v1/driving"


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def calc_distance(
    origin_lat: float,
    origin_lng: float,
    dest: dict[str, Any],
    origin_hub: str = "hcm",
) -> DistanceSummary:
    """
    CalcDistanceSkill:
    Gọi OSRM Routing API để tính khoảng cách & thời gian đường bộ thực tế.
    Kết hợp dữ liệu bay/đường bộ tham chiếu cho điểm đến đảo hoặc khi OSRM timeout.
    """
    t_info = dest.get("transport_from", {}).get(origin_hub, {})
    flight_hours: Optional[float] = t_info.get("flight_hours")
    ref_road_hours: Optional[float] = t_info.get("road_hours")

    # Đảo (Phú Quốc, Côn Đảo, Lý Sơn, Cát Bà) không có đường bộ nối liền hoàn toàn
    is_island = "đảo" in dest.get("tags", [])
    if is_island and ref_road_hours is None:
        air_km = round(_haversine_km(origin_lat, origin_lng, dest["lat"], dest["lng"]), 0)
        return DistanceSummary(
            distance_km=air_km,
            road_hours=None,
            flight_hours=flight_hours or round(max(0.8, air_km / 650.0), 1),
            source="air-reference",
        )

    url = f"{OSRM_BASE_URL}/{origin_lng},{origin_lat};{dest['lng']},{dest['lat']}"
    try:
        resp = requests.get(url, params={"overview": "false"}, timeout=5)
        resp.raise_for_status()
        data = resp.json()
        routes = data.get("routes") or []
        if routes:
            dist_km = round(routes[0]["distance"] / 1000.0, 1)
            # Điều chỉnh nhẹ tốc độ xe khách đường dài VN (OSRM thường hơi lạc quan)
            duration_h = round((routes[0]["duration"] / 3600.0) * 1.1, 1)
            return DistanceSummary(
                distance_km=dist_km,
                road_hours=duration_h,
                flight_hours=flight_hours,
                source="osrm",
            )
    except Exception:
        pass

    # Fallback bằng Haversine + bảng tham chiếu
    straight_km = _haversine_km(origin_lat, origin_lng, dest["lat"], dest["lng"])
    est_road_km = round(straight_km * 1.25, 1)
    est_road_h = ref_road_hours if ref_road_hours is not None else round(est_road_km / 55.0, 1)
    return DistanceSummary(
        distance_km=est_road_km,
        road_hours=est_road_h,
        flight_hours=flight_hours,
        source="haversine-fallback",
    )

