from __future__ import annotations

import hashlib
import json
import platform
import uuid
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .engine import GameEngine
from .models import (
    CatalogResponse,
    CreateGameRequest,
    GameSnapshot,
    HealthResponse,
    ResetRequest,
    SimulateRequest,
    StepRequest,
)
from .scenes import PLAYER_CLASSES, SCENES

APP_VERSION = "1.0.0"
MAX_SESSIONS = 128
SESSIONS: dict[str, GameEngine] = {}

app = FastAPI(
    title="Riftstep Arena API",
    version=APP_VERSION,
    description="Deterministic 50 ms fixed-step platform action simulator.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _engine_or_404(game_id: str) -> GameEngine:
    engine = SESSIONS.get(game_id)
    if engine is None:
        raise HTTPException(status_code=404, detail="Game session not found")
    return engine


def _prune_sessions() -> None:
    while len(SESSIONS) > MAX_SESSIONS:
        oldest = next(iter(SESSIONS))
        SESSIONS.pop(oldest, None)


def _digest(snapshot: GameSnapshot) -> str:
    payload = json.dumps(snapshot.model_dump(mode="json"), sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        version=APP_VERSION,
        engine=f"Python {platform.python_version()} · fixed-step 50 ms",
    )


@app.get("/api/catalog", response_model=CatalogResponse)
@app.get("/api/classes", response_model=CatalogResponse, include_in_schema=False)
@app.get("/api/scenes", response_model=CatalogResponse, include_in_schema=False)
def catalog() -> CatalogResponse:
    return CatalogResponse(classes=PLAYER_CLASSES, scenes=SCENES)


@app.post("/api/games", response_model=GameSnapshot, status_code=201)
def create_game(request: CreateGameRequest) -> GameSnapshot:
    try:
        engine = GameEngine(uuid.uuid4().hex, request.class_id, request.scene_id)
    except KeyError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    SESSIONS[engine.game_id] = engine
    _prune_sessions()
    return engine.snapshot()


@app.get("/api/games/{game_id}", response_model=GameSnapshot)
def get_game(game_id: str) -> GameSnapshot:
    return _engine_or_404(game_id).snapshot()


@app.post("/api/games/{game_id}/step", response_model=GameSnapshot)
def step_game(game_id: str, request: StepRequest) -> GameSnapshot:
    engine = _engine_or_404(game_id)
    return engine.step(request.keys)


@app.post("/api/games/{game_id}/reset", response_model=GameSnapshot)
def reset_game(game_id: str, request: ResetRequest | None = None) -> GameSnapshot:
    engine = _engine_or_404(game_id)
    payload = request or ResetRequest()
    try:
        return engine.reset(class_id=payload.class_id, scene_id=payload.scene_id)
    except KeyError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/games/{game_id}/switch", response_model=GameSnapshot)
def switch_game(game_id: str, request: ResetRequest) -> GameSnapshot:
    engine = _engine_or_404(game_id)
    try:
        return engine.switch(class_id=request.class_id, scene_id=request.scene_id)
    except KeyError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.delete("/api/games/{game_id}")
def delete_game(game_id: str) -> dict:
    if game_id not in SESSIONS:
        raise HTTPException(status_code=404, detail="Game session not found")
    SESSIONS.pop(game_id, None)
    return {"deleted": True, "game_id": game_id}


@app.post("/api/simulate")
def simulate(request: SimulateRequest) -> dict:
    try:
        engine = GameEngine("deterministic-simulation", request.class_id, request.scene_id)
    except KeyError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    for script_step in request.script:
        for _ in range(script_step.steps):
            engine.step(script_step.keys)
    snapshot = engine.snapshot()
    return {
        "snapshot": snapshot,
        "digest": _digest(snapshot),
        "deterministic_seed": 0,
    }


DIST_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST_DIR.exists():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")

    @app.get("/", include_in_schema=False)
    @app.get("/{path:path}", include_in_schema=False)
    def serve_frontend(path: str = "") -> FileResponse:
        requested = DIST_DIR / path
        if path and requested.is_file():
            return FileResponse(requested)
        return FileResponse(DIST_DIR / "index.html")
else:
    @app.get("/", include_in_schema=False)
    def root() -> dict:
        return {
            "name": "Riftstep Arena API",
            "message": "Frontend has not been built. Run `npm run build` in frontend/.",
            "docs": "/docs",
        }
