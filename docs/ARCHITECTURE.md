# Kiến trúc Hệ thống — TripMate Vietnam AI

Tài liệu mô tả thiết kế dữ liệu 2 tầng, cơ chế điều phối `StateGraph` và phương pháp kỹ thuật bên trong từng Agent của `ai_service/`.

---

## 1. Lý do dùng kiến trúc Multi-Agent `StateGraph`

Xử lý bài toán tư vấn du lịch bằng 1 prompt đơn thường gặp 4 hạn chế:
1. **Thiếu dữ liệu thời gian thực:** LLM không biết thời tiết hiện tại, thời gian di chuyển thực tế hay quán ăn đang hoạt động.
2. **Sai lệch chi phí & chặng nối:** Dễ tính sai tổng tiền hoặc bỏ sót chặng trung chuyển từ tỉnh lẻ ra sân bay/ga tàu.
3. **Thiếu tính chủ động:** Không tự hỏi bổ sung khi thiếu thông tin bắt buộc và không có bước so sánh đa phân khúc.
4. **Khó chỉnh sửa cục bộ:** Khi người dùng chỉ muốn đổi 1 buổi hoặc giảm ngân sách, prompt đơn dễ viết lại toàn bộ làm mất ngữ cảnh trước đó.

Do đó lõi AI được tách thành **4 Agent chuyên biệt**, dùng chung 1 đối tượng trạng thái **`TripState`** (Pydantic), điều phối qua **`StateGraph`** có rẽ nhánh điều kiện và lưu trạng thái bền vững bằng **`SQLiteCheckpointer`**.

---

## 2. Sơ đồ luồng xử lý (`StateGraph`)

```mermaid
flowchart TD
    U["Client / Backend Proxy"] -->|"POST /api/chat"| API["FastAPI Server (src/main.py)"]
    API --> WF["Workflow & SQLiteCheckpointer (src/core/workflow.py)"]
    WF -->|"Tải TripState theo thread_id"| A1["Agent 1: Orchestrator (src/agents/orchestrator.py)"]

    A1 -->|"Thiếu thông tin bắt buộc / Câu hỏi tư vấn"| END1["Trả lời / Hỏi lại"]
    A1 -->|"Đủ thông tin & chưa có 3 gói"| A2["Agent 2: Research & Filter (src/agents/researcher.py)"]
    A1 -->|"Đã chọn 1 gói / Yêu cầu sửa lịch trình"| A4["Agent 4: Itinerary Planner (src/agents/planner.py)"]

    subgraph DataLayer["Tầng dữ liệu Hybrid"]
        DB["destinations.json (65 điểm đến VN)"]
        OM["Open-Meteo API (Thời tiết)"]
        OSRM["OSRM API (Khoảng cách đường bộ)"]
        TV["Tavily Search API (Khách sạn & quán ăn)"]
    end

    A2 --> DB
    A2 --> OM
    A2 --> OSRM
    A2 -->|"3–5 ứng viên đạt chuẩn + ds loại bỏ"| A3["Agent 3: Recommender & Scoring (src/agents/recommender.py)"]
    A3 -->|"Đóng gói 3 gói: Tiết kiệm / Cân bằng / Trải nghiệm"| END2["Dừng chờ chọn gói (Human-in-the-loop)"]

    A4 --> TV
    A4 -->|"Lịch trình Sáng/Trưa/Chiều/Tối + Giá từng mục"| END3["Hiển thị lịch trình & chờ tinh chỉnh"]

    END1 --> WF
    END2 --> WF
    END3 --> WF
    WF -->|"Lưu TripState vào data/sessions.db"| API
```

---

## 3. Hạ tầng lõi: `TripState`, `StateGraph` và `SQLiteCheckpointer`

- **`TripState` (`ai_service/src/core/models.py`):** Lưu toàn bộ ngữ cảnh phiên gồm `stage` (`collecting_info` / `awaiting_package_choice` / `itinerary_ready`), `requirements`, `candidates`, `filtered_out`, `packages`, `selected_package`, `itinerary_markdown`, `modification_history` và `agent_trace`.
- **`StateGraph` (`ai_service/src/core/graph.py`):** Cài đặt nhẹ theo mô hình đồ thị trạng thái (`add_node`, `add_edge`, `add_conditional_edges`, `compile`) bằng Python thuần, tránh phụ thuộc native DLL trên Windows.
- **`SQLiteCheckpointer` (`ai_service/src/core/graph.py`):** Lưu `TripState` theo `thread_id` vào `ai_service/data/sessions.db`, hỗ trợ khôi phục nguyên vẹn phiên khi tải lại trang (`GET /api/session/{thread_id}`).

---

## 4. Kiến trúc dữ liệu Hybrid 2 tầng

| Tầng | File nguồn | Dữ liệu | Vai trò |
| :--- | :--- | :--- | :--- |
| **Tĩnh (Static DB)** | `ai_service/data/destinations.json`, `src/tools/destinations.py` | 65 điểm đến VN + 36+ tỉnh xuất phát | Truy vấn tức thì (0ms): tọa độ `lat/lng`, tags, mùa đẹp/mùa mưa, khung chi phí 3 gói, sân bay đầu mối và đặc sản. |
| **Động (Live API)** | `ai_service/src/tools/weather.py` | Open-Meteo API | Dự báo mưa, nhiệt độ và mã thời tiết WMO theo tọa độ. |
| **Động (Live API)** | `ai_service/src/tools/distance.py` | OSRM Routing API | Tính khoảng cách & số giờ chạy đường bộ thực tế (fallback Haversine). |
| **Động (Live API)** | `ai_service/src/tools/places.py` | Tavily Search API | Chỉ gọi sau khi đã chốt gói (có cache theo phiên) để lấy khách sạn, quán ăn đang hoạt động. |

