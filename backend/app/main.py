from __future__ import annotations

import itertools
from pathlib import Path
from threading import RLock

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .engine import ATTACK_COOLDOWN_MS, CONTACT_INTERVAL_MS, TICK_MS, GameEngine
from .models import (
    GameState,
    HealthResponse,
    MetaResponse,
    SessionCreateRequest,
    StepRequest,
)
from .scenes import KEY_GUIDES, PROFESSIONS, SCENES, get_profession, get_scene, scene_summary


APP_VERSION = "1.0.0"
SESSION_COUNTER = itertools.count(1)
SESSIONS: dict[str, GameEngine] = {}
SESSION_LOCK = RLock()
MAX_SESSIONS = 80


app = FastAPI(
    title="Rift Runner Arena API",
    version=APP_VERSION,
    description="Deterministic 50 ms fixed-step platform action game engine.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _prune_sessions() -> None:
    while len(SESSIONS) >= MAX_SESSIONS:
        oldest_key = next(iter(SESSIONS))
        SESSIONS.pop(oldest_key, None)


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok", version=APP_VERSION, tick_ms=TICK_MS)


@app.get("/api/game/meta", response_model=MetaResponse)
def game_meta() -> MetaResponse:
    return MetaResponse(
        title="裂界行者",
        tick_ms=TICK_MS,
        world_width=1280,
        world_height=720,
        professions=list(PROFESSIONS.values()),
        scenes=[scene_summary(scene) for scene in SCENES.values()],
        key_guides=KEY_GUIDES,
    )


@app.post("/api/game/sessions", response_model=GameState, status_code=201)
def create_session(payload: SessionCreateRequest) -> GameState:
    try:
        get_profession(payload.profession_id)
        get_scene(payload.scene_id)
    except KeyError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error

    with SESSION_LOCK:
        _prune_sessions()
        session_id = f"run-{next(SESSION_COUNTER):04d}"
        engine = GameEngine(payload.profession_id, payload.scene_id, session_id)
        SESSIONS[session_id] = engine
        return engine.snapshot()


def _get_engine(session_id: str) -> GameEngine:
    engine = SESSIONS.get(session_id)
    if engine is None:
        raise HTTPException(status_code=404, detail="对局不存在或已失效，请创建新的对局")
    return engine


@app.get("/api/game/sessions/{session_id}", response_model=GameState)
def read_session(session_id: str) -> GameState:
    with SESSION_LOCK:
        return _get_engine(session_id).snapshot()


@app.post("/api/game/sessions/{session_id}/step", response_model=GameState)
def step_session(session_id: str, payload: StepRequest) -> GameState:
    with SESSION_LOCK:
        engine = _get_engine(session_id)
        return engine.step_many(payload.keys, payload.steps)


@app.post("/api/game/sessions/{session_id}/reset", response_model=GameState)
def reset_session(session_id: str) -> GameState:
    with SESSION_LOCK:
        return _get_engine(session_id).reset()


@app.delete("/api/game/sessions/{session_id}", status_code=204)
def delete_session(session_id: str) -> Response:
    with SESSION_LOCK:
        if SESSIONS.pop(session_id, None) is None:
            raise HTTPException(status_code=404, detail="对局不存在或已失效")
    return Response(status_code=204)


@app.get("/api/game/config/rules")
def game_rules() -> dict[str, object]:
    return {
        "tick_ms": TICK_MS,
        "horizontal_step": 8,
        "jump_velocity": 24,
        "gravity_per_step": -2,
        "climb_step": 4,
        "attack_cooldown_ms": ATTACK_COOLDOWN_MS,
        "melee_damage": 10,
        "ranged_damage": 7,
        "melee_reacquire_ms": 1000,
        "contact_damage_per_second": 10,
        "contact_interval_ms": CONTACT_INTERVAL_MS,
        "default_monster_speed": 2,
        "default_patrol_radius": 64,
        "deterministic": True,
    }


FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="frontend-assets")

    @app.get("/", include_in_schema=False)
    def frontend_index() -> FileResponse:
        return FileResponse(FRONTEND_DIST / "index.html")

    @app.get("/{full_path:path}", include_in_schema=False)
    def frontend_spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        candidate = FRONTEND_DIST / full_path
        if candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    @app.get("/", include_in_schema=False)
    def backend_root() -> dict[str, str]:
        return {
            "service": "Rift Runner Arena API",
            "docs": "/docs",
            "frontend": "Run `npm run dev` in frontend/, or build it and restart the API.",
        }