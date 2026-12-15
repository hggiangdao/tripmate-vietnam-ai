# 🇻🇳 TripMate Vietnam AI — Multi-Agent Travel Recommendation & Planning System

[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Groq](https://img.shields.io/badge/LLM-Groq%20API-F55036)](https://console.groq.com/)
[![SQLite](https://img.shields.io/badge/State-SQLite%20Checkpointer-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)](./Dockerfile)

An end-to-end **Multi-Agent AI Travel Recommendation & Planning System** tailored for domestic Vietnam travel (**65 destinations** across North, Central, Highlands, South, and Islands).

Unlike single-prompt itinerary generators that assume users already know where to go, **TripMate Vietnam AI** acts as an active travel consultant: it extracts requirements through natural Vietnamese conversation, filters destinations against **live weather and real road/air distances**, compares **3 strategic packages (*Budget – Balanced – Experience*)** with deterministic multi-leg cost estimates, generates itemized day-by-day itineraries grounded in live web search, and supports **Human-in-the-loop** iterative refinement.

---

## ✨ Key Features

- **4-Agent Stateful Orchestration (`StateGraph`):** Conditional routing across 4 specialized agents sharing a Pydantic `TripState`, persisted per session via `SQLiteCheckpointer`.
- **Works Even Without a Destination:** Actively asks clarifying questions when required inputs (`origin`, `duration_days`, `budget_vnd`) are missing and handles mid-flow Q&A without losing context.
- **Hybrid 2-Tier Data Architecture:**
  - *Static Layer:* Curated knowledge base of **65 Vietnamese destinations** (`data/destinations.json`) and **36+ provincial origins** with coordinates, seasonal data, airport hub metadata, and local specialties.
  - *Live Dynamic Layer:* Concurrent **Open-Meteo** weather forecasts, **OSRM** road routing (`ThreadPoolExecutor`), and cached **Tavily Search RAG** for real hotels & dining.
- **Deterministic Multi-Leg Cost Engine:** Automatically decomposes provincial-to-airport/station transfers (e.g., *Đồng Tháp → Tân Sơn Nhất → Nội Bài → Sa Pa*), flights, trains, accommodations, and daily expenses — preventing LLM arithmetic hallucinations.
- **3-Tier Package Comparison & Human-in-the-loop Editing:** Side-by-side comparison cards (*Budget / Balanced / Experience*), itemized cost breakdown per activity/day, natural chat revisions (budget cuts, schedule changes, transport swaps), and one-click **PDF export**.
- **Resilient LLM Client:** Automatic Groq active-model discovery (`models.list()`), JSON-mode fallback, and clean user-facing error isolation.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    U["User (Web Chat UI)"] -->|"POST /api/chat"| API["FastAPI Server (src/main.py)"]
    API --> WF["Workflow & SQLiteCheckpointer (src/core/workflow.py)"]
    WF -->|"Load TripState by thread_id"| A1["Agent 1: Orchestrator (src/agents/orchestrator.py)"]

    A1 -->|"Missing fields / Mid-flow Q&A"| END1["Ask / Advise User"]
    A1 -->|"Requirements complete"| A2["Agent 2: Research & Filter (src/agents/researcher.py)"]
    A1 -->|"Package selected / Edit request"| A4["Agent 4: Itinerary Planner (src/agents/planner.py)"]

    subgraph DataLayer["Hybrid 2-Tier Data Layer"]
        DB["destinations.json (65 VN Destinations)"]
        OM["Open-Meteo API (Live Weather)"]
        OSRM["OSRM API (Road Routing)"]
        TV["Tavily Search API (Live Hotels & Dining RAG)"]
    end

    A2 --> DB
    A2 --> OM
    A2 --> OSRM
    A2 -->|"Top 3–5 verified candidates"| A3["Agent 3: Recommender & Scoring (src/agents/recommender.py)"]
    A3 -->|"3-Tier Packages (Budget / Balanced / Experience)"| END2["Human-in-the-loop Pause"]

    A4 --> TV
    A4 -->|"Itemized Day-by-Day Plan + Budget Table"| END3["Render Markdown + PDF Export"]

    END1 --> WF
    END2 --> WF
    END3 --> WF
    WF -->|"Persist TripState to SQLite"| API
```

### Multi-Agent Responsibilities & Techniques

| Agent | Core Responsibility | Key Methods & Techniques |
| :--- | :--- | :--- |
| **Agent 1: Orchestrator** ([orchestrator.py](./src/agents/orchestrator.py)) | Intent detection, requirement extraction, mid-flow Q&A & routing | **Hybrid NLU** (LLM Structured JSON Slot-Filling + Unicode/Regex fallback) + **State-Driven Conditional Routing (FSM)** |
| **Agent 2: Research & Filter** ([researcher.py](./src/agents/researcher.py)) | Candidate scoring, weather & travel-time feasibility filtering | **Content-Based Weighted Scoring** + **Parallel Tool Calling (`ThreadPoolExecutor`)** + **Hard Constraint Filtering** + **Haversine Fallback** |
| **Agent 3: Recommender** ([recommender.py](./src/agents/recommender.py)) | Cost estimation & 3-tier strategic packaging | **Deterministic Cost Modeling** + **Multi-Leg Transit Decomposition** + **Multi-Objective Tier Allocation** + **Grounded NLG** |
| **Agent 4: Itinerary Planner** ([planner.py](./src/agents/planner.py)) | Day-by-day scheduling, budget reconciliation & iterative edits | **Live RAG (Tavily + State Caching)** + **Structured Prompting** + **Incremental Context-Preserving Editing** |

> 📖 For a deep-dive technical walkthrough (in Vietnamese) with concrete Input → Processing → Output examples for each agent, see **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)**.

---

## 📁 Project Structure

```text
.
├── src/                        # Backend & Multi-Agent source code
│   ├── main.py                 # FastAPI app, REST endpoints & static serving
│   ├── core/                   # Core infrastructure
│   │   ├── models.py           # Pydantic schemas (TripState, TravelPackage, ...)
│   │   ├── llm.py              # Groq client with auto-model discovery
│   │   ├── graph.py            # StateGraph engine & SQLiteCheckpointer
│   │   └── workflow.py         # Multi-Agent graph compilation & session API
│   ├── agents/                 # 4 Specialized AI Agents
│   │   ├── orchestrator.py     # Agent 1: NLU, state manager & router
│   │   ├── researcher.py       # Agent 2: DB query, Open-Meteo & OSRM filtering
│   │   ├── recommender.py      # Agent 3: Multi-leg costing & 3-tier packaging
│   │   └── planner.py          # Agent 4: Tavily RAG, scheduling & HITL edits
│   └── tools/                  # Data & Live API tools
│       ├── destinations.py     # 65-destination search & 36+ province origin resolver
│       ├── weather.py          # Open-Meteo Weather API client
│       ├── distance.py         # OSRM Routing API client + Haversine fallback
│       └── places.py           # Tavily Search API wrapper
├── web/                        # Frontend Web App (Vanilla HTML/CSS/JS)
│   ├── index.html
│   └── static/
│       ├── style.css
│       └── script.js
├── data/
│   └── destinations.json       # Curated dataset of 65 Vietnam destinations
├── docs/
│   └── ARCHITECTURE.md         # Detailed architecture & agent methods guide
├── .env.example                # Environment variable template
├── Dockerfile                  # Containerized deployment
├── requirements.txt            # Lightweight Python dependencies
└── run.bat                     # One-click launcher for Windows
```

---

## 🚀 Quick Start

### Prerequisites
- **Python 3.10+**
- A free **Groq API Key** ([console.groq.com](https://console.groq.com))
- *(Recommended)* A free **Tavily API Key** ([tavily.com](https://tavily.com)) for live hotel & dining search *(Open-Meteo and OSRM require no API key)*

### 1. Clone & Configure Environment
```bash
git clone https://github.com/hggiangdao/tripmate-vietnam-ai.git
cd tripmate-vietnam-ai
cp .env.example .env
```
Edit `.env` and add your keys:
```env
GROQ_API_KEY=your_groq_api_key
TAVILY_API_KEY=your_tavily_api_key
```

### 2. Run Locally

**Windows (One-Click):**
Double-click **`run.bat`** (or run `.\run.bat` in PowerShell). It automatically sets up `.venv`, starts the FastAPI server, and opens the browser at `http://127.0.0.1:8000/`.

**Manual (Windows / macOS / Linux):**
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python -m src.main
```
Then open **`http://127.0.0.1:8000/`**.

### 3. Run with Docker
```bash
docker build -t tripmate-vietnam-ai .
docker run --env-file .env -p 8000:8000 tripmate-vietnam-ai
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Interactive Chat & 3-Tier Package Comparison Web UI |
| `POST` | `/api/chat` | Send a user message or select a package (`selected_package_tier`) |
| `GET` | `/api/session/{thread_id}` | Restore full conversation history and `TripState` from SQLite |
| `POST` | `/api/session/reset` | Start a new planning session |
| `GET` | `/api/destinations` | List all 65 Vietnam destinations in the knowledge base |
| `GET` | `/health` | Service health check |

---

## 💬 Example Multi-Turn Flow

1. **User:** *"Mình muốn đi du lịch 3 ngày 2 đêm với bạn gái, ngân sách 8 triệu cho 2 đứa, thích chill và đồ ăn ngon."*
   - **Agent 1** detects missing `origin` and asks where the user is departing from.
2. **User:** *"Tụi mình đi từ TP.HCM, miễn đừng dính mưa bão."*
   - **Agent 2** scores 65 destinations and runs parallel **Open-Meteo + OSRM** checks, filtering out stormy locations.
   - **Agent 3** presents **3 packages** (*Budget: Mũi Né*, *Balanced: Đà Lạt*, *Experience: Phú Quốc*) with multi-leg transport & cost breakdowns, pausing for user choice.
3. **User:** Clicks **"Chọn Gói Cân bằng — Đà Lạt"**.
   - **Agent 4** fetches live boutique hotels & local eateries via **Tavily**, builds a day-by-day schedule with inline prices per activity/day, and outputs a reconciled 4-column budget table.
4. **User:** *"Bỏ săn mây sáng ngày 2, đổi sang café gần trung tâm và giảm ngân sách xuống 6,5 triệu."*
   - **Agent 1 → Agent 4** updates only Day 2 morning and downgrades accommodation to match `6,500,000 VND` while preserving Day 1 & Day 3.

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](./LICENSE) file for details.