---

## 5. Chi tiết 4 Agent

| Agent | Bài toán | Kỹ thuật áp dụng |
| :--- | :--- | :--- |
| **Agent 1: Orchestrator** | Hiểu tiếng Việt tự nhiên, phân loại ý định và điều phối đúng nhánh | Hybrid NLU (LLM Structured JSON Slot-Filling + chuẩn hóa Unicode/Regex) + State-Driven Routing (FSM) |
| **Agent 2: Research & Filter** | Lọc 65 điểm đến theo gu, thời tiết thật và khoảng cách với độ trễ thấp | Content-Based Weighted Scoring + Parallel Tool Calling (`ThreadPoolExecutor`) + Hard Constraint Filtering + Haversine Fallback |
| **Agent 3: Recommender** | Đóng gói 3 phương án rõ rệt, tính đúng đa chặng & không sai lệch giá | Deterministic Cost Modeling + Multi-Leg Transit Decomposition + Multi-Objective Tier Allocation + Grounded NLG |
| **Agent 4: Itinerary Planner** | Lập lịch chi tiết kèm quán ăn/khách sạn thật, bảng giá và sửa cục bộ | Live RAG (Tavily + State Caching) + Budget Reconciliation + Incremental Human-in-the-loop Editing |

### Agent 1: Orchestrator (`ai_service/src/agents/orchestrator.py`)
- **Phân loại 6 intent:** `provide_info`, `ask_question`, `select_package`, `modify_itinerary`, `restart_search`, `general_chat`.
- **Hybrid NLU:** Kết hợp JSON mode với bộ bỏ dấu (`unicodedata.normalize`), bảng đồng nghĩa (`ORIGIN_ALIASES`, `INTEREST_SYNONYMS`) và Regex để xử lý lỗi gõ Telex (VD: `đắk lawsk` → Đắk Lắk) và khoảng ngân sách (`15 - 20 triệu` → `20.000.000`).
- **Selective State Merging:** Chỉ ghi đè trường mới, giữ nguyên ngữ cảnh cũ. Khi đang chờ chọn gói mà người dùng hỏi so sánh phương tiện, hệ thống trả lời tư vấn trực tiếp mà không vẽ lại 3 gói cũ.

### Agent 2: Research & Filter (`ai_service/src/agents/researcher.py`)
- **Weighted Scoring:** Chấm điểm 65 địa điểm theo điểm chỉ định (`+100`), tags khớp (`+12`/tag), số ngày khuyến nghị (`+14` / `-25`), mùa đẹp/mùa mưa (`+12` / `-10`) để lấy Top 8.
- **Parallel Tool Calling (`ThreadPoolExecutor`):** Gọi song song Open-Meteo và OSRM cho cả 8 ứng viên, rút độ trễ từ ~15s xuống ~1–2s.
- **Hard Filtering:** Loại các điểm có mã WMO mưa to/dông bão hoặc thời gian di chuyển quá dài so với số ngày, ghi rõ lý do vào `filtered_out`.

### Agent 3: Recommender & Scoring (`ai_service/src/agents/recommender.py`)
- **Deterministic Cost Modeling:** Tính 4 hạng mục chi phí bằng Python (Di chuyển, Lưu trú theo số phòng đôi, Ăn uống, Tham quan/Dự phòng), làm tròn `50.000đ`.
- **Multi-Leg Transit Decomposition:** Với tỉnh xuất phát không có sân bay (`has_airport=False`), tự động cộng Chặng 1 (xe trung chuyển ra sân bay/ga đầu mối) + Chặng 2 (máy bay/tàu chính).
- **Multi-Objective Tier Allocation:** Tối ưu 3 mục tiêu riêng cho *Tiết kiệm*, *Cân bằng*, *Trải nghiệm*; hỗ trợ kết hợp tàu hỏa & máy bay giữa 3 gói khi người dùng muốn cân nhắc, khóa cứng số liệu trước khi LLM biên tập phần giải thích.

### Agent 4: Itinerary Planner (`ai_service/src/agents/planner.py`)
- **Live RAG + State Caching:** Tìm khách sạn/quán ăn thực tế qua Tavily và lưu cache trong `state.live_places_context`.
- **Budget Reconciliation:** Chia lịch Sáng / Trưa / Chiều / Tối theo cụm địa lý, gắn giá VNĐ cạnh từng mục, cộng `Tạm tính Ngày X` và đối soát vào bảng dự trù 4 cột.
- **Incremental Editing:** Truyền `previous_itinerary` + `latest_modification` để chỉnh đúng phần yêu cầu mà giữ nguyên các ngày còn lại, kèm template dự phòng khi LLM gặp sự cố mạng.

---

## 6. Cơ chế phòng thủ vận hành

- **Auto-Model Discovery (`ai_service/src/core/llm.py`):** Truy vấn `client.models.list()` để chọn model chat Groq đang hoạt động, tự chuyển model nếu gặp `404`/`decommissioned` và lọc bỏ thẻ `<think>...</think>`.
- **Tách log lỗi khỏi UI:** Lỗi kỹ thuật chỉ ghi ra log phía server, không đẩy raw error lên giao diện người dùng.
