from __future__ import annotations

import json
import unicodedata
from pathlib import Path
from typing import Any, Optional

DATA_PATH = Path(__file__).resolve().parents[2] / "data" / "destinations.json"

ORIGIN_COORDS: dict[str, dict[str, Any]] = {
    # 3 đầu mối sân bay chính
    "hcm": {"name": "TP.HCM", "lat": 10.7769, "lng": 106.7009, "hub": "hcm", "has_airport": True, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 0.0, "hub_transfer_cost_rt": 0},
    "hanoi": {"name": "Hà Nội", "lat": 21.0285, "lng": 105.8542, "hub": "hanoi", "has_airport": True, "airport_name": "Sân bay Nội Bài (Hà Nội)", "hub_transfer_hours": 0.0, "hub_transfer_cost_rt": 0},
    "danang": {"name": "Đà Nẵng", "lat": 16.0544, "lng": 108.2022, "hub": "danang", "has_airport": True, "airport_name": "Sân bay Đà Nẵng", "hub_transfer_hours": 0.0, "hub_transfer_cost_rt": 0},
    # Miền Tây / ĐBSCL (trung chuyển lên SGN khi bay tuyến lớn)
    "dongthap": {"name": "Đồng Tháp", "lat": 10.4573, "lng": 105.6325, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 3.0, "hub_transfer_cost_rt": 360000},
    "cantho": {"name": "Cần Thơ", "lat": 10.0452, "lng": 105.7469, "hub": "hcm", "has_airport": True, "airport_name": "Sân bay Cần Thơ / Tân Sơn Nhất", "hub_transfer_hours": 3.2, "hub_transfer_cost_rt": 380000},
    "tiengiang": {"name": "Tiền Giang", "lat": 10.3600, "lng": 106.3600, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 1.8, "hub_transfer_cost_rt": 260000},
    "bentre": {"name": "Bến Tre", "lat": 10.2433, "lng": 106.3758, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 2.2, "hub_transfer_cost_rt": 280000},
    "vinhlong": {"name": "Vĩnh Long", "lat": 10.2537, "lng": 105.9722, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 2.8, "hub_transfer_cost_rt": 340000},
    "longan": {"name": "Long An", "lat": 10.5359, "lng": 106.4137, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 1.3, "hub_transfer_cost_rt": 200000},
    "angiang": {"name": "An Giang", "lat": 10.3864, "lng": 105.4352, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 4.2, "hub_transfer_cost_rt": 440000},
    "kiengiang": {"name": "Kiên Giang (Rạch Giá)", "lat": 10.0125, "lng": 105.0809, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 5.0, "hub_transfer_cost_rt": 480000},
    "soctrang": {"name": "Sóc Trăng", "lat": 9.6025, "lng": 105.9739, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 4.5, "hub_transfer_cost_rt": 440000},
    "travinh": {"name": "Trà Vinh", "lat": 9.9347, "lng": 106.3453, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 3.5, "hub_transfer_cost_rt": 380000},
    "baclieu": {"name": "Bạc Liêu", "lat": 9.2940, "lng": 105.7216, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 5.5, "hub_transfer_cost_rt": 500000},
    "camau": {"name": "Cà Mau", "lat": 9.1769, "lng": 105.1524, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 6.5, "hub_transfer_cost_rt": 560000},
    # Đông Nam Bộ & Tây Nguyên
    "binhduong": {"name": "Bình Dương", "lat": 10.9804, "lng": 106.6519, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 1.0, "hub_transfer_cost_rt": 200000},
    "dongnai": {"name": "Đồng Nai", "lat": 10.9465, "lng": 106.8243, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 1.2, "hub_transfer_cost_rt": 220000},
    "vungtau": {"name": "Vũng Tàu", "lat": 10.3460, "lng": 107.0843, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 2.2, "hub_transfer_cost_rt": 360000},
    "tayninh": {"name": "Tây Ninh", "lat": 11.3352, "lng": 106.1099, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 2.3, "hub_transfer_cost_rt": 320000},
    "binhphuoc": {"name": "Bình Phước", "lat": 11.5350, "lng": 106.8832, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 2.6, "hub_transfer_cost_rt": 340000},
    "phanthiet": {"name": "Phan Thiết (Bình Thuận)", "lat": 10.9289, "lng": 108.1021, "hub": "hcm", "has_airport": False, "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)", "hub_transfer_hours": 3.0, "hub_transfer_cost_rt": 440000},
    "dalat": {"name": "Đà Lạt", "lat": 11.9404, "lng": 108.4583, "hub": "hcm", "has_airport": True, "airport_name": "Sân bay Liên Khương (Đà Lạt)", "hub_transfer_hours": 0.6, "hub_transfer_cost_rt": 160000},
    "daklak": {"name": "Đắk Lắk (Buôn Ma Thuột)", "lat": 12.6667, "lng": 108.0500, "hub": "hcm", "has_airport": True, "airport_name": "Sân bay Buôn Ma Thuột", "hub_transfer_hours": 0.4, "hub_transfer_cost_rt": 150000},
    "gialai": {"name": "Gia Lai (Pleiku)", "lat": 13.9833, "lng": 108.0000, "hub": "danang", "has_airport": True, "airport_name": "Sân bay Pleiku", "hub_transfer_hours": 0.4, "hub_transfer_cost_rt": 150000},
    # Miền Trung
    "nhatrang": {"name": "Nha Trang", "lat": 12.2388, "lng": 109.1967, "hub": "hcm", "has_airport": True, "airport_name": "Sân bay Cam Ranh (Nha Trang)", "hub_transfer_hours": 0.7, "hub_transfer_cost_rt": 200000},
    "quynhon": {"name": "Quy Nhơn (Bình Định)", "lat": 13.7830, "lng": 109.2197, "hub": "danang", "has_airport": True, "airport_name": "Sân bay Phù Cát (Quy Nhơn)", "hub_transfer_hours": 0.7, "hub_transfer_cost_rt": 180000},
    "hue": {"name": "Huế", "lat": 16.4637, "lng": 107.5909, "hub": "danang", "has_airport": True, "airport_name": "Sân bay Phú Bài (Huế)", "hub_transfer_hours": 0.5, "hub_transfer_cost_rt": 160000},
    "nghean": {"name": "Nghệ An (Vinh)", "lat": 18.6796, "lng": 105.6813, "hub": "hanoi", "has_airport": True, "airport_name": "Sân bay Vinh", "hub_transfer_hours": 0.4, "hub_transfer_cost_rt": 150000},
    "thanhhoa": {"name": "Thanh Hóa", "lat": 19.8067, "lng": 105.7852, "hub": "hanoi", "has_airport": True, "airport_name": "Sân bay Thọ Xuân / Nội Bài", "hub_transfer_hours": 2.5, "hub_transfer_cost_rt": 360000},
    # Miền Bắc
    "haiphong": {"name": "Hải Phòng", "lat": 20.8449, "lng": 106.6881, "hub": "hanoi", "has_airport": True, "airport_name": "Sân bay Cát Bi (Hải Phòng)", "hub_transfer_hours": 0.4, "hub_transfer_cost_rt": 150000},
    "quangninh": {"name": "Quảng Ninh", "lat": 20.9599, "lng": 107.0425, "hub": "hanoi", "has_airport": True, "airport_name": "Sân bay Vân Đồn / Nội Bài", "hub_transfer_hours": 2.5, "hub_transfer_cost_rt": 440000},
    "ninhbinh": {"name": "Ninh Bình", "lat": 20.2506, "lng": 105.9745, "hub": "hanoi", "has_airport": False, "airport_name": "Sân bay Nội Bài (Hà Nội)", "hub_transfer_hours": 2.2, "hub_transfer_cost_rt": 360000},
    "namdinh": {"name": "Nam Định", "lat": 20.4388, "lng": 106.1621, "hub": "hanoi", "has_airport": False, "airport_name": "Sân bay Nội Bài (Hà Nội)", "hub_transfer_hours": 2.2, "hub_transfer_cost_rt": 340000},
    "thaibinh": {"name": "Thái Bình", "lat": 20.4463, "lng": 106.3366, "hub": "hanoi", "has_airport": False, "airport_name": "Sân bay Nội Bài (Hà Nội)", "hub_transfer_hours": 2.5, "hub_transfer_cost_rt": 360000},
    "bacninh": {"name": "Bắc Ninh", "lat": 21.1861, "lng": 106.0763, "hub": "hanoi", "has_airport": False, "airport_name": "Sân bay Nội Bài (Hà Nội)", "hub_transfer_hours": 0.9, "hub_transfer_cost_rt": 200000},
    "thainguyen": {"name": "Thái Nguyên", "lat": 21.5672, "lng": 105.8252, "hub": "hanoi", "has_airport": False, "airport_name": "Sân bay Nội Bài (Hà Nội)", "hub_transfer_hours": 1.3, "hub_transfer_cost_rt": 240000},
}

