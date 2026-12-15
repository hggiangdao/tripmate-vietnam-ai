from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv
from tavily import TavilyClient

_SERVICE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(_SERVICE_DIR / ".env")
load_dotenv(_SERVICE_DIR.parent / ".env")


def _get_client() -> TavilyClient | None:
    api_key = os.getenv("TAVILY_API_KEY")
    if not api_key:
        return None
    return TavilyClient(api_key=api_key)


def tavily_search(query: str, max_results: int = 5) -> str:
    """
    LivePlaceSearchSkill:
    Tìm kiếm thông tin thực tế về khách sạn, quán ăn, điểm tham quan đang hoạt động qua Tavily.
    """
    client = _get_client()
    if client is None:
        return "(Chưa cấu hình TAVILY_API_KEY — sử dụng tri thức địa phương sẵn có.)"

    try:
        response = client.search(query=query, max_results=max_results, search_depth="basic")
        items = response.get("results", [])
        if not items:
            return "(Không tìm thấy kết quả mới trên Tavily.)"

        results = []
        for i, r in enumerate(items, 1):
            title = r.get("title", "Không rõ tiêu đề")
            url = r.get("url", "")
            snippet = (r.get("content") or "").strip()
            if len(snippet) > 260:
                snippet = snippet[:260].rsplit(" ", 1)[0] + "..."
            results.append(f"{i}. {title}\n   URL: {url}\n   Mô tả: {snippet}")
        return "\n\n".join(results)
    except Exception as exc:
        return f"(Tavily tạm thời không khả dụng: {exc})"


def search_live_places_for_trip(
    destination_name: str,
    accommodation_type: str,
    interests: list[str],
) -> str:
    """Tìm song song gợi ý lưu trú + quán ăn/café thực tế tại điểm đến Việt Nam."""
    interest_str = " ".join(interests[:3]) if interests else "ẩm thực cafe"
    hotel_q = f"top {accommodation_type} đẹp giá tốt ở {destination_name} review 2025 2026"
    food_q = f"quán ăn ngon đặc sản và quán cafe đẹp nên đi ở {destination_name} {interest_str}"

    hotels = tavily_search(hotel_q, max_results=4)
    foods = tavily_search(food_q, max_results=4)
    return (
        f"=== GỢI Ý LƯU TRÚ THỰC TẾ ({destination_name}) ===\n{hotels}\n\n"
        f"=== GỢI Ý ĂN UỐNG & ĐỊA ĐIỂM ({destination_name}) ===\n{foods}"
    )
