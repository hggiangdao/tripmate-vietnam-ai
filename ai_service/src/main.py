from __future__ import annotations

import os
from pathlib import Path
import traceback
from typing import Literal, Optional

import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel

from src.core.workflow import get_session_state, reset_session, run_travel_chat
from src.tools.destinations import load_destinations

ROOT_DIR = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT_DIR / "web"

app = FastAPI(
    title="TripMate Vietnam AI Service",
    description="Multi-Agent Travel Recommendation & Planning Microservice (Vietnam Edition)",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount(
    "/static",
    StaticFiles(directory=str(WEB_DIR / "static")),
    name="static",
)

templates = Jinja2Templates(directory=str(WEB_DIR))


class ChatRequest(BaseModel):
    message: str = ""
    thread_id: Optional[str] = None
    selected_package_tier: Optional[Literal["budget", "balanced", "experience"]] = None
    language: Literal["vi", "en"] = "vi"


class ResetRequest(BaseModel):
    thread_id: Optional[str] = None


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={},
    )


@app.post("/api/chat")
async def chat_endpoint(request_data: ChatRequest):
    try:
        msg = request_data.message.strip()
        if not msg and not request_data.selected_package_tier:
            return JSONResponse(
                status_code=400,
                content={"success": False, "error": "Vui lòng nhập yêu cầu hoặc chọn một gói du lịch."},
            )

        result = run_travel_chat(
            user_input=msg,
            thread_id=request_data.thread_id,
            selected_package_tier=request_data.selected_package_tier,
            language=request_data.language,
        )
        return JSONResponse(content={"success": True, **result})
    except Exception as exc:
        print("ERROR /api/chat:", exc)
        traceback.print_exc()
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": f"Lỗi hệ thống: {exc}"},
        )


@app.post("/api/travel")
async def legacy_travel_endpoint(request_data: ChatRequest):
    return await chat_endpoint(request_data)


@app.get("/api/session/{thread_id}")
async def load_session_endpoint(thread_id: str):
    session = get_session_state(thread_id)
    if not session:
        return JSONResponse(content={"success": True, "found": False, "thread_id": thread_id})
    return JSONResponse(content={"success": True, "found": True, **session})


@app.post("/api/session/reset")
async def reset_session_endpoint(request_data: ResetRequest):
    session = reset_session(request_data.thread_id)
    return JSONResponse(content={"success": True, **session})


@app.get("/api/destinations")
async def destinations_endpoint():
    items = load_destinations()
    return JSONResponse(
        content={
            "success": True,
            "count": len(items),
            "destinations": [
                {
                    "id": d["id"],
                    "name": d["name"],
                    "province": d["province"],
                    "region": d["region"],
                    "tags": d["tags"],
                    "best_months": d["best_months"],
                }
                for d in items
            ],
        }
    )


@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "app": "TripMate Vietnam AI",
        "version": "2.0.0",
    }


@app.get("/favicon.ico")
async def favicon():
    return JSONResponse(content={})


if __name__ == "__main__":
    import socket
    import threading
    import time
    import webbrowser

    def _open_browser_when_ready():
        for _ in range(40):
            try:
                with socket.create_connection(("127.0.0.1", 8000), timeout=0.3):
                    webbrowser.open("http://127.0.0.1:8000/")
                    return
            except OSError:
                time.sleep(0.25)

    threading.Thread(target=_open_browser_when_ready, daemon=True).start()

    print("\n" + "=" * 62)
    print("  TripMate Vietnam AI — Multi-Agent Travel Planner")
    print("  Dang chay tai: http://127.0.0.1:8000/")
    print("  (Nhan Ctrl + C de dung server)")
    print("=" * 62 + "\n")
    uvicorn.run(
        app,
        host="127.0.0.1",
        port=8000,
        reload=False,
    )