ORIGIN_ALIASES: dict[str, str] = {
    "tp hcm": "hcm",
    "tphcm": "hcm",
    "ho chi minh": "hcm",
    "tp ho chi minh": "hcm",
    "thanh pho ho chi minh": "hcm",
    "sai gon": "hcm",
    "saigon": "hcm",
    "sg": "hcm",
    "hcm": "hcm",
    "ha noi": "hanoi",
    "hanoi": "hanoi",
    "hn": "hanoi",
    "da nang": "danang",
    "danang": "danang",
    "dn": "danang",
    "dong thap": "dongthap",
    "dongthap": "dongthap",
    "cao lanh": "dongthap",
    "sa dec": "dongthap",
    "can tho": "cantho",
    "tien giang": "tiengiang",
    "my tho": "tiengiang",
    "ben tre": "bentre",
    "vinh long": "vinhlong",
    "long an": "longan",
    "tan an": "longan",
    "an giang": "angiang",
    "long xuyen": "angiang",
    "chau doc": "angiang",
    "kien giang": "kiengiang",
    "rach gia": "kiengiang",
    "soc trang": "soctrang",
    "tra vinh": "travinh",
    "bac lieu": "baclieu",
    "ca mau": "camau",
    "tay ninh": "tayninh",
    "binh phuoc": "binhphuoc",
    "dong xoai": "binhphuoc",
    "hai phong": "haiphong",
    "hue": "hue",
    "thua thien hue": "hue",
    "nha trang": "nhatrang",
    "khanh hoa": "nhatrang",
    "da lat": "dalat",
    "dalat": "dalat",
    "lam dong": "dalat",
    "vung tau": "vungtau",
    "ba ria": "vungtau",
    "binh duong": "binhduong",
    "thu dau mot": "binhduong",
    "dong nai": "dongnai",
    "bien hoa": "dongnai",
    "dak lak": "daklak",
    "daklak": "daklak",
    "dak lawsk": "daklak",
    "dak lawk": "daklak",
    "dac lac": "daklak",
    "daclac": "daklak",
    "buon ma thuot": "daklak",
    "buon me thuot": "daklak",
    "buon me thuat": "daklak",
    "buon ma thuat": "daklak",
    "bmt": "daklak",
    "gia lai": "gialai",
    "pleiku": "gialai",
    "quy nhon": "quynhon",
    "binh dinh": "quynhon",
    "nghe an": "nghean",
    "vinh": "nghean",
    "thanh hoa": "thanhhoa",
    "quang ninh": "quangninh",
    "ha long": "quangninh",
    "phan thiet": "phanthiet",
    "binh thuan": "phanthiet",
    "ninh binh": "ninhbinh",
    "nam dinh": "namdinh",
    "thai binh": "thaibinh",
    "bac ninh": "bacninh",
    "thai nguyen": "thainguyen",
}

