from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class TripRequirements(BaseModel):
    origin: Optional[str] = Field(
        default=None,
        description="Điểm xuất phát tại Việt Nam (VD: TP.HCM, Hà Nội, Đà Nẵng, Cần Thơ...)"
    )
    origin_key: Optional[str] = Field(
        default=None,
        description="Mã đầu mối chuẩn hóa: hcm, hanoi, danang, hoặc custom"
    )
    duration_days: Optional[int] = Field(
        default=None,
        description="Số ngày dự kiến đi (VD: 3 cho 3 ngày 2 đêm)"
    )
    budget_vnd: Optional[int] = Field(
        default=None,
        description="Tổng ngân sách dự kiến tính bằng VNĐ cho toàn bộ số người"
    )
    travelers: int = Field(
        default=2,
        description="Số lượng người đi"
    )
    interests: list[str] = Field(
        default_factory=list,
        description="Các sở thích chính (VD: biển, núi, chill, ẩm thực, nghỉ dưỡng, văn hóa, khám phá, chụp ảnh, cà phê)"
    )
    transport_pref: Optional[str] = Field(
        default=None,
        description="Ưu tiên phương tiện (VD: xe limousine, máy bay, tàu hỏa, xe máy, linh hoạt, không quá mệt)"
    )
    accommodation_style: Optional[str] = Field(
        default=None,
        description="Phong cách lưu trú (VD: homestay, khách sạn boutique, resort, tiết kiệm)"
    )
    preferred_destination: Optional[str] = Field(
        default=None,
        description="Điểm đến cụ thể nếu người dùng đã nêu rõ (nếu chưa biết thì để null)"
    )
    travel_month: Optional[int] = Field(
        default=None,
        description="Tháng dự kiến đi (1-12), nếu không nêu lấy tháng hiện tại"
    )
    avoid_conditions: list[str] = Field(
        default_factory=list,
        description="Điều muốn tránh (VD: mưa bão, đông đúc, dậy sớm, đi xe quá lâu)"
    )


class WeatherSummary(BaseModel):
    status: Literal["good", "caution", "bad"] = "good"
    summary: str = ""
    temp_min: Optional[float] = None
    temp_max: Optional[float] = None
    rain_prob_max: Optional[int] = None
    source: str = "open-meteo"


class DistanceSummary(BaseModel):
    distance_km: Optional[float] = None
    road_hours: Optional[float] = None
    flight_hours: Optional[float] = None
    source: str = "osrm"


class CandidateDestination(BaseModel):
    destination: dict[str, Any]
    match_score: float = 0.0
    weather: WeatherSummary = Field(default_factory=WeatherSummary)
    distance: DistanceSummary = Field(default_factory=DistanceSummary)
    notes: list[str] = Field(default_factory=list)


class FilteredOutDestination(BaseModel):
    name: str
    reason: str


class BudgetBreakdownItem(BaseModel):
    category: str
    amount_vnd: int
    note: str = ""


class TravelPackage(BaseModel):
    tier: Literal["budget", "balanced", "experience"]
    tier_label: str
    destination_id: str
    destination_name: str
    province: str
    recommended: bool = False
    tagline: str
    reason: str
    transport_mode: str
    travel_time: str
    accommodation_type: str
    estimated_total_vnd: int
    per_person_vnd: int
    budget_status: str
    weather_badge: str
    highlights: list[str] = Field(default_factory=list)
    pros: list[str] = Field(default_factory=list)
    cons: list[str] = Field(default_factory=list)
    cost_breakdown: list[BudgetBreakdownItem] = Field(default_factory=list)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str
    stage: Optional[str] = None
    packages: list[TravelPackage] = Field(default_factory=list)
    selected_package: Optional[TravelPackage] = None
    filtered_out: list[FilteredOutDestination] = Field(default_factory=list)
    agent_trace: list[str] = Field(default_factory=list)


class TripState(BaseModel):
    thread_id: str
    language: Literal["vi", "en"] = "vi"
    stage: Literal[
        "collecting_info",
        "awaiting_package_choice",
        "itinerary_ready",
    ] = "collecting_info"
    messages: list[ChatMessage] = Field(default_factory=list)
    latest_user_message: str = ""
    intent: Literal[
        "provide_info",
        "ask_question",
        "select_package",
        "modify_itinerary",
        "restart_search",
        "general_chat",
    ] = "provide_info"
    requirements: TripRequirements = Field(default_factory=TripRequirements)
    missing_fields: list[str] = Field(default_factory=list)
    candidates: list[CandidateDestination] = Field(default_factory=list)
    filtered_out: list[FilteredOutDestination] = Field(default_factory=list)
    packages: list[TravelPackage] = Field(default_factory=list)
    selected_package_tier: Optional[Literal["budget", "balanced", "experience"]] = None
    selected_package: Optional[TravelPackage] = None
    live_places_context: str = ""
    itinerary_markdown: str = ""
    modification_history: list[str] = Field(default_factory=list)
    latest_modification: str = ""
    assistant_reply: str = ""
    agent_trace: list[str] = Field(default_factory=list)

