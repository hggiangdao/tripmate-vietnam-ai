# 🧠 Tài liệu Kiến trúc Hệ thống — TripMate Vietnam AI (Multi-Agent System)

Tài liệu này mô tả chi tiết tư duy thiết kế, kiến trúc dữ liệu 2 tầng, cơ chế điều phối `StateGraph` và phương pháp kỹ thuật bên trong từng Agent của dự án.

---

## 1. Tại sao dùng kiến trúc Multi-Agent StateGraph thay vì 1 prompt đơn?

Nếu chỉ gọi 1 lần LLM, bài toán tư vấn du lịch sẽ gặp 4 hạn chế lớn:
1. **Ảo giác dữ liệu thực tế (Hallucination):** LLM không nắm thời tiết hiện tại, thời gian chạy xe thực tế hay quán ăn đang mở cửa.
2. **Sai lệch chi phí & thiếu chặng di chuyển:** LLM dễ tính sai phép cộng trừ hoặc bỏ sót chặng trung chuyển từ tỉnh lẻ ra sân bay.
3. **Thiếu tính chủ động:** Không hỏi lại khi thiếu thông tin bắt buộc và không có bước so sánh đa phân khúc.
4. **Khó chỉnh sửa cục bộ:** Khi người dùng yêu cầu sửa 1 buổi hoặc giảm ngân sách, prompt đơn dễ viết lại toàn bộ làm mất ngữ cảnh cũ.

Vì vậy, hệ thống được tách thành **4 Agent chuyên biệt**, chia sẻ chung 1 đối tượng trạng thái **`TripState`** (Pydantic), điều hướng bằng **`StateGraph`** có rẽ nhánh điều kiện và lưu bền vững qua **`SQLiteCheckpointer`**.

---

## 2. Sơ đồ kiến trúc tổng thể (`StateGraph`)

```mermaid
flowchart TD
    U["Người dùng (Web Chat UI)"] -->|"POST /api/chat"| API["FastAPI Server (src/main.py)"]
    API --> WF["Workflow & SQLiteCheckpointer (src/core/workflow.py)"]
    WF -->|"Tải TripState theo thread_id"| A1["Agent 1: Orchestrator (src/agents/orchestrator.py)"]

    A1 -->|"Thiếu thông tin bắt buộc / Câu hỏi tư vấn"| END1["Trả lời / Hỏi lại User"]
    A1 -->|"Đủ thông tin & chưa có 3 gói"| A2["Agent 2: Research & Filter (src/agents/researcher.py)"]
    A1 -->|"Khách đã chọn 1 gói / Yêu cầu sửa lịch trình"| A4["Agent 4: Itinerary Planner (src/agents/planner.py)"]

    subgraph DataLayer["Tầng dữ liệu Hybrid"]
        DB["destinations.json (65 điểm đến VN)"]
        OM["Open-Meteo API (Thời tiết live)"]
        OSRM["OSRM API (Khoảng cách đường bộ)"]
        TV["Tavily Search API (Khách sạn & quán ăn live)"]
    end

    A2 --> DB
    A2 --> OM
    A2 --> OSRM
    A2 -->|"3–5 ứng viên đạt chuẩn + ds loại bỏ"| A3["Agent 3: Recommender & Scoring (src/agents/recommender.py)"]
    A3 -->|"Đóng gói 3 thẻ: Tiết kiệm / Cân bằng / Trải nghiệm"| END2["Dừng chờ User chọn gói (Human-in-the-loop)"]

    A4 --> TV
    A4 -->|"Lịch trình Sáng/Trưa/Chiều/Tối + Giá từng mục"| END3["Hiển thị lịch trình + Xuất PDF + Chờ tinh chỉnh"]

    END1 --> WF
    END2 --> WF
    END3 --> WF
    WF -->|"Lưu TripState vào data/sessions.db"| API
```

---

## 3. Hạ tầng lõi: `TripState`, `StateGraph` và `SQLiteCheckpointer`

- **`TripState` ([src/core/models.py](../src/core/models.py)):** Quản lý thống nhất toàn bộ phiên làm việc gồm `stage` (`collecting_info` / `awaiting_package_choice` / `itinerary_ready`), `requirements`, `candidates`, `filtered_out`, `packages`, `selected_package`, `itinerary_markdown`, `modification_history` và `agent_trace`.
- **`StateGraph` ([src/core/graph.py](../src/core/graph.py)):** Cài đặt nhẹ theo kiến trúc LangGraph (`add_node`, `add_edge`, `add_conditional_edges`, `compile`) hoàn toàn bằng Python thuần, không phụ thuộc native DLL.
- **`SQLiteCheckpointer` ([src/core/graph.py](../src/core/graph.py)):** Lưu bền vững `TripState` theo `thread_id` vào `data/sessions.db`, cho phép khôi phục nguyên vẹn lịch sử hội thoại khi tải lại trang (`GET /api/session/{thread_id}`).