INTEREST_SYNONYMS: dict[str, list[str]] = {
    "biển": ["bien", "biển", "tam bien", "dao", "đảo", "vinh", "vịnh", "hoang hon"],
    "núi": ["nui", "núi", "mat me", "mát mẻ", "lanh", "lạnh", "san may", "săn mây", "cao nguyen"],
    "chill": ["chill", "thu gian", "thư giãn", "yen binh", "yên bình", "nhe nhang", "nhẹ nhàng", "nghi ngoi", "xa stress"],
    "ẩm thực": ["am thuc", "ẩm thực", "an ngon", "ăn ngon", "do an", "đồ ăn", "an uong", "ăn uống", "hai san", "hải sản", "food"],
    "nghỉ dưỡng": ["nghi duong", "nghỉ dưỡng", "resort", "sang trong", "sang trọng", "cao cap", "cao cấp", "staycation"],
    "cà phê": ["ca phe", "cà phê", "cafe", "coffee"],
    "văn hóa": ["van hoa", "văn hóa", "lich su", "lịch sử", "di san", "di sản", "pho co", "phố cổ", "tam linh", "tâm linh"],
    "khám phá": ["kham pha", "khám phá", "phuot", "phượt", "mao hiem", "mạo hiểm", "hang dong", "thien nhien", "thiên nhiên"],
    "hoang sơ": ["hoang so", "hoang sơ", "heo lanh", "hẻo lánh", "it nguoi", "ít người", "vang ve", "vắng vẻ", "bi mat", "an minh"],
    "hẻo lánh": ["heo lanh", "hẻo lánh", "it nguoi", "ít người", "vang ve", "vắng vẻ", "hoang vu", "di tron"],
    "trekking": ["trekking", "leo nui", "leo núi", "di bo rung", "xuyen rung"],
    "cắm trại": ["cam trai", "cắm trại", "camping", "ngu leu", "ngủ lều", "glamping"],
    "săn mây": ["san may", "săn mây", "bien may", "biển mây"],
    "chữa lành": ["chua lanh", "chữa lành", "healing", "xa stress", "yen tinh", "yên tĩnh"],
    "chụp ảnh": ["chup anh", "chụp ảnh", "check in", "checkin", "song ao", "sống ảo", "dep", "đẹp"],
    "lãng mạn": ["lang man", "lãng mạn", "cap doi", "cặp đôi", "ban gai", "bạn gái", "nguoi yeu", "người yêu", "couple"],
    "gia đình": ["gia dinh", "gia đình", "tre em", "trẻ em", "bo me", "bố mẹ", "nhom ban", "nhóm bạn"],
    "sông nước": ["song nuoc", "sông nước", "mien tay", "miền tây", "cho noi", "chợ nổi"],
}


