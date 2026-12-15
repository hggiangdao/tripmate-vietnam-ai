from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Optional, TypeVar

from src.core.models import TripState

START = "__start__"
END = "__end__"

S = TypeVar("S", bound=TripState)


class SQLiteCheckpointer:
    """Lưu bền vững TripState theo thread_id trong SQLite (không cần cài DB ngoài)."""

    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(str(self.db_path), timeout=10)

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS trip_sessions (
                    thread_id TEXT PRIMARY KEY,
                    state_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def load(self, thread_id: str) -> Optional[TripState]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT state_json FROM trip_sessions WHERE thread_id = ?",
                (thread_id,),
            ).fetchone()
        if not row:
            return None
        try:
            return TripState.model_validate_json(row[0])
        except Exception:
            return None

    def save(self, thread_id: str, state: TripState) -> None:
        now = datetime.now(timezone.utc).isoformat()
        payload = state.model_dump_json()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO trip_sessions (thread_id, state_json, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(thread_id) DO UPDATE SET
                    state_json = excluded.state_json,
                    updated_at = excluded.updated_at
                """,
                (thread_id, payload, now),
            )
            conn.commit()

    def delete(self, thread_id: str) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM trip_sessions WHERE thread_id = ?", (thread_id,))
            conn.commit()


class CompiledStateGraph:
    def __init__(
        self,
        nodes: dict[str, Callable[[TripState], TripState]],
        edges: dict[str, str],
        conditional_edges: dict[str, tuple[Callable[[TripState], str], dict[str, str]]],
        checkpointer: Optional[SQLiteCheckpointer] = None,
    ) -> None:
        self.nodes = nodes
        self.edges = edges
        self.conditional_edges = conditional_edges
        self.checkpointer = checkpointer

    def invoke(
        self,
        state: TripState,
        config: Optional[dict[str, Any]] = None,
        max_steps: int = 12,
    ) -> TripState:
        current = self.edges.get(START, END)
        steps = 0

        while current != END:
            steps += 1
            if steps > max_steps:
                raise RuntimeError("StateGraph exceeded maximum execution steps.")
            if current not in self.nodes:
                raise KeyError(f"Unknown graph node: {current}")

            node_fn = self.nodes[current]
            state = node_fn(state)

            if current in self.conditional_edges:
                router_fn, path_map = self.conditional_edges[current]
                route_key = router_fn(state)
                current = path_map.get(route_key, END)
            else:
                current = self.edges.get(current, END)

        if self.checkpointer and config:
            thread_id = config.get("configurable", {}).get("thread_id")
            if thread_id:
                self.checkpointer.save(thread_id, state)

        return state


class StateGraph:
    """
    Lightweight StateGraph theo kiến trúc LangGraph:
    hỗ trợ nodes, edges, conditional_edges và SQLiteCheckpointer mà không phụ thuộc native DLL.
    """

    def __init__(self) -> None:
        self._nodes: dict[str, Callable[[TripState], TripState]] = {}
        self._edges: dict[str, str] = {}
        self._conditional_edges: dict[str, tuple[Callable[[TripState], str], dict[str, str]]] = {}

    def add_node(self, name: str, fn: Callable[[TripState], TripState]) -> None:
        self._nodes[name] = fn

    def add_edge(self, src: str, dst: str) -> None:
        self._edges[src] = dst

    def add_conditional_edges(
        self,
        src: str,
        router_fn: Callable[[TripState], str],
        path_map: dict[str, str],
    ) -> None:
        self._conditional_edges[src] = (router_fn, path_map)

    def compile(self, checkpointer: Optional[SQLiteCheckpointer] = None) -> CompiledStateGraph:
        return CompiledStateGraph(
            nodes=dict(self._nodes),
            edges=dict(self._edges),
            conditional_edges=dict(self._conditional_edges),
            checkpointer=checkpointer,
        )

