from __future__ import annotations

from datetime import datetime
from typing import Optional
import requests

from src.core.models import WeatherSummary

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"

WMO_DESC_VI = {
    0: "Trời quang, nắng đẹp",
    1: "Ít mây, nắng nhẹ",
    2: "Có mây rải rác",
    3: "Nhiều mây",
    45: "Có sương mù nhẹ",
    48: "Sương mù dày",
    51: "Mưa phùn nhẹ",
    53: "Mưa phùn vừa",
    55: "Mưa phùn dày",
    61: "Mưa nhỏ",
    63: "Mưa vừa",
    65: "Mưa to",
    80: "Mưa rào nhẹ",
    81: "Mưa rào vừa",
    82: "Mưa rào rất to",
    95: "Có dông",
    96: "Dông kèm mưa đá",
    99: "Dông mạnh kèm mưa đá",
}

BAD_WMO_CODES = {65, 82, 95, 96, 99}
CAUTION_WMO_CODES = {55, 61, 63, 80, 81}


def check_weather(
    lat: float,
    lng: float,
    days: int = 3,
    rainy_months: Optional[list[int]] = None,
    travel_month: Optional[int] = None,
) -> WeatherSummary:
    """
    CheckWeatherSkill:
    Gọi Open-Meteo API (miễn phí, không cần API key) để lấy dự báo thời tiết thực tế.
    Có fallback theo mùa nếu không gọi được mạng.
    """
    forecast_days = max(1, min(days, 7))
    params = {
        "latitude": lat,
        "longitude": lng,
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum",
        "timezone": "Asia/Ho_Chi_Minh",
        "forecast_days": forecast_days,
    }

    try:
        resp = requests.get(OPEN_METEO_URL, params=params, timeout=6)
        resp.raise_for_status()
        data = resp.json()
        daily = data.get("daily", {})

        codes = daily.get("weather_code") or []
        t_mins = daily.get("temperature_2m_min") or []
        t_maxs = daily.get("temperature_2m_max") or []
        rain_probs = daily.get("precipitation_probability_max") or []
        rain_sums = daily.get("precipitation_sum") or []

        if not codes:
            raise ValueError("Empty Open-Meteo response")

        worst_code = max(codes)
        max_rain_prob = int(max(rain_probs)) if rain_probs else 0
        max_rain_mm = float(max(rain_sums)) if rain_sums else 0.0
        temp_min = round(min(t_mins), 1) if t_mins else None
        temp_max = round(max(t_maxs), 1) if t_maxs else None
        desc = WMO_DESC_VI.get(worst_code, "Thời tiết ổn định")

        if worst_code in BAD_WMO_CODES or (max_rain_prob >= 80 and max_rain_mm >= 18.0):
            status = "bad"
            summary = f"{desc} (khả năng mưa {max_rain_prob}%, {temp_min}–{temp_max}°C)"
        elif worst_code in CAUTION_WMO_CODES or max_rain_prob >= 55:
            status = "caution"
            summary = f"{desc} (khả năng mưa {max_rain_prob}%, {temp_min}–{temp_max}°C)"
        else:
            status = "good"
            summary = f"{desc} ({temp_min}–{temp_max}°C, mưa {max_rain_prob}%)"

        return WeatherSummary(
            status=status,
            summary=summary,
            temp_min=temp_min,
            temp_max=temp_max,
            rain_prob_max=max_rain_prob,
            source="open-meteo",
        )
    except Exception:
        month = travel_month or datetime.now().month
        is_rainy = bool(rainy_months and month in rainy_months)
        return WeatherSummary(
            status="caution" if is_rainy else "good",
            summary=(
                f"Tháng {month} có thể có mưa rào (dữ liệu mùa vụ)"
                if is_rainy
                else f"Tháng {month} thời tiết thuận lợi (dữ liệu mùa vụ)"
            ),
            source="seasonal-fallback",
        )