def normalize_vi(text: str) -> str:
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    ascii_str = "".join(c for c in nfkd if not unicodedata.combining(c))
    cleaned = "".join(ch if ch.isalnum() or ch.isspace() else " " for ch in ascii_str.lower())
    return " ".join(cleaned.split())


def load_destinations() -> list[dict[str, Any]]:
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def resolve_origin(origin_text: Optional[str]) -> dict[str, Any]:
    if not origin_text:
        return ORIGIN_COORDS["hcm"]
    norm = normalize_vi(origin_text)
    if norm in ORIGIN_ALIASES:
        return ORIGIN_COORDS[ORIGIN_ALIASES[norm]]
    for alias, key in ORIGIN_ALIASES.items():
        if alias in norm:
            return ORIGIN_COORDS[key]
    for dest in load_destinations():
        if normalize_vi(dest["name"]) in norm or normalize_vi(dest["province"]) in norm:
            hub = "hcm"
            if dest["region"] in ("Miền Bắc", "Tây Bắc", "Đông Bắc"):
                hub = "hanoi"
            elif dest["region"] in ("Miền Trung", "Bắc Trung Bộ"):
                hub = "danang"
            return {
                "name": dest["name"],
                "lat": dest["lat"],
                "lng": dest["lng"],
                "hub": hub,
            }
    return {
        "name": origin_text.strip(),
        "lat": 10.7769,
        "lng": 106.7009,
        "hub": "hcm",
        "has_airport": False,
        "airport_name": "Sân bay Tân Sơn Nhất (TP.HCM)",
        "hub_transfer_hours": 2.5,
        "hub_transfer_cost_rt": 320000,
    }


def find_destination_by_name(query: str) -> Optional[dict[str, Any]]:
    norm_q = normalize_vi(query)
    if not norm_q:
        return None
    for dest in load_destinations():
        if dest["id"] == norm_q:
            return dest
        if normalize_vi(dest["name"]) in norm_q or norm_q in normalize_vi(dest["name"]):
            return dest
        if normalize_vi(dest["province"]) in norm_q:
            return dest
    return None


