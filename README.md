# TripMate Vietnam

Full-stack travel recommendation and itinerary planning web application for Vietnam tourism. Combines a 4-agent Python/FastAPI service with an Express + TypeScript + MongoDB backend and a React + Tailwind CSS frontend.

[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![FastAPI](https://img.shields.io/badge/Python-FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Tests](https://img.shields.io/badge/Tests-Vitest%20%2B%20Playwright-1B4332)](https://playwright.dev/)

---

## Features

- **65-Destination Vietnam Catalog:** Diacritic-insensitive search, macro-region / travel style / best-month filters, 3D flip destination cards, local multi-photo galleries (`<` `>`), favorites, and direct handoff to the trip planner.
- **4-Agent Recommendation & Planning Pipeline:** Filters destinations against live weather forecasts (Open-Meteo) and road/multi-leg travel times (OSRM), then builds 3 comparable packages (*Budget / Balanced / Experience*) with itemized VND estimates.
- **Iterative Chat + Isolated Manual Edits:** Refine itineraries through conversation (budget, pacing, flight vs. train) or switch to manual editing. Custom titles, notes, manual itineraries, checklists, and expenses live under `userEdits` in MongoDB so AI revisions never overwrite user changes.
- **Trip Workspace, Group Expense Split & Sharing:** Guest try-out mode with automatic trip claiming on sign-in, personal travel profiles, packing checklists, private expense tracking with group split & minimum-transfer settlement, print/PDF export, and read-only public share links (with private expenses stripped out).

---

## Architecture

```text
+-------------------------------------------------------------------------+
|                       CLIENT (/client :5173)                            |
|  React 18 + TypeScript (Strict) + Vite + Tailwind CSS                   |
|  Pages: Home | Explore (65 Destinations) | Planner | My Trips |         |
|         Trip Detail (Itinerary/Checklist/Expenses & Split/Share)        |
|  Auth: JWT Bearer + Refresh Interceptor + Guest Trip Claim              |
+------------------------------------+------------------------------------+
                                     | HTTP/JSON (/api/*)
                                     v
+-------------------------------------------------------------------------+
|                    BACKEND API (/server :5000)                          |
|  Node.js + Express + TypeScript (Strict) + Mongoose + Zod               |
|  - Auth (bcrypt + JWT Access / HttpOnly Refresh Cookie)                 |
|  - Ownership checks on Trips & AI Thread IDs (anti-IDOR)                |
|  - Separate Trip storage: aiGenerated vs. userEdits                     |
|  - 65-Destination Catalog + Dynamic Local Multi-Photo Gallery Scanner   |
+-------------------+------------------------------------+----------------+
                    | Mongoose ODM                       | HTTP Proxy
                    v                                    v
+------------------------------------+   +--------------------------------+
|          MONGODB ATLAS             |   |   AI SERVICE (/ai_service)     |
|  Database: tripmate_vietnam        |   |  Python + FastAPI (:8000)      |
|  Collections (Indexed):            |   |  4-Agent StateGraph:           |
|   - users (email, travelProfile)   |   |   1. Orchestrator (Hybrid NLU) |
|   - trips (aiGenerated, userEdits) |   |   2. Research & Filter Agent   |
|   - favorites (userId+destId)      |   |   3. 3-Tier Scoring Agent      |
+------------------------------------+   |   4. Itinerary Planner Agent   |
                                         |  Sessions: SQLite              |
                                         |  APIs: Groq, Tavily,           |
                                         |  Open-Meteo, OSRM              |
                                         +--------------------------------+
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details on the multi-agent `StateGraph` and data layer.

---

## Tech Stack

| Layer | Stack |
| :--- | :--- |
| **Frontend (`/client`)** | React 18, TypeScript (`strict`), Vite, Tailwind CSS, React Router v7, Axios, Lucide Icons, Marked |
| **Backend (`/server`)** | Node.js, Express, TypeScript (`strict`), MongoDB, Mongoose, Zod, JWT, bcryptjs, Helmet, Express Rate Limit |
| **AI Service (`/ai_service`)** | Python 3.10+, FastAPI, Uvicorn, Pydantic, Groq API, Tavily Search, Open-Meteo, OSRM, SQLite |
| **Testing** | Vitest + Supertest (API integration & security tests), Playwright (browser E2E & responsive tests) |

---

## Repository Structure

```text
TripMate-AI-A-Multi-Agent-Travel-Planner-with-LangGraph/
├── client/                       # React + TypeScript + Tailwind frontend (:5173)
│   ├── e2e/                      # Playwright E2E tests
│   ├── public/images/anhdiadiem/ # Local multi-photo destination assets
│   ├── public/images/fallbacks/  # Regional fallback images + Hero backgrounds
│   ├── src/                      # Components, pages, API client, utils, styles
│   ├── DESIGN_SYSTEM.md          # UI tokens & component spec
│   └── playwright.config.ts
├── server/                       # Express + TypeScript + MongoDB API (:5000)
│   ├── scripts/                  # verify-db.ts, verify-images.ts
│   ├── src/                      # Config, models, schemas, services, routes
│   ├── tests/                    # Vitest + Supertest integration tests
│   └── .env.example
├── ai_service/                   # Python FastAPI + 4-Agent service (:8000)
│   ├── data/destinations.json    # 65 Vietnam destinations dataset
│   ├── src/                      # FastAPI app, StateGraph, 4 agents, tools
│   ├── requirements.txt
│   └── .env.example
├── docs/
│   ├── ARCHITECTURE.md           # Multi-agent architecture notes
│   └── testing/                  # QA checklist & test cases
├── run-dev.bat                   # Windows local launcher (no Docker)
└── README.md
```

---

## Environment Setup

### 1. AI Service (`.env` at repo root or `ai_service/.env`)

Copy `ai_service/.env.example` to `.env`:

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.3-70b-versatile
TAVILY_API_KEY=your_tavily_api_key_here
```

### 2. Backend Server (`server/.env`)

Copy `server/.env.example` to `server/.env`:

```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
AI_SERVICE_URL=http://127.0.0.1:8000

MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/tripmate_vietnam?retryWrites=true&w=majority
MONGODB_TEST_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/tripmate_vietnam_test?retryWrites=true&w=majority

JWT_ACCESS_SECRET=replace-with-at-least-32-chars-access-secret
JWT_REFRESH_SECRET=replace-with-at-least-32-chars-refresh-secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

---

## Running Locally on Windows

### Prerequisites
- Node.js v20+ and npm v10+
- Python 3.10+
- Google Chrome (for Playwright E2E tests)

### Quick Start (`run-dev.bat`)

Run from PowerShell or Command Prompt at the repository root:

```powershell
.\run-dev.bat
```

Starts all 3 services in separate windows:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`
- AI Service: `http://127.0.0.1:8000/health`

### Manual Startup (3 Terminals)

**1. AI Service (`:8000`)**
```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r ai_service\requirements.txt
$env:PYTHONPATH = "$PWD\ai_service"
.\.venv\Scripts\python.exe -m uvicorn src.main:app --host 127.0.0.1 --port 8000
```

**2. Backend API (`:5000`)**
```powershell
cd server
npm install
npm run dev
```

**3. Frontend (`:5173`)**
```powershell
cd client
npm install
npm run dev
```

---

## Testing

### Backend Integration & Security Tests (`Vitest` + `Supertest`)

Covers auth, JWT refresh cookies, travel profiles, Zod validation, destination catalog & favorites, anti-IDOR checks (`403 Forbidden`), preservation of `userEdits` across AI updates, and expense redaction on public share links:

```powershell
cd server
npm run typecheck
npm run verify:db
npm run verify:images
npm test
```

### Full-Stack E2E Tests (`Playwright`)

With all 3 services running (`.\run-dev.bat`):

```powershell
cd client
npm run typecheck
npm run build
npm run test:e2e
npm run test:e2e:headed
```

---

## Technical Notes

- **Decoupled AI vs. User Data:** `Trip` documents store `aiGenerated` (with revision history) separately from `userEdits` (`customTitle`, `manualItineraryMarkdown`, `preferManualItinerary`, `checklist`, `actualExpenses`). Re-running the planner never overwrites manual edits.
- **Session Ownership Guard:** Because `ai_service` uses a user-agnostic SQLite store, `/server` enforces ownership checks (`assertTripOwnership`) on every trip and `aiThreadId` before proxying requests.
- **Dynamic Local Media Gallery:** `/server` watches `client/public/images/anhdiadiem/` via directory `mtimeMs` to automatically group multi-photo sets per destination (`dalat.jpg`, `dalat2.jpg`, ...) with regional fallbacks under `/images/fallbacks/`.
- **Group Expense Settlement:** Computes equal per-person shares (supporting cases where total travelers exceed active payers), creditor/debtor balances, and minimum transfer steps.

---

## License

MIT — see [LICENSE](LICENSE).