---

## 4. Kiến trúc dữ liệu Hybrid 2 tầng

| Tầng | File nguồn | Bản chất dữ liệu | Vai trò |
| :--- | :--- | :--- | :--- |
| **Tầng Tĩnh (Static DB)** | [data/destinations.json](../data/destinations.json) & [src/tools/destinations.py](../src/tools/destinations.py) | **65 điểm đến VN** + **36+ tỉnh xuất phát** | Truy vấn tức thì (0ms), chứa tọa độ `lat/lng`, tags sở thích, mùa đẹp/mùa mưa, khung chi phí 3 gói, sân bay đầu mối và đặc sản địa phương. |
| **Tầng Động (Live APIs)** | [src/tools/weather.py](../src/tools/weather.py) | **Open-Meteo API** *(miễn phí)* | Dự báo mưa, nhiệt độ và mã thời tiết WMO thực tế theo tọa độ. |
| **Tầng Động (Live APIs)** | [src/tools/distance.py](../src/tools/distance.py) | **OSRM Routing API** *(miễn phí)* | Tính khoảng cách & số giờ chạy đường bộ thực tế (có fallback Haversine). |
| **Tầng Động (Live APIs)** | [src/tools/places.py](../src/tools/places.py) | **Tavily Search API** | Chỉ gọi sau khi khách chọn 1 gói (có cache) để tìm khách sạn, quán ăn, quán café đang hoạt động. |

---

## 5. Giải phẫu 4 AI Agents (Phương pháp & Ví dụ thực tế)

### Bảng tóm tắt phương pháp cốt lõi

| Agent | Bài toán cần giải | Phương pháp / Kỹ thuật cốt lõi |
| :--- | :--- | :--- |
| **Agent 1: Orchestrator** | Hiểu ngôn ngữ tự nhiên tiếng Việt, phân loại ý định và điều phối đúng luồng | **Hybrid NLU** (LLM Structured JSON Slot-Filling + Unicode/Regex Heuristic) + **State-Driven Conditional Routing (FSM)** |
| **Agent 2: Research & Filter** | Lọc 65 điểm đến theo sở thích, thời tiết thật và khoảng cách thật với độ trễ thấp | **Content-Based Weighted Scoring** + **Parallel Tool Calling (`ThreadPoolExecutor`)** + **Hard Constraint Filtering** + **Haversine Fallback** |
| **Agent 3: Recommender** | Đóng gói 3 phương án khác biệt rõ rệt, tính đúng đa chặng & không bịa giá | **Deterministic Cost Modeling** + **Multi-Leg Transit Decomposition** + **Multi-Objective Tier Allocation** + **Grounded NLG** |
| **Agent 4: Itinerary Planner** | Lập lịch chi tiết có quán ăn/khách sạn thật, giá từng mục và sửa cục bộ được | **Live RAG (Tavily Search + State Caching)** + **Structured Prompting & Budget Reconciliation** + **Incremental Human-in-the-loop Editing** |

---

### 🔹 Agent 1: Orchestrator & State Manager ([src/agents/orchestrator.py](../src/agents/orchestrator.py))
* **Phương pháp:**
  1. **LLM Structured Output / Slot-Filling (JSON Mode):** Phân loại 6 `intent` (`provide_info`, `ask_question`, `select_package`, `modify_itinerary`, `restart_search`, `general_chat`) và trích xuất `TripRequirements`.
  2. **Hybrid NLU:** Bổ sung bộ chuẩn hóa bỏ dấu (`unicodedata.normalize`), bảng ánh xạ đồng nghĩa (`ORIGIN_ALIASES`, `INTEREST_SYNONYMS`) và Regex để xử lý lỗi gõ Telex (`đắk lawsk` → Đắk Lắk) và khoảng ngân sách (`15 - 20 triệu` → lấy mức trần `20.000.000`).
  3. **Selective State Merging & Conditional Routing (FSM):** Chỉ cập nhật trường mới, bảo toàn ngữ cảnh cũ và rẽ nhánh chính xác (`ask_user` / `to_researcher` / `to_planner`).
* **Ví dụ:**
  - *Input:* `"tui ở đắk lawsk muốn đi biển 3 ngày 2 đêm ngân sách 8 - 10 triệu"` → Trích xuất `origin="Đắk Lắk (Buôn Ma Thuột)"`, `interests=["biển"]`, `duration_days=3`, `budget_vnd=10_000_000` → rẽ nhánh `to_researcher`.
  - *Tư vấn giữa luồng:* Đang chờ chọn gói mà khách hỏi `"đi tàu hỏa liệu có tốt hơn máy bay không?"` → nhận diện `intent="ask_question"` → trả lời phân tích trực tiếp mà không vẽ lại 3 thẻ cũ.

