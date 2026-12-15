from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any, Optional

import certifi
from dotenv import load_dotenv
from groq import Groq

_SERVICE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(_SERVICE_DIR / ".env")
load_dotenv(_SERVICE_DIR.parent / ".env")
os.environ["SSL_CERT_FILE"] = certifi.where()
os.environ["REQUESTS_CA_BUNDLE"] = certifi.where()

# Danh sách ưu tiên các model chat mạnh của Groq (tự động dò từ account nếu model cũ bị gỡ)
PREFERRED_MODELS = [
    "llama-3.3-70b-versatile",
    "openai/gpt-oss-120b",
    "meta-llama/llama-4-maverick-17b-128e-instruct",
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "qwen/qwen3-32b",
    "openai/gpt-oss-20b",
    "llama-3.1-8b-instant",
]

NON_CHAT_KEYWORDS = (
    "whisper",
    "tts",
    "playai",
    "guard",
    "safeguard",
    "embed",
    "distil-whisper",
    "prompt-guard",
    "orpheus",
)

_RESOLVED_MODEL: Optional[str] = None


def _get_client() -> Groq:
    api_key = (os.getenv("GROQ_API_KEY") or "").strip().strip('"').strip("'")
    if not api_key:
        raise ValueError("Thiếu GROQ_API_KEY trong file .env")
    return Groq(api_key=api_key, timeout=25.0)


def _discover_available_models(client: Groq) -> list[str]:
    """Lấy danh sách model chat đang hoạt động trực tiếp từ tài khoản Groq của người dùng."""
    env_model = (os.getenv("GROQ_MODEL") or "").strip()
    try:
        resp = client.models.list()
        live_ids = [
            m.id
            for m in (resp.data or [])
            if getattr(m, "id", None)
            and not any(bad in m.id.lower() for bad in NON_CHAT_KEYWORDS)
        ]
    except Exception as exc:
        print(f"[Groq models.list failed]: {exc}", flush=True)
        live_ids = []

    ordered: list[str] = []
    if env_model and (not live_ids or env_model in live_ids):
        ordered.append(env_model)

    for cand in PREFERRED_MODELS:
        if (not live_ids or cand in live_ids) and cand not in ordered:
            ordered.append(cand)

    for m_id in live_ids:
        if m_id not in ordered:
            ordered.append(m_id)

    return ordered or list(PREFERRED_MODELS)


def _call_with_auto_model(
    client: Groq,
    messages: list[dict[str, str]],
    temperature: float,
    max_tokens: int,
    json_mode: bool = False,
    preferred_model: Optional[str] = None,
) -> str:
    global _RESOLVED_MODEL

    candidates: list[str] = []
    if preferred_model:
        candidates.append(preferred_model)
    if _RESOLVED_MODEL and _RESOLVED_MODEL not in candidates:
        candidates.append(_RESOLVED_MODEL)
    for m in _discover_available_models(client):
        if m not in candidates:
            candidates.append(m)

    last_err: Optional[Exception] = None

    for model_id in candidates[:5]:
        kwargs: dict[str, Any] = {
            "model": model_id,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "messages": messages,
        }
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}

        try:
            completion = client.chat.completions.create(**kwargs)
            content = (completion.choices[0].message.content or "").strip()
            if _RESOLVED_MODEL != model_id:
                _RESOLVED_MODEL = model_id
                print(f"[Groq] Using active model: {model_id}", flush=True)
            return content
        except Exception as err:
            err_str = str(err).lower()
            last_err = err
            # Nếu chỉ bị lỗi json_object mode trên model này -> thử lại cùng model không bật json_object
            if json_mode and ("json" in err_str or "response_format" in err_str):
                try:
                    kwargs.pop("response_format", None)
                    completion = client.chat.completions.create(**kwargs)
                    content = (completion.choices[0].message.content or "").strip()
                    if _RESOLVED_MODEL != model_id:
                        _RESOLVED_MODEL = model_id
                        print(f"[Groq] Using active model (plain JSON): {model_id}", flush=True)
                    return content
                except Exception as plain_err:
                    last_err = plain_err
                    err_str = str(plain_err).lower()

            # Nếu model không tồn tại / bị gỡ / không có quyền -> thử model kế tiếp
            if any(k in err_str for k in ("model_not_found", "decommissioned", "does not exist", "not found", "404")):
                print(f"[Groq] Model '{model_id}' unavailable, trying next...", flush=True)
                if _RESOLVED_MODEL == model_id:
                    _RESOLVED_MODEL = None
                continue

            print(f"[Groq] Error on '{model_id}': {err}", flush=True)
            continue

    raise last_err or RuntimeError("Không thể kết nối tới model Groq khả dụng.")


def chat_text(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.4,
    max_tokens: int = 3200,
    model: Optional[str] = None,
) -> str:
    client = _get_client()
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]
    return _call_with_auto_model(
        client=client,
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
        json_mode=False,
        preferred_model=model,
    )


def chat_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
    max_tokens: int = 2400,
    model: Optional[str] = None,
) -> dict[str, Any]:
    client = _get_client()
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]
    raw = _call_with_auto_model(
        client=client,
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
        json_mode=True,
        preferred_model=model,
    )
    return _parse_json_safe(raw)


def _parse_json_safe(raw: str) -> dict[str, Any]:
    cleaned = raw.strip()
    # Loại bỏ thẻ <think>...</think> nếu dùng các model reasoning như Qwen3
    cleaned = re.sub(r"<think>.*?</think>", "", cleaned, flags=re.DOTALL).strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else {"data": parsed}
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if match:
            try:
                parsed = json.loads(match.group(0))
                return parsed if isinstance(parsed, dict) else {"data": parsed}
            except json.JSONDecodeError:
                pass
    return {}