def expand_interests(interests: list[str]) -> set[str]:
    canonical: set[str] = set()
    for item in interests:
        norm = normalize_vi(item)
        if not norm:
            continue
        matched = False
        for tag, syns in INTEREST_SYNONYMS.items():
            if any(s in norm or norm in s for s in syns):
                canonical.add(tag)
                matched = True
        if not matched:
            canonical.add(norm)
    return canonical


def query_destination_db(
    origin_text: Optional[str],
    duration_days: int,
    interests: list[str],
    preferred_destination: Optional[str] = None,
    travel_month: Optional[int] = None,
    top_k: int = 8,
) -> list[tuple[dict[str, Any], float, list[str]]]:
    """
    QueryDestinationDBSkill:
    Lọc và chấm điểm sơ bộ các điểm đến Việt Nam từ kho dữ liệu tĩnh.
    """
    destinations = load_destinations()
    origin_info = resolve_origin(origin_text)
    origin_norm = normalize_vi(origin_info["name"])
    expanded_interests = expand_interests(interests)

    preferred_dest = find_destination_by_name(preferred_destination) if preferred_destination else None
    scored: list[tuple[dict[str, Any], float, list[str]]] = []

    for dest in destinations:
        # Không gợi ý lại chính điểm xuất phát trừ khi user yêu cầu rõ
        dest_norm = normalize_vi(dest["name"])
        if preferred_dest is None and (dest_norm == origin_norm or (origin_info["hub"] == dest["id"])):
            continue

        score = 35.0
        notes: list[str] = []

        # Ưu tiên tuyệt đối nếu người dùng đã nêu tên điểm đến cụ thể
        if preferred_dest and dest["id"] == preferred_dest["id"]:
            score += 100.0
            notes.append("Đúng điểm đến bạn yêu cầu")

        # Khớp sở thích (tags)
        dest_tags = {normalize_vi(t) for t in dest.get("tags", [])}
        dest_tags_raw = set(dest.get("tags", []))
        matched_tags = []
        for interest in expanded_interests:
            if interest in dest_tags_raw or normalize_vi(interest) in dest_tags:
                matched_tags.append(interest)
        if matched_tags:
            score += min(36.0, len(matched_tags) * 12.0)
            notes.append(f"Hợp gu: {', '.join(matched_tags[:3])}")

        # Khớp số ngày đi
        min_days = dest.get("min_days", 2)
        rec_days = dest.get("recommended_days", [2, 3])
        if duration_days < min_days:
            score -= 25.0
            notes.append(f"Hơi gấp cho lịch {duration_days} ngày (nên đi từ {min_days} ngày)")
        elif duration_days in rec_days:
            score += 14.0
            notes.append(f"Rất hợp lịch {duration_days} ngày")
        else:
            score += 6.0

        # Khớp mùa đẹp / mùa mưa
        if travel_month:
            if travel_month in dest.get("best_months", []):
                score += 12.0
                notes.append(f"Tháng {travel_month} đang vào mùa đẹp")
            elif travel_month in dest.get("rainy_months", []):
                score -= 10.0
                notes.append(f"Tháng {travel_month} thuộc mùa mưa truyền thống")

        # Ưu tiên khoảng cách hợp lý khi đi ngắn ngày (<= 3 ngày)
        hub = origin_info["hub"]
        t_info = dest.get("transport_from", {}).get(hub, {})
        road_h = t_info.get("road_hours")
        flight_h = t_info.get("flight_hours")
        if duration_days <= 2:
            if road_h is not None and road_h <= 4.5:
                score += 14.0
            elif flight_h is not None and flight_h <= 1.5:
                score += 6.0
            else:
                score -= 18.0
        elif duration_days == 3:
            if road_h is not None and road_h <= 6.5:
                score += 10.0
            elif flight_h is not None and flight_h <= 2.2:
                score += 8.0
            else:
                score -= 14.0

        scored.append((dest, round(score, 1), notes))

    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:top_k]

