from __future__ import annotations

import uuid
from pathlib import Path
from typing import Any, Literal, Optional

from src.agents.orchestrator import orchestrator_agent, route_after_orchestrator
from src.agents.planner import planner_agent
from src.agents.recommender import recommender_agent
from src.agents.researcher import research_agent
from src.core.graph import END, START, SQLiteCheckpointer, StateGraph
from src.core.models import ChatMessage, TripState

ROOT_DIR = Path(__file__).resolve().parents[2]
SESSION_DB_PATH = ROOT_DIR / "data" / "sessions.db"

checkpointer = SQLiteCheckpointer(SESSION_DB_PATH)


def _build_travel_graph():
    graph = StateGraph()
    graph.add_node("orchestrator_agent", orchestrator_agent)
    graph.add_node("research_agent", research_agent)
    graph.add_node("recommender_agent", recommender_agent)
    graph.add_node("planner_agent", planner_agent)

    graph.add_edge(START, "orchestrator_agent")
    graph.add_conditional_edges(
        "orchestrator_agent",
        route_after_orchestrator,
        {
            "ask_user": END,
            "to_researcher": "research_agent",
            "to_planner": "planner_agent",
        },
    )
    graph.add_edge("research_agent", "recommender_agent")
    graph.add_edge("recommender_agent", END)
    graph.add_edge("planner_agent", END)

    return graph.compile(checkpointer=checkpointer)


travel_graph = _build_travel_graph()


def _serialize_response(state: TripState) -> dict[str, Any]:
    return {
        "thread_id": state.thread_id,
        "stage": state.stage,
        "reply": state.assistant_reply,
        "requirements": state.requirements.model_dump(),
        "missing_fields": state.missing_fields,
        "packages": [p.model_dump() for p in state.packages],
        "selected_package": state.selected_package.model_dump() if state.selected_package else None,
        "filtered_out": [f.model_dump() for f in state.filtered_out],
        "itinerary_markdown": state.itinerary_markdown,
        "agent_trace": state.agent_trace,
        "messages": [m.model_dump() for m in state.messages],
    }


def run_travel_chat(
    user_input: str = "",
    thread_id: Optional[str] = None,
    selected_package_tier: Optional[Literal["budget", "balanced", "experience"]] = None,
    language: Literal["vi", "en"] = "vi",
) -> dict[str, Any]:
    """
    Điểm gọi chính cho FastAPI & CLI:
    - Tải TripState hiện tại từ SQLiteCheckpointer (hoặc tạo mới nếu phiên mới).
    - Chạy Multi-Agent StateGraph (Agent 1 -> 2 -> 3 -> Human-in-the-loop -> Agent 4).
    - Lưu lịch sử hội thoại và trả JSON chuẩn về UI.
    """
    if not thread_id:
        thread_id = f"vn_{uuid.uuid4().hex[:10]}"

    state = checkpointer.load(thread_id) or TripState(thread_id=thread_id, language=language)
    state.language = language

    display_user_msg = user_input.strip()
    if selected_package_tier and not display_user_msg:
        chosen = next((p for p in state.packages if p.tier == selected_package_tier), None)
        if chosen:
            if language == "en":
                display_user_msg = f"I choose **{chosen.tier_label} — {chosen.destination_name}**!"
            else:
                display_user_msg = f"Mình chọn **{chosen.tier_label} — {chosen.destination_name}**!"
        else:
            display_user_msg = (
                f"I choose the {selected_package_tier} package."
                if language == "en"
                else f"Mình chọn gói {selected_package_tier}."
            )
        state.selected_package_tier = selected_package_tier
        state.latest_user_message = f"__SELECT_TIER__:{selected_package_tier}"
    else:
        state.latest_user_message = display_user_msg
        if selected_package_tier:
            state.selected_package_tier = selected_package_tier

    state.messages.append(ChatMessage(role="user", content=display_user_msg))

    # Chạy StateGraph
    updated_state = travel_graph.invoke(
        state,
        config={"configurable": {"thread_id": thread_id}},
    )

    # Chỉ đính kèm 3 thẻ packages khi vừa chạy Agent 3 (không lặp lại 3 thẻ cũ khi Agent 1 chỉ trả lời câu hỏi tư vấn!)
    ran_recommender = any("Agent 3" in t for t in updated_state.agent_trace)
    attach_packages = (
        updated_state.packages
        if updated_state.stage == "awaiting_package_choice" and ran_recommender and not updated_state.selected_package
        else []
    )
    attach_filtered = updated_state.filtered_out if attach_packages else []

    updated_state.messages.append(
        ChatMessage(
            role="assistant",
            content=updated_state.assistant_reply,
            stage=updated_state.stage,
            packages=attach_packages,
            selected_package=(
                updated_state.selected_package
                if updated_state.stage == "itinerary_ready"
                else None
            ),
            filtered_out=attach_filtered,
            agent_trace=list(updated_state.agent_trace),
        )
    )
    checkpointer.save(thread_id, updated_state)

    return _serialize_response(updated_state)


def get_session_state(thread_id: str) -> Optional[dict[str, Any]]:
    state = checkpointer.load(thread_id)
    if not state:
        return None
    return _serialize_response(state)


def reset_session(thread_id: Optional[str] = None) -> dict[str, Any]:
    if thread_id:
        checkpointer.delete(thread_id)
    new_id = f"vn_{uuid.uuid4().hex[:10]}"
    fresh = TripState(thread_id=new_id)
    checkpointer.save(new_id, fresh)
    return _serialize_response(fresh)


# Giữ hàm tương thích ngược nếu có script ngoài gọi
def run_travel_agent(user_input: str, thread_id: Optional[str] = None) -> dict[str, Any]:
    res = run_travel_chat(user_input=user_input, thread_id=thread_id)
    res["answer"] = res["reply"]
    return res