### 🔹 Agent 2: Research & Filter Agent ([src/agents/researcher.py](../src/agents/researcher.py))
* **Phương pháp:**
  1. **Content-Based Weighted Scoring:** Chấm điểm 65 điểm đến theo điểm chỉ định (`+100`), tags khớp (`+12`/tag), số ngày khuyến nghị (`+14` / `-25`), mùa đẹp/mùa mưa (`+12` / `-10`) → chọn Top 8.
  2. **Parallel Tool Calling (`ThreadPoolExecutor`):** Chạy 8 luồng song song gọi đồng thời Open-Meteo và OSRM, giảm độ trễ từ ~15s xuống ~1–2s.
  3. **Hard Constraint Filtering + Graceful Degradation:** Loại điểm có mã WMO mưa to/dông bão hoặc thời gian di chuyển bất hợp lý; fallback Haversine & mùa vụ khi mất mạng.
* **Ví dụ:** Từ TP.HCM đi 3 ngày, thích chill & ẩm thực → lọc song song 8 ứng viên → tự loại các điểm đang có dông mưa 100% (ghi rõ vào `filtered_out`) và chuyển Top 5 sạch cho Agent 3.

### 🔹 Agent 3: Recommendation & Scoring Agent ([src/agents/recommender.py](../src/agents/recommender.py))
* **Phương pháp:**
  1. **Deterministic Cost Modeling:** Tính toán 4 hạng mục chi phí bằng code Python (Di chuyển, Lưu trú theo số phòng đôi, Ăn uống, Tham quan/Dự phòng) làm tròn `50.000đ`.
  2. **Multi-Leg Transit Decomposition:** Nếu tỉnh xuất phát chưa có sân bay (`has_airport=False`), tự động cộng Chặng 1 (xe trung chuyển từ tỉnh ↔ sân bay/ga đầu mối) + Chặng 2 (máy bay/tàu chính).
  3. **Multi-Objective Tier Allocation & Grounded NLG:** Tối ưu 3 hàm mục tiêu cho 3 gói (`Budget`, `Balanced`, `Experience`); hỗ trợ phân bổ hỗn hợp tàu hỏa & máy bay giữa 3 gói khi khách muốn cân nhắc; khóa cứng số liệu và để LLM biên tập lý do/ưu nhược điểm.
* **Ví dụ:** Tuyến `Đồng Tháp → Sa Pa` (5N4Đ, 2 người, 15–20tr, so sánh máy bay & tàu hỏa):
  - 🟢 **Tiết kiệm (~11,8tr):** Xe Đồng Tháp → Ga Sài Gòn + Tàu hỏa khứ hồi + bus Sa Pa.
  - 🔵 **Cân bằng (~18,8tr):** Xe Đồng Tháp → Tân Sơn Nhất + Bay SGN↔HAN + Tàu hỏa đêm Hà Nội ↔ Lào Cai.
  - 🟣 **Trải nghiệm (~28,4tr):** Xe Đồng Tháp → Tân Sơn Nhất + Máy bay khứ hồi + Resort 4–5★.

### 🔹 Agent 4: Itinerary Planner Agent ([src/agents/planner.py](../src/agents/planner.py))
* **Phương pháp:**
  1. **Live RAG + State Caching:** Gọi Tavily Search lấy khách sạn/quán ăn thực tế và cache trong `state.live_places_context`.
  2. **Structured Prompting & Budget Reconciliation:** Sắp xếp Sáng / Trưa / Chiều / Tối theo cụm địa lý, gắn giá VNĐ ngay bên cạnh từng hoạt động, cộng `Tạm tính Ngày X` và đối soát trong Bảng dự trù 4 cột.
  3. **Incremental Context-Preserving Editing (Human-in-the-loop):** Truyền `previous_itinerary` + `latest_modification` để sửa cục bộ đúng phần khách yêu cầu mà giữ nguyên các ngày còn lại.
  4. **Template-Based Deterministic Fallback:** Đảm bảo luôn trả về lịch trình sạch đẹp nếu LLM gặp sự cố mạng.

---

## 6. Lớp phòng thủ & tối ưu vận hành

- **Auto-Model Discovery ([src/core/llm.py](../src/core/llm.py)):** Tự truy vấn `client.models.list()` để chọn model chat Groq đang hoạt động, tự chuyển model nếu bị `404`/`decommissioned`, và dọn thẻ `<think>...</think>` của model reasoning.
- **Tách biệt lỗi kỹ thuật khỏi UI khách hàng:** Lỗi API chỉ ghi ra log server, không hiển thị raw error lên giao diện người dùng.
